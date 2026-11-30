import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { ActorsService } from '../src/actors/actors.service';
import { ActorsShowcaseService } from '../src/actors/actors-showcase.service';
import { executeTimelinesMcpTool } from '../src/mcp/timelines-mcp.executor';
import { SeasonsBridgeService } from '../src/seasons/seasons-bridge.service';

function createOfflineDb() {
  return {
    query: async () => {
      throw new Error('DB offline');
    },
  } as any;
}

function createFakeSeasonsBridge() {
  const syncedViews: any[] = [];
  const uploaded: any[] = [];
  return {
    syncedViews,
    uploaded,
    queryActorMediaHubAssets: async (actorId: string) => [
      {
        id: 'hub-asset-alisa-clouds',
        kind: 'IMAGE',
        title: 'Влажные облачка на рассвете',
        description: 'Media Hub fallback asset',
        url: 'https://example.test/alisa-clouds.png',
        thumbnailUrl: 'https://example.test/alisa-clouds-thumb.png',
        filename: 'alisa-clouds.png',
        originalFilename: 'alisa-clouds.png',
        folderPath: `universe/characters/${actorId}/showcase`,
        mimeType: 'image/png',
        sizeBytes: 1024,
        width: 1280,
        height: 720,
        aspectRatio: '16:9',
        processingStatus: 'READY',
        visibility: 'PUBLIC',
        tags: [`character:${actorId}`, 'slot:attention_hook', 'intent:support', 'vector:wet-clouds-ui'],
        isFavorite: true,
        usageCount: 3,
        sourceApp: 'lemon-universe',
        model: 'manual',
        createdAt: '2026-11-29T01:00:00.000Z',
        updatedAt: '2026-11-29T01:00:00.000Z',
      },
    ],
    uploadMediaAttachment: async (input: any) => {
      uploaded.push(input);
      return {
        uploadedToHub: true,
        attachment: {
          url: 'https://media.test/alisa-uploaded.png',
          thumbnailUrl: 'https://media.test/alisa-uploaded-thumb.png',
          filename: input.filename,
          mimeType: input.mimeType,
          caption: input.caption,
          isMain: true,
          mediaAssetId: 'hub-uploaded-1',
        },
      };
    },
    resolveMediaHubAttachments: async (ids: string[]) =>
      ids.map((id, idx) => ({
        url: `https://media.test/${id}.png`,
        thumbnailUrl: `https://media.test/${id}-thumb.png`,
        isMain: idx === 0,
        mediaAssetId: id,
      })),
    syncCharacterViewNote: async (input: any) => {
      syncedViews.push(input);
      return {
        synced: true,
        noteId: 'seasons-view-1',
        feedSlug: `character-${input.actor.id}`,
        externalId: `character-view:${input.actor.id}:${input.note.id}`,
      };
    },
    fetchCharacterSeasonsViews: async () => ({
      connected: true,
      total: 1,
      items: [{ id: 'seasons-view-1', title: 'Alisa view' }],
    }),
  } as any;
}

test('ActorsShowcaseService stores character assets, merges Media Hub assets, and filters by slot/vector', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const added = await showcase.addAsset('actor-alisa', {
    slot: 'DECISION_CARD',
    intent: 'support',
    vectorTag: 'wet-clouds-ui',
    title: 'Карточка приёмки от Алисы',
    caption: 'Прикладывать к принятым UI-задачам',
    dataBase64: 'data:image/png;base64,iVBORw0KGgo=',
    filename: 'alisa-accept.png',
    isFeatured: true,
  });

  assert.equal(added.actorId, 'actor-alisa');
  assert.equal(added.slot, 'DECISION_CARD');
  assert.equal(added.mediaAssetId, 'hub-uploaded-1');
  assert.equal(seasons.uploaded[0].folderPath, 'universe/characters/actor-alisa/showcase');

  const full = await showcase.getShowcase('actor-alisa', { includeSeasons: true });
  assert.equal(full.actor.id, 'actor-alisa');
  assert.equal(full.folderPath, 'universe/characters/actor-alisa');
  assert.equal(full.seasonsFeedSlug, 'character-actor-alisa');
  assert.equal(full.assets.length, 2); // 1 stored + 1 from Media Hub
  assert.ok(full.developmentVectors.some((v) => v.tag === 'wet-clouds-ui'));
  assert.equal(full.seasonsFeed.connected, true);

  const decisionOnly = await showcase.getShowcase('actor-alisa', { slot: 'DECISION_CARD' });
  assert.equal(decisionOnly.assets.length, 1);
  assert.equal(decisionOnly.assets[0].id, added.id);
});

