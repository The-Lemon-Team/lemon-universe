import test from 'node:test';
import assert from 'node:assert/strict';
import { ActorsService } from '../src/actors/actors.service';
import { ActorsShowcaseService } from '../src/actors/actors-showcase.service';
import { executeTimelinesMcpTool } from '../src/mcp/timelines-mcp.executor';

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