test('ActorsShowcaseService creates view notes with attached showcase assets and syncs to Seasons', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const asset = await showcase.addAsset('actor-alisa', {
    slot: 'ATTENTION_HOOK',
    intent: 'paradox',
    vectorTag: 'earth-aesthetics',
    title: 'Горы и влажные облачка',
    url: 'https://example.test/mountains.png',
    isFeatured: true,
  });

  const res = await showcase.createViewNote('actor-alisa', {
    title: 'Приёмка через атмосферу',
    text: 'Любая задача Старлидера должна проходить проверку на живую эстетику. #vector:earth-aesthetics',
    type: 'proposal',
    vectorTag: 'earth-aesthetics',
    mediaAssetIds: [asset.id],
    todoList: [{ title: 'Добавить фото гор в витрину' }],
  });

  assert.equal(res.seasonsSync.synced, true);
  assert.equal(res.seasonsSync.feedSlug, 'character-actor-alisa');
  assert.equal(res.note.mediaAttachments.length, 1);
  assert.equal(res.note.mediaAttachments[0].url, 'https://example.test/mountains.png');
  assert.equal(seasons.syncedViews.length, 1);
  assert.equal(seasons.syncedViews[0].todoList.length, 1);

  const updatedShowcase = await showcase.getShowcase('actor-alisa');
  const reusedAsset = updatedShowcase.assets.find((a) => a.id === asset.id);
  assert.equal(reusedAsset?.usageCount, 1);
});

test('MCP executor supports get_character_showcase and mediaAssetIds in post_note / post_agent_summary', async () => {
  const calls: Array<{ tool: string; payload: any }> = [];
  const fakeBackend = {
    getCharacterShowcase: async (actor: string, query?: any) => {
      calls.push({ tool: 'getCharacterShowcase', payload: { actor, query } });
      return { actor: { id: actor }, assets: [{ id: 'showcase-1' }] };
    },
    createNote: async (dto: any) => {
      calls.push({ tool: 'createNote', payload: dto });
      return { id: 'note-1', ...dto };
    },
    postAgentSummary: async (dto: any) => {
      calls.push({ tool: 'postAgentSummary', payload: dto });
      return { summaryNote: { id: 'note-2', ...dto } };
    },
  } as any;

  const showcaseRes = await executeTimelinesMcpTool(fakeBackend, 'get_character_showcase', {
    actor: 'actor-alisa',
    slot: 'DECISION_CARD',
    intent: 'support',
  });
  assert.equal((showcaseRes as any).actor.id, 'actor-alisa');

  await executeTimelinesMcpTool(fakeBackend, 'post_note', {
    boardId: 'board-tower-earth',
    actorId: 'actor-alisa',
    text: 'Рендерим решение с ассетом из витрины',
    mediaAssetIds: ['showcase-1'],
  });
  assert.deepEqual(calls[1].payload.mediaAssetIds, ['showcase-1']);

  await executeTimelinesMcpTool(fakeBackend, 'post_agent_summary', {
    actorId: 'actor-alisa',
    text: 'Итог сессии с визуалом витрины',
    mediaAssetIds: ['showcase-1'],
  });
  assert.deepEqual(calls[2].payload.mediaAssetIds, ['showcase-1']);
});

test('ActorsShowcaseService.addAssetsBatch uploads multiple assets with shared defaults and preserves sortOrder', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const batch = await showcase.addAssetsBatch('actor-alisa', {
    defaultSlot: 'ATTENTION_HOOK',
    defaultIntent: 'showcase',
    defaultVectorTag: 'wet-clouds-ui',
    defaultIsFeatured: true,
    items: [
      {
        title: 'Кадр 1',
        dataBase64: 'data:image/png;base64,iVBORw0KGgo=',
        filename: 'frame-1.png',
      },
      {
        title: 'Кадр 2',
        slot: 'DECISION_CARD',
        url: 'https://example.test/frame-2.png',
      },
    ],
  });

  assert.equal(batch.uploadedCount, 2);
  assert.equal(batch.assets[0].slot, 'ATTENTION_HOOK');
  assert.equal(batch.assets[0].vectorTag, 'wet-clouds-ui');
  assert.equal(batch.assets[0].sortOrder, 0);
  assert.equal(batch.assets[1].slot, 'DECISION_CARD');
  assert.equal(batch.assets[1].sortOrder, 1);

  await assert.rejects(() => showcase.addAssetsBatch('actor-alisa', { items: [] }));
});

test('ActorsShowcaseService.setCharacterAvatar supports >620KB PNG/JPG images and updates actor avatarImageUrl', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  // Create a 700 KB (>620 KB) PNG payload
  const largeBuffer = Buffer.alloc(700 * 1024, 0x89);
  const dataBase64 = `data:image/png;base64,${largeBuffer.toString('base64')}`;

  const res = await showcase.setCharacterAvatar('actor-alisa', {
    dataBase64,
    filename: 'alisa-real-avatar.png',
    mimeType: 'image/png',
  });

  assert.equal(res.actorId, 'actor-alisa');
  assert.equal(res.mimeType, 'image/png');
  assert.equal(res.sizeBytes, 700 * 1024);
  assert.equal(res.avatarImageUrl, 'https://media.test/alisa-uploaded.png');

  const updatedActor = await actors.findOne('actor-alisa');
  assert.equal(updatedActor.avatarImageUrl, 'https://media.test/alisa-uploaded.png');

  await assert.rejects(() =>
    showcase.setCharacterAvatar('actor-alisa', {
      dataBase64: 'data:text/plain;base64,SGVsbG8=',
      mimeType: 'text/plain',
    }),
  );
});

test('ActorsShowcaseService enriches agentBrief with actor skills and MCP supports match_actors_for_task / upsert_actor_skill', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const alisaShowcase = await showcase.getShowcase('actor-alisa');
  assert.ok(Array.isArray(alisaShowcase.actor.skills) && alisaShowcase.actor.skills.length > 0);
  assert.ok(Array.isArray(alisaShowcase.agentBrief.primarySkills) && alisaShowcase.agentBrief.primarySkills.length > 0);
  assert.ok(alisaShowcase.agentBrief.summaryPromptHint.includes('Ключевые скиллы:'));

  const mcpBackend = {
    matchActorsForTask: (dto: any) => actors.matchForTask(dto),
    upsertActorSkill: (actor: string, dto: any) => actors.upsertSkill(actor, dto),
  } as any;

  const upsertRes: any = await executeTimelinesMcpTool(mcpBackend, 'upsert_actor_skill', {
    actor: 'actor-akin',
    name: 'RxJS Signal Streams',
    category: 'ENGINEERING',
    level: 5,
    tags: ['rxjs', 'signals'],
  });
  assert.equal(upsertRes.actorId, 'actor-akin');
  assert.ok(upsertRes.skills.some((s: any) => s.name === 'RxJS Signal Streams'));

  const matched: any[] = (await executeTimelinesMcpTool(mcpBackend, 'match_actors_for_task', {
    task: 'Разделение реактивных потоков и слоя БД',
    tower: 'WATER',
    limit: 3,
  })) as any[];
  assert.ok(matched.length > 0);
  assert.equal(matched[0].actor.id, 'actor-berkhoven');
});

test('ActorsShowcaseService.updateAsset updates slot, AI intent, vectorTag, and syncs tags cleanly', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const created = await showcase.addAsset('actor-alisa', {
    slot: 'GALLERY',
    intent: 'showcase',
    vectorTag: 'old-vector',
    title: 'Исходное фото',
    url: 'https://example.test/edit-me.png',
  });

  const updated = await showcase.updateAsset('actor-alisa', created.id, {
    slot: 'DECISION_CARD',
    intent: 'support',
    vectorTag: 'wet-clouds-ui',
  });

  assert.equal(updated.slot, 'DECISION_CARD');
  assert.equal(updated.intent, 'support');
  assert.equal(updated.vectorTag, 'wet-clouds-ui');
  assert.ok(updated.tags.includes('slot:decision_card'));
  assert.ok(updated.tags.includes('intent:support'));
  assert.ok(updated.tags.includes('vector:wet-clouds-ui'));
  assert.ok(!updated.tags.includes('slot:gallery'));
  assert.ok(!updated.tags.includes('intent:showcase'));
  assert.ok(!updated.tags.includes('vector:old-vector'));
});

test('MCP supports character showcase avatar (set/delete), assets (add/batch/update/delete), get_actor, delete_actor_skill, and post_character_view', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const backend = {
    getActor: (actor: string) => actors.findOne(actor),
    deleteActorSkill: (actor: string, skillId: string) => actors.deleteSkill(actor, skillId),
    getCharacterShowcase: (actor: string, query?: any) => showcase.getShowcase(actor, query),
    setCharacterAvatar: (actor: string, dto: any) => showcase.setCharacterAvatar(actor, dto),
    deleteCharacterAvatar: (actor: string) => showcase.deleteCharacterAvatar(actor),
    addShowcaseAsset: (actor: string, dto: any) => showcase.addAsset(actor, dto),
    addShowcaseAssetsBatch: (actor: string, dto: any) => showcase.addAssetsBatch(actor, dto),
    updateShowcaseAsset: (actor: string, assetId: string, dto: any) =>
      showcase.updateAsset(actor, assetId, dto),
    deleteShowcaseAsset: (actor: string, assetId: string) => showcase.deleteAsset(actor, assetId),
    postCharacterView: (actor: string, dto: any, profileId?: string) =>
      showcase.createViewNote(actor, dto, profileId),
  } as any;

  // 1. Add showcase asset via MCP
  const added: any = await executeTimelinesMcpTool(backend, 'add_showcase_asset', {
    actor: 'actor-alisa',
    slot: 'ATTENTION_HOOK',
    intent: 'showcase',
    vectorTag: 'mcp-showcase',
    title: 'MCP Banner',
    url: 'https://example.test/mcp-banner.png',
  });
  assert.equal(added.title, 'MCP Banner');
  assert.equal(added.slot, 'ATTENTION_HOOK');

  // 2. Batch add showcase assets via MCP
  const batch: any = await executeTimelinesMcpTool(backend, 'add_showcase_assets_batch', {
    actor: 'actor-alisa',
    defaultSlot: 'GALLERY',
    defaultIntent: 'support',
    items: [{ title: 'Batch One', url: 'https://example.test/b1.png' }],
  });
  assert.equal(batch.uploadedCount, 1);

  // 3. Update showcase asset via MCP
  const patched: any = await executeTimelinesMcpTool(backend, 'update_showcase_asset', {
    actor: 'actor-alisa',
    assetId: added.id,
    slot: 'DECISION_CARD',
    intent: 'paradox',
    caption: 'Updated via MCP',
  });
  assert.equal(patched.slot, 'DECISION_CARD');
  assert.equal(patched.intent, 'paradox');
  assert.equal(patched.caption, 'Updated via MCP');

  // 4. Set & delete character avatar via MCP
  const setAv: any = await executeTimelinesMcpTool(backend, 'set_character_avatar', {
    actor: 'actor-alisa',
    showcaseAssetId: added.id,
  });
  assert.equal(setAv.avatarImageUrl, 'https://example.test/mcp-banner.png');

  const getActorRes: any = await executeTimelinesMcpTool(backend, 'get_actor', {
    actor: 'actor-alisa',
  });
  assert.equal(getActorRes.avatarImageUrl, 'https://example.test/mcp-banner.png');

  const delAv: any = await executeTimelinesMcpTool(backend, 'delete_character_avatar', {
    actor: 'actor-alisa',
  });
  assert.equal(delAv.deleted, true);
  assert.equal(delAv.avatarImageUrl, null);

  const afterDelActor: any = await executeTimelinesMcpTool(backend, 'get_actor', {
    actor: 'actor-alisa',
  });
  assert.equal(afterDelActor.avatarImageUrl, null);

  // 5. Post character view via MCP
  const viewRes: any = await executeTimelinesMcpTool(backend, 'post_character_view', {
    actor: 'actor-alisa',
    text: 'Добавим MCP для витрины!',
    vectorTag: 'mcp-showcase',
    mediaAssetIds: [added.id],
  });
  assert.equal(viewRes.note.mediaAttachments.length, 1);

  // 6. Delete showcase asset via MCP
  const delAsset: any = await executeTimelinesMcpTool(backend, 'delete_showcase_asset', {
    actor: 'actor-alisa',
    assetId: added.id,
  });
  assert.equal(delAsset.deleted, true);
});

test('ActorsShowcaseService ingests multipart avatar files and converts data: url inputs instead of storing base64', async () => {
  const actors = new ActorsService(createOfflineDb());
  const seasons = createFakeSeasonsBridge();
  const showcase = new ActorsShowcaseService(createOfflineDb(), actors, seasons);

  const avRes = await showcase.setCharacterAvatar(
    'actor-alisa',
    {},
    {
      originalname: 'alisa-crop.webp',
      mimetype: 'image/webp',
      buffer: Buffer.from('RIFFtestwebp'),
    },
  );
  assert.equal(avRes.avatarImageUrl, 'https://media.test/alisa-uploaded.png');
  assert.equal(seasons.uploaded.length, 1);

  const dataUrlRes = await showcase.setCharacterAvatar('actor-alisa', {
    url: 'data:image/png;base64,iVBORw0KGgo=',
  });
  assert.equal(dataUrlRes.avatarImageUrl, 'https://media.test/alisa-uploaded.png');
  assert.equal(seasons.uploaded.length, 2);

  const assetRes = await showcase.addAsset('actor-alisa', {
    title: 'Inline Data URL Asset',
    url: 'data:image/png;base64,iVBORw0KGgo=',
  });
  assert.equal(assetRes.url, 'https://media.test/alisa-uploaded.png');
  assert.equal(seasons.uploaded.length, 3);
});

test('SeasonsBridgeService normalizes Media Hub URLs and saves local file fallback instead of base64 when hub is offline', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lemon-media-test-'));
  const prevDir = process.env.LEMON_MEDIA_LOCAL_DIR;
  const prevHub = process.env.LEMON_MEDIA_HUB_URL;
  process.env.LEMON_MEDIA_LOCAL_DIR = tmpDir;
  process.env.LEMON_MEDIA_HUB_URL = 'http://127.0.0.1:59999';

  const bridge = new SeasonsBridgeService(createOfflineDb());
  try {
    assert.equal(
      bridge.normalizeMediaUrl('http://host.docker.internal:3005/api/media/abc-123/file/original'),
      '/api/media/abc-123/file/original',
    );
    assert.equal(
      bridge.normalizeMediaUrl('http://127.0.0.1:3005/api/media/abc-123/file?exp=1&sig=2'),
      '/api/media/abc-123/file?exp=1&sig=2',
    );

    const res = await bridge.uploadMediaAttachment({
      filename: 'offline-test.png',
      mimeType: 'image/png',
      dataBase64: 'data:image/png;base64,iVBORw0KGgo=',
    });
    assert.equal(res.uploadedToHub, false);
    assert.ok(res.attachment.url.startsWith('/api/media/local/'));
    assert.ok(!res.attachment.url.startsWith('data:'));

    const savedName = path.basename(res.attachment.url);
    const stat = await fs.stat(path.join(tmpDir, savedName));
    assert.ok(stat.size > 0);
  } finally {
    bridge.onModuleDestroy();
    if (prevDir === undefined) delete process.env.LEMON_MEDIA_LOCAL_DIR;
    else process.env.LEMON_MEDIA_LOCAL_DIR = prevDir;
    if (prevHub === undefined) delete process.env.LEMON_MEDIA_HUB_URL;
    else process.env.LEMON_MEDIA_HUB_URL = prevHub;
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
