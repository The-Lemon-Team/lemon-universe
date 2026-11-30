import crypto from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import type { NoteMediaAttachmentInput, NoteTodoItem } from '@lemon/seasons-neurons';
import { DatabaseService } from '../database/database.service';
import { SeasonsBridgeService } from '../seasons/seasons-bridge.service';
import { mergeNoteTags } from '../timelines/hashtag.utils';
import { getMoscowNowFormatted } from '../mcp/timelines-mcp.contract';
import type { ArenaActorCardDto } from './actors.seed';
import { ActorsService } from './actors.service';
import {
  CreateCharacterViewNoteDto,
  CreateShowcaseAssetDto,
  CreateShowcaseAssetsBatchDto,
  SetCharacterAvatarDto,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
  UpdateShowcaseAssetDto,
} from './actors-showcase.dto';

export interface CharacterShowcaseAssetDto {
  id: string;
  actorId: string;
  mediaAssetId: string | null;
  slot: ShowcaseAssetSlot;
  intent: ShowcaseAssetIntent;
  vectorTag: string | null;
  title: string | null;
  caption: string | null;
  url: string;
  thumbnailUrl: string | null;
  filename: string | null;
  mimeType: string | null;
  sourceAssetId: string | null;
  style: string | null;
  prompt: string | null;
  tags: string[];
  visibility: 'PUBLIC' | 'PRIVATE';
  isFeatured: boolean;
  sortOrder: number;
  usageCount: number;
  source: 'SHOWCASE_DB' | 'MEDIA_HUB' | 'SEED';
  createdAt: string;
}

export interface CharacterViewNoteDto {
  id: string;
  boardId: string;
  dateKey: string;
  time: string;
  type: string;
  actorId: string;
  actorName: string;
  title: string | null;
  text: string;
  moodEmoji: string | null;
  tags: string[];
  mediaAttachments: NoteMediaAttachmentInput[];
  isPinnedToHero: boolean;
  votesCount: number;
  seasonsNoteId: string | null;
  seasonsSyncedAt: string | null;
  createdAt: string;
}

export interface CharacterDevelopmentVectorDto {
  tag: string;
  label: string;
  source: 'WORK_CONDITION' | 'NOTE' | 'ASSET' | 'AFFINITY';
  notesCount: number;
  assetsCount: number;
}

export interface CharacterShowcaseResponseDto {
  actor: ArenaActorCardDto;
  folderPath: string;
  seasonsFeedSlug: string;
  assets: CharacterShowcaseAssetDto[];
  views: CharacterViewNoteDto[];
  developmentVectors: CharacterDevelopmentVectorDto[];
  seasonsFeed: {
    connected: boolean;
    total: number;
    items: any[];
    error?: string;
  };
  agentBrief: {
    recommendedAssetIds: string[];
    exampleDecisionsCount: number;
    summaryPromptHint: string;
    primarySkills?: Array<{ id: string; name: string; category: string; level: number }>;
    skillTags?: string[];
  };
}

const VALID_SLOTS = new Set<ShowcaseAssetSlot>([
  'HERO_BANNER',
  'ATTENTION_HOOK',
  'VECTOR_EXAMPLE',
  'DECISION_CARD',
  'GALLERY',
]);

const VALID_INTENTS = new Set<ShowcaseAssetIntent>([
  'showcase',
  'support',
  'counter',
  'paradox',
  'summary',
]);

const SEEDED_VIEWS_BY_ACTOR: Record<string, CharacterViewNoteDto[]> = {
  'actor-alisa': [
    {
      id: 'seed-view-alisa-wet-clouds',
      boardId: 'board-tower-earth',
      dateKey: '2026-11-29',
      time: '01:30',
      type: 'proposal',
      actorId: 'actor-alisa',
      actorName: 'Алиса',
      title: 'Главный элемент интерфейса: влажные облачка, горы и уют вечера',
      text: 'Любая техническая витрина и решение агента оживают только тогда, когда в них есть дыхание природы, мягкий свет и ясность приёмки. #vector:wet-clouds-ui #vector:earth-acceptance #character-views',
      moodEmoji: '🌧️',
      tags: ['vector:wet-clouds-ui', 'vector:earth-acceptance', 'character-views', 'earth'],
      mediaAttachments: [],
      isPinnedToHero: true,
      votesCount: 14,
      seasonsNoteId: null,
      seasonsSyncedAt: null,
      createdAt: '2026-11-29T01:30:00.000Z',
    },
    {
      id: 'seed-view-alisa-agent-showcase',
      boardId: 'board-global-day',
      dateKey: '2026-11-29',
      time: '01:45',
      type: 'thought',
      actorId: 'actor-alisa',
      actorName: 'Алиса',
      title: 'Как ИИ-агентам использовать мою витрину ассетов при решениях',
      text: 'Выбирайте визуальный якорь под смысл ответа: для приёмки и гармонии — тёплые облачка, для спора — контрастный кадр леса, а в тексте опирайтесь на реальные заметки взглядов. #vector:agent-decision-rendering #character-views',
      moodEmoji: '✨',
      tags: ['vector:agent-decision-rendering', 'character-views', 'showcase'],
      mediaAttachments: [],
      isPinnedToHero: true,
      votesCount: 11,
      seasonsNoteId: null,
      seasonsSyncedAt: null,
      createdAt: '2026-11-29T01:45:00.000Z',
    },
  ],
  'actor-ansy': [
    {
      id: 'seed-view-ansy-cyber-city-card',
      boardId: 'board-tower-fire',
      dateKey: '2026-11-29',
      time: '20:25',
      type: 'proposal',
      actorId: 'actor-ansy',
      actorName: 'Анси (Ansy)',
      title: 'Карточка Анси: Светлый и Тёмный образы · Житель Cyber City (Эпоха Киберпанка)',
      text: 'Утончённая миниатюрная блондинка в пиджаке, майке и тёмных джинсах с улыбкой со стрелочками, карандашом и листовкой; тёмный образ — в кепке, джоггерах и с хвостом (в духе Ким 5+). Сила Анси — сигнал присутствия (участвует или нет), а стиль киберпанка закрепляет статус адепта эпохи: жителя Cyber City. #era:cyberpunk #vector:cyber-city-resident #vector:signal-presence #character-views',
      moodEmoji: '🍕',
      tags: ['era:cyberpunk', 'vector:cyber-city-resident', 'vector:signal-presence', 'character-views', 'fire'],
      mediaAttachments: [],
      isPinnedToHero: true,
      votesCount: 12,
      seasonsNoteId: null,
      seasonsSyncedAt: null,
      createdAt: '2026-11-29T20:25:00.000Z',
    },
  ],
};

@Injectable()
export class ActorsShowcaseService implements OnModuleInit {
  private readonly logger = new Logger(ActorsShowcaseService.name);
  private readonly memoryAssets = new Map<string, CharacterShowcaseAssetDto[]>();
  private readonly memoryViews = new Map<string, CharacterViewNoteDto[]>();
  private schemaReady = false;

  constructor(
    private readonly db: DatabaseService,
    private readonly actorsService: ActorsService,
    private readonly seasonsBridge: SeasonsBridgeService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureSchema();
    } catch (err) {
      this.logger.warn(
        `Character showcase schema init skipped (PostgreSQL offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async ensureSchema(): Promise<boolean> {
    if (this.schemaReady) return true;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS character_showcase_assets (
        id TEXT PRIMARY KEY,
        actor_id TEXT NOT NULL REFERENCES arena_actors(id) ON DELETE CASCADE,
        media_asset_id TEXT,
        slot TEXT NOT NULL DEFAULT 'GALLERY',
        intent TEXT NOT NULL DEFAULT 'showcase',
        vector_tag TEXT,
        title TEXT,
        caption TEXT,
        url TEXT NOT NULL,
        thumbnail_url TEXT,
        filename TEXT,
        mime_type TEXT,
        source_asset_id TEXT,
        style TEXT,
        prompt TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        is_featured BOOLEAN NOT NULL DEFAULT FALSE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        usage_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_character_showcase_actor_slot
      ON character_showcase_assets(actor_id, slot);
    `);
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_character_showcase_actor_featured
      ON character_showcase_assets(actor_id, is_featured);
    `);
    this.schemaReady = true;
    return true;
  }

  private normalizeSlot(raw?: string): ShowcaseAssetSlot {
    const upper = (raw || 'GALLERY').trim().toUpperCase() as ShowcaseAssetSlot;
    return VALID_SLOTS.has(upper) ? upper : 'GALLERY';
  }

  private normalizeIntent(raw?: string): ShowcaseAssetIntent {
    const lower = (raw || 'showcase').trim().toLowerCase() as ShowcaseAssetIntent;
    return VALID_INTENTS.has(lower) ? lower : 'showcase';
  }

  private normalizeVectorTag(raw?: string | null): string | null {
    const clean = (raw || '').trim().replace(/^#/, '').replace(/^vector:/i, '');
    return clean || null;
  }

  private mapAssetRow(row: any): CharacterShowcaseAssetDto {
    return {
      id: row.id,
      actorId: row.actorId,
      mediaAssetId: row.mediaAssetId ?? null,
      slot: this.normalizeSlot(row.slot),
      intent: this.normalizeIntent(row.intent),
      vectorTag: row.vectorTag ?? null,
      title: row.title ?? null,
      caption: row.caption ?? null,
      url: row.url,
      thumbnailUrl: row.thumbnailUrl ?? row.url ?? null,
      filename: row.filename ?? null,
      mimeType: row.mimeType ?? null,
      sourceAssetId: row.sourceAssetId ?? null,
      style: row.style ?? null,
      prompt: row.prompt ?? null,
      tags: Array.isArray(row.tags) ? row.tags : [],
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      isFeatured: Boolean(row.isFeatured),
      sortOrder: Number(row.sortOrder ?? 0),
      usageCount: Number(row.usageCount ?? 0),
      source: 'SHOWCASE_DB',
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    };
  }

  async getShowcase(
    idOrHandle: string,
    opts?: {
      slot?: string;
      intent?: string;
      vectorTag?: string;
      includeSeasons?: boolean;
      profileId?: string;
    },
  ): Promise<CharacterShowcaseResponseDto> {
    const actor = await this.actorsService.findOne(idOrHandle);
    const folderPath = `universe/characters/${actor.id}`;
    const seasonsFeedSlug = `character-${actor.id}`;

    const [dbAssets, hubAssets, dbViews, seasonsFeed] = await Promise.all([
      this.listStoredAssets(actor.id),
      this.seasonsBridge.queryActorMediaHubAssets(actor.id, { limit: 50 }).catch(() => []),
      this.listCharacterViews(actor.id),
      opts?.includeSeasons
        ? this.seasonsBridge.fetchCharacterSeasonsViews(actor.id, {
            profileId: opts.profileId,
            limit: 20,
          })
        : Promise.resolve({ connected: false, total: 0, items: [] }),
    ]);

    const knownMediaIds = new Set(
      dbAssets.map((a) => a.mediaAssetId).filter((id): id is string => Boolean(id)),
    );

    const mergedAssets: CharacterShowcaseAssetDto[] = [...dbAssets];
    for (const hubAsset of hubAssets) {
      if (knownMediaIds.has(hubAsset.id)) continue;
      const slotTag = hubAsset.tags.find((t) => t.startsWith('slot:'))?.slice(5);
      const intentTag = hubAsset.tags.find((t) => t.startsWith('intent:'))?.slice(7);
      const vectorFromTag = hubAsset.tags.find((t) => t.startsWith('vector:'))?.slice(7) ?? null;

      mergedAssets.push({
        id: `hub-${hubAsset.id}`,
        actorId: actor.id,
        mediaAssetId: hubAsset.id,
        slot: this.normalizeSlot(slotTag),
        intent: this.normalizeIntent(intentTag),
        vectorTag: vectorFromTag,
        title: hubAsset.title ?? hubAsset.filename,
        caption: hubAsset.description ?? hubAsset.userPrompt ?? null,
        url: hubAsset.url,
        thumbnailUrl: hubAsset.thumbnailUrl || hubAsset.url,
        filename: hubAsset.filename,
        mimeType: hubAsset.mimeType,
        sourceAssetId: hubAsset.sourceAssetId ?? null,
        style: hubAsset.style ?? null,
        prompt: hubAsset.prompt ?? null,
        tags: hubAsset.tags || [],
        visibility: hubAsset.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
        isFeatured: Boolean(hubAsset.isFavorite),
        sortOrder: 100,
        usageCount: hubAsset.usageCount ?? 0,
        source: 'MEDIA_HUB',
        createdAt: hubAsset.createdAt,
      });
    }

    const slotFilter = opts?.slot?.trim() ? this.normalizeSlot(opts.slot) : undefined;
    const intentFilter = opts?.intent?.trim() ? this.normalizeIntent(opts.intent) : undefined;
    const vectorFilter = this.normalizeVectorTag(opts?.vectorTag);

    const filteredAssets = mergedAssets.filter((asset) => {
      if (slotFilter && asset.slot !== slotFilter) return false;
      if (intentFilter && asset.intent !== intentFilter) return false;
      if (vectorFilter && asset.vectorTag !== vectorFilter && !asset.tags.includes(`vector:${vectorFilter}`)) {
        return false;
      }
      return true;
    });

    const filteredViews = vectorFilter
      ? dbViews.filter(
          (v) =>
            v.tags.includes(`vector:${vectorFilter}`) ||
            v.tags.includes(vectorFilter) ||
            v.text.toLowerCase().includes(vectorFilter.toLowerCase()),
        )
      : dbViews;

    const developmentVectors = this.buildDevelopmentVectors(actor, mergedAssets, dbViews);
    const recommendedAssetIds = mergedAssets
      .filter((a) => a.isFeatured || a.slot === 'DECISION_CARD' || a.slot === 'ATTENTION_HOOK')
      .slice(0, 6)
      .map((a) => a.mediaAssetId || a.id);

    return {
      actor,
      folderPath,
      seasonsFeedSlug,
      assets: filteredAssets,
      views: filteredViews,
      developmentVectors,
      seasonsFeed: {
        connected: Boolean(seasonsFeed.connected),
        total: Number(seasonsFeed.total ?? 0),
        items: Array.isArray(seasonsFeed.items) ? seasonsFeed.items : [],
        ...('error' in seasonsFeed && seasonsFeed.error ? { error: seasonsFeed.error } : {}),
      },
      agentBrief: {
        recommendedAssetIds,
        exampleDecisionsCount: dbViews.filter((v) => v.type === 'proposal' || v.type === 'action').length,
        primarySkills: (actor.skills ?? [])
          .slice()
          .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)) || b.level - a.level)
          .slice(0, 4)
          .map((s) => ({ id: s.id, name: s.name, category: s.category, level: s.level })),
        skillTags: Array.from(new Set((actor.skills ?? []).flatMap((s) => s.tags ?? []))).slice(0, 12),
        summaryPromptHint:
          `${actor.name} (${actor.tower ?? actor.category}): ${actor.paradoxPhilosophy} ` +
          `Ключевые скиллы: ${(actor.skills ?? []).map((s) => `${s.name} [${s.level}/5]`).join(', ') || 'не указаны'}. ` +
          `Доступно ассетов витрины: ${mergedAssets.length}, заметок взглядов: ${dbViews.length}, векторов: ${developmentVectors.length}.`,
      },
    };
  }

  private async listStoredAssets(actorId: string): Promise<CharacterShowcaseAssetDto[]> {
    try {
      await this.ensureSchema();
      const { rows } = await this.db.query(
        `
          SELECT
            id,
            actor_id AS "actorId",
            media_asset_id AS "mediaAssetId",
            slot,
            intent,
            vector_tag AS "vectorTag",
            title,
            caption,
            url,
            thumbnail_url AS "thumbnailUrl",
            filename,
            mime_type AS "mimeType",
            source_asset_id AS "sourceAssetId",
            style,
            prompt,
            COALESCE(tags, '{}'::text[]) AS tags,
            visibility,
            is_featured AS "isFeatured",
            sort_order AS "sortOrder",
            usage_count AS "usageCount",
            created_at AS "createdAt"
          FROM character_showcase_assets
          WHERE actor_id = $1
          ORDER BY is_featured DESC, sort_order ASC, created_at DESC
        `,
        [actorId],
      );
      return rows.map((row) => this.mapAssetRow(row));
    } catch {
      return [...(this.memoryAssets.get(actorId) ?? [])];
    }
  }

  private async listCharacterViews(actorId: string): Promise<CharacterViewNoteDto[]> {
    try {
      const { rows } = await this.db.query(
        `
          SELECT
            id,
            board_id AS "boardId",
            date_key AS "dateKey",
            time,
            type,
            actor_id AS "actorId",
            actor_name AS "actorName",
            title,
            text,
            mood_emoji AS "moodEmoji",
            COALESCE(tags, '{}'::text[]) AS tags,
            COALESCE(media_attachments, '[]'::jsonb) AS "mediaAttachments",
            is_pinned_to_hero AS "isPinnedToHero",
            votes_count AS "votesCount",
            seasons_note_id AS "seasonsNoteId",
            seasons_synced_at AS "seasonsSyncedAt",
            created_at AS "createdAt"
          FROM timeline_notes
          WHERE actor_id = $1 OR sub_actor_id = $1
          ORDER BY is_pinned_to_hero DESC, created_at DESC
          LIMIT 40
        `,
        [actorId],
      );
      const dbNotes: CharacterViewNoteDto[] = rows.map((r) => ({
        id: r.id,
        boardId: r.boardId,
        dateKey: r.dateKey,
        time: r.time,
        type: r.type,
        actorId: r.actorId,
        actorName: r.actorName,
        title: r.title ?? null,
        text: r.text,
        moodEmoji: r.moodEmoji ?? null,
        tags: Array.isArray(r.tags) ? r.tags : [],
        mediaAttachments: Array.isArray(r.mediaAttachments) ? r.mediaAttachments : [],
        isPinnedToHero: Boolean(r.isPinnedToHero),
        votesCount: Number(r.votesCount ?? 1),
        seasonsNoteId: r.seasonsNoteId ?? null,
        seasonsSyncedAt: r.seasonsSyncedAt ? new Date(r.seasonsSyncedAt).toISOString() : null,
        createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      }));

      const memNotes = this.memoryViews.get(actorId) ?? [];
      const seeded = dbNotes.length === 0 && memNotes.length === 0 ? SEEDED_VIEWS_BY_ACTOR[actorId] ?? [] : [];
      return [...memNotes, ...dbNotes, ...seeded];
    } catch {
      const memNotes = this.memoryViews.get(actorId) ?? [];
      const seeded = memNotes.length === 0 ? SEEDED_VIEWS_BY_ACTOR[actorId] ?? [] : [];
      return [...memNotes, ...seeded];
    }
  }

  private buildDevelopmentVectors(
    actor: ArenaActorCardDto,
    assets: CharacterShowcaseAssetDto[],
    views: CharacterViewNoteDto[],
  ): CharacterDevelopmentVectorDto[] {
    const map = new Map<string, CharacterDevelopmentVectorDto>();

    const ensure = (
      rawTag: string,
      label: string,
      source: CharacterDevelopmentVectorDto['source'],
    ): CharacterDevelopmentVectorDto => {
      const key = rawTag.trim().toLowerCase();
      const existing = map.get(key);
      if (existing) return existing;
      const created: CharacterDevelopmentVectorDto = {
        tag: key,
        label,
        source,
        notesCount: 0,
        assetsCount: 0,
      };
      map.set(key, created);
      return created;
    };

    for (const cond of actor.workConditions ?? []) {
      const slug = cond
        .toLowerCase()
        .replace(/[^a-zа-яё0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      if (slug) ensure(slug, cond, 'WORK_CONDITION');
    }

    for (const view of views) {
      for (const tag of view.tags) {
        if (tag.startsWith('vector:')) {
          const clean = tag.slice(7);
          const item = ensure(clean, clean, 'NOTE');
          item.notesCount += 1;
        }
      }
    }

    for (const asset of assets) {
      if (asset.vectorTag) {
        const item = ensure(asset.vectorTag, asset.vectorTag, 'ASSET');
        item.assetsCount += 1;
      }
      for (const tag of asset.tags) {
        if (tag.startsWith('vector:')) {
          const clean = tag.slice(7);
          const item = ensure(clean, clean, 'ASSET');
          if (clean !== asset.vectorTag) item.assetsCount += 1;
        }
      }
    }

    if (map.size === 0) {
      for (const affinity of actor.affinities.slice(0, 4)) {
        ensure(affinity, affinity, 'AFFINITY');
      }
    }

    return Array.from(map.values());
  }

  async addAsset(idOrHandle: string, dto: CreateShowcaseAssetDto): Promise<CharacterShowcaseAssetDto> {
    const actor = await this.actorsService.findOne(idOrHandle);
    const slot = this.normalizeSlot(dto.slot);
    const intent = this.normalizeIntent(dto.intent);
    const vectorTag = this.normalizeVectorTag(dto.vectorTag);
    const visibility: 'PUBLIC' | 'PRIVATE' = dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';

    const baseTags = Array.from(
      new Set([
        `character:${actor.id}`,
        'showcase',
        `slot:${slot.toLowerCase()}`,
        `intent:${intent}`,
        ...(vectorTag ? [`vector:${vectorTag}`] : []),
        ...(actor.tower ? [`tower:${actor.tower.toLowerCase()}`] : []),
        ...(Array.isArray(dto.tags) ? dto.tags : []),
      ]),
    );

    let url = dto.url?.trim() || '';
    let thumbnailUrl = dto.thumbnailUrl?.trim() || null;
    let filename = dto.filename?.trim() || null;
    let mimeType = dto.mimeType?.trim() || null;
    let mediaAssetId = dto.mediaAssetId?.trim() || null;

    const inlineDataUrl =
      dto.dataBase64?.trim() || (url.startsWith('data:') ? url : '');

    if (inlineDataUrl) {
      const uploadRes = await this.seasonsBridge.uploadMediaAttachment({
        filename: filename || `${actor.id}-${slot.toLowerCase()}-${Date.now()}.png`,
        mimeType: mimeType || 'image/png',
        dataBase64: inlineDataUrl,
        caption: dto.caption || dto.title || `${actor.name} · ${slot}`,
        boardPrivacy: visibility,
        folderPath: `universe/characters/${actor.id}/showcase`,
        tags: baseTags,
      });
      url = uploadRes.attachment.url;
      thumbnailUrl = uploadRes.attachment.thumbnailUrl || uploadRes.attachment.url;
      filename = uploadRes.attachment.filename || filename;
      mimeType = uploadRes.attachment.mimeType || mimeType;
      mediaAssetId = uploadRes.attachment.mediaAssetId || mediaAssetId;
    } else if (mediaAssetId && !url) {
      const resolved = await this.seasonsBridge.resolveMediaHubAttachments([mediaAssetId], {
        trackUsage: false,
      });
      if (resolved[0]) {
        url = resolved[0].url;
        thumbnailUrl = resolved[0].thumbnailUrl || resolved[0].url;
        filename = resolved[0].filename || filename;
        mimeType = resolved[0].mimeType || mimeType;
      }
    }

    if (!url) {
      throw new BadRequestException('Необходимо передать dataBase64, url или существующий mediaAssetId.');
    }

    const record: CharacterShowcaseAssetDto = {
      id: `showcase-${crypto.randomUUID().slice(0, 12)}`,
      actorId: actor.id,
      mediaAssetId,
      slot,
      intent,
      vectorTag,
      title: dto.title?.trim() || filename || `${actor.name} · ${slot}`,
      caption: dto.caption?.trim() || null,
      url,
      thumbnailUrl: thumbnailUrl || url,
      filename,
      mimeType,
      sourceAssetId: dto.sourceAssetId?.trim() || null,
      style: dto.style?.trim() || null,
      prompt: dto.prompt?.trim() || null,
      tags: baseTags,
      visibility,
      isFeatured: Boolean(dto.isFeatured),
      sortOrder: Number(dto.sortOrder ?? 0),
      usageCount: 0,
      source: 'SHOWCASE_DB',
      createdAt: new Date().toISOString(),
    };

    try {
      await this.ensureSchema();
      await this.db.query(
        `
          INSERT INTO character_showcase_assets (
            id, actor_id, media_asset_id, slot, intent, vector_tag,
            title, caption, url, thumbnail_url, filename, mime_type,
            source_asset_id, style, prompt, tags, visibility, is_featured, sort_order
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $16, $17, $18, $19
          )
        `,
        [
          record.id,
          record.actorId,
          record.mediaAssetId,
          record.slot,
          record.intent,
          record.vectorTag,
          record.title,
          record.caption,
          record.url,
          record.thumbnailUrl,
          record.filename,
          record.mimeType,
          record.sourceAssetId,
          record.style,
          record.prompt,
          record.tags,
          record.visibility,
          record.isFeatured,
          record.sortOrder,
        ],
      );
    } catch {
      const existing = this.memoryAssets.get(actor.id) ?? [];
      this.memoryAssets.set(actor.id, [record, ...existing]);
    }

    return record;
  }

  async addAssetsBatch(
    idOrHandle: string,
    dto: CreateShowcaseAssetsBatchDto,
  ): Promise<{ uploadedCount: number; assets: CharacterShowcaseAssetDto[] }> {
    const items = Array.isArray(dto.items) ? dto.items : [];
    if (items.length === 0) {
      throw new BadRequestException('Список items для загрузки ассетов не может быть пустым.');
    }

    const actor = await this.actorsService.findOne(idOrHandle);
    const assets: CharacterShowcaseAssetDto[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const merged: CreateShowcaseAssetDto = {
        ...item,
        slot: item.slot ?? dto.defaultSlot,
        intent: item.intent ?? dto.defaultIntent,
        vectorTag: item.vectorTag ?? dto.defaultVectorTag,
        caption: item.caption ?? dto.defaultCaption,
        visibility: item.visibility ?? dto.defaultVisibility,
        isFeatured: item.isFeatured ?? dto.defaultIsFeatured,
        sortOrder: item.sortOrder ?? i,
      };
      assets.push(await this.addAsset(actor.id, merged));
    }

    return { uploadedCount: assets.length, assets };
  }

  async updateAsset(
    idOrHandle: string,
    assetRecordId: string,
    dto: UpdateShowcaseAssetDto,
  ): Promise<CharacterShowcaseAssetDto> {
    const actor = await this.actorsService.findOne(idOrHandle);
    const list = await this.listStoredAssets(actor.id);
    const current = list.find((a) => a.id === assetRecordId);
    if (!current) {
      throw new NotFoundException(`Ассет витрины '${assetRecordId}' для персонажа '${actor.id}' не найден.`);
    }

    const nextSlot = dto.slot !== undefined ? this.normalizeSlot(dto.slot) : current.slot;
    const nextIntent = dto.intent !== undefined ? this.normalizeIntent(dto.intent) : current.intent;
    const nextVectorTag =
      dto.vectorTag !== undefined ? this.normalizeVectorTag(dto.vectorTag) : current.vectorTag;

    const preservedTags = (current.tags || []).filter(
      (t) => !t.startsWith('slot:') && !t.startsWith('intent:') && !t.startsWith('vector:'),
    );
    const nextTags = Array.from(
      new Set([
        ...preservedTags,
        `slot:${nextSlot.toLowerCase()}`,
        `intent:${nextIntent}`,
        ...(nextVectorTag ? [`vector:${nextVectorTag}`] : []),
      ]),
    );

    const updated: CharacterShowcaseAssetDto = {
      ...current,
      slot: nextSlot,
      intent: nextIntent,
      vectorTag: nextVectorTag,
      title: dto.title !== undefined ? dto.title : current.title,
      caption: dto.caption !== undefined ? dto.caption : current.caption,
      isFeatured: dto.isFeatured !== undefined ? Boolean(dto.isFeatured) : current.isFeatured,
      sortOrder: dto.sortOrder !== undefined ? Number(dto.sortOrder) : current.sortOrder,
      tags: nextTags,
    };

    try {
      await this.ensureSchema();
      await this.db.query(
        `
          UPDATE character_showcase_assets
          SET slot = $3,
              intent = $4,
              vector_tag = $5,
              title = $6,
              caption = $7,
              is_featured = $8,
              sort_order = $9,
              tags = $10
          WHERE id = $1 AND actor_id = $2
        `,
        [
          updated.id,
          actor.id,
          updated.slot,
          updated.intent,
          updated.vectorTag,
          updated.title,
          updated.caption,
          updated.isFeatured,
          updated.sortOrder,
          updated.tags,
        ],
      );
    } catch {
      const mem = this.memoryAssets.get(actor.id) ?? [];
      this.memoryAssets.set(
        actor.id,
        mem.map((item) => (item.id === updated.id ? updated : item)),
      );
    }

    return updated;
  }

  async deleteAsset(idOrHandle: string, assetRecordId: string): Promise<{ deleted: boolean; id: string }> {
    const actor = await this.actorsService.findOne(idOrHandle);
    try {
      await this.ensureSchema();
      const res = await this.db.query(
        `DELETE FROM character_showcase_assets WHERE id = $1 AND actor_id = $2 RETURNING id`,
        [assetRecordId, actor.id],
      );
      if (res.rows.length === 0) {
        throw new NotFoundException(`Ассет витрины '${assetRecordId}' не найден.`);
      }
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      const mem = this.memoryAssets.get(actor.id) ?? [];
      this.memoryAssets.set(
        actor.id,
        mem.filter((item) => item.id !== assetRecordId),
      );
    }
    return { deleted: true, id: assetRecordId };
  }

  /** Resolves Showcase or Media Hub asset IDs into NoteMediaAttachmentInput[] and increments usage counters. */
  async resolveAttachmentsByAssetIds(
    assetIds: string[],
    opts?: { trackUsage?: boolean },
  ): Promise<NoteMediaAttachmentInput[]> {
    const cleanIds = Array.from(new Set(assetIds.map((id) => id.trim()).filter(Boolean)));
    if (cleanIds.length === 0) return [];

    const resolved: NoteMediaAttachmentInput[] = [];
    const missingForHub: string[] = [];

    for (const id of cleanIds) {
      let matched: CharacterShowcaseAssetDto | undefined;
      try {
        await this.ensureSchema();
        const { rows } = await this.db.query(
          `
            SELECT
              id,
              actor_id AS "actorId",
              media_asset_id AS "mediaAssetId",
              slot, intent, vector_tag AS "vectorTag",
              title, caption, url, thumbnail_url AS "thumbnailUrl",
              filename, mime_type AS "mimeType",
              source_asset_id AS "sourceAssetId",
              style, prompt, COALESCE(tags, '{}'::text[]) AS tags,
              visibility, is_featured AS "isFeatured", sort_order AS "sortOrder",
              usage_count AS "usageCount", created_at AS "createdAt"
            FROM character_showcase_assets
            WHERE id = $1 OR media_asset_id = $1
            LIMIT 1
          `,
          [id],
        );
        if (rows[0]) {
          matched = this.mapAssetRow(rows[0]);
          if (opts?.trackUsage !== false) {
            await this.db
              .query(`UPDATE character_showcase_assets SET usage_count = usage_count + 1 WHERE id = $1`, [
                matched.id,
              ])
              .catch(() => undefined);
          }
        }
      } catch {
        for (const list of this.memoryAssets.values()) {
          matched = list.find((a) => a.id === id || a.mediaAssetId === id);
          if (matched) {
            if (opts?.trackUsage !== false) matched.usageCount += 1;
            break;
          }
        }
      }

      if (matched) {
        resolved.push({
          url: matched.url,
          thumbnailUrl: matched.thumbnailUrl || matched.url,
          filename: matched.filename || undefined,
          mimeType: matched.mimeType || undefined,
          caption: matched.caption || matched.title || undefined,
          alt: matched.title || matched.caption || undefined,
          isMain: resolved.length === 0,
          mediaAssetId: matched.mediaAssetId || matched.id,
        });
      } else {
        missingForHub.push(id);
      }
    }

    if (missingForHub.length > 0) {
      const fromHub = await this.seasonsBridge.resolveMediaHubAttachments(missingForHub, opts);
      for (const item of fromHub) {
        resolved.push({ ...item, isMain: resolved.length === 0 });
      }
    }

    return resolved;
  }

  /** Creates a character worldview/vector note, attaches showcase assets, and syncs to Lemon Seasons. */
  async createViewNote(
    idOrHandle: string,
    dto: CreateCharacterViewNoteDto,
    profileId?: string,
  ): Promise<{ note: CharacterViewNoteDto; seasonsSync: { synced: boolean; feedSlug: string; noteId?: string; error?: string } }> {
    const text = dto.text?.trim();
    if (!text) {
      throw new BadRequestException('Текст заметки взглядов обязателен.');
    }

    const actor = await this.actorsService.findOne(idOrHandle);
    const nowMsk = getMoscowNowFormatted();
    const [hh, mm] = nowMsk.time.split(':').map(Number);
    const timeMinutes = (hh || 0) * 60 + (mm || 0);
    const vectorTag = this.normalizeVectorTag(dto.vectorTag);
    const noteId = `note-view-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const boardId = dto.boardId?.trim() || 'board-global-day';
    const noteType = dto.type || 'thought';
    const moodEmoji = dto.moodEmoji?.trim() || '✨';
    const pinToHero = dto.pinToHero !== false;

    const tags = mergeNoteTags(text, [
      'character-views',
      ...(vectorTag ? [`vector:${vectorTag}`] : []),
      ...(Array.isArray(dto.tags) ? dto.tags : []),
    ]);

    const mediaAttachments = Array.isArray(dto.mediaAssetIds) && dto.mediaAssetIds.length > 0
      ? await this.resolveAttachmentsByAssetIds(dto.mediaAssetIds, { trackUsage: true })
      : [];

    const todoList: NoteTodoItem[] = Array.isArray(dto.todoList)
      ? dto.todoList
          .filter((item) => item?.title?.trim())
          .map((item, idx) => ({
            id: item.id || `vec-todo-${idx + 1}`,
            title: item.title.trim(),
            completed: Boolean(item.completed),
            priority: item.priority || 'MEDIUM',
            scope: 'PROJECT',
            author: actor.name,
          }))
      : [];

    const note: CharacterViewNoteDto = {
      id: noteId,
      boardId,
      dateKey: nowMsk.dateKey,
      time: nowMsk.time,
      type: noteType,
      actorId: actor.id,
      actorName: actor.name,
      title: dto.title?.trim() || null,
      text,
      moodEmoji,
      tags,
      mediaAttachments,
      isPinnedToHero: pinToHero,
      votesCount: 1,
      seasonsNoteId: null,
      seasonsSyncedAt: null,
      createdAt: new Date().toISOString(),
    };

    try {
      await this.db.query(
        `
          INSERT INTO timeline_notes (
            id, board_id, date_key, time, time_minutes, type, visibility,
            actor_id, actor_name, actor_avatar, actor_accent, actor_title,
            author_profile_id, title, text, mood_emoji, tags, media_attachments,
            is_pinned_to_hero, votes_count
          ) VALUES (
            $1, $2, $3, $4, $5, $6, 'PUBLIC',
            $7, $8, $9, $10, $11,
            $12::uuid, $13, $14, $15, $16, $17::jsonb,
            $18, 1
          )
        `,
        [
          note.id,
          boardId,
          nowMsk.dateKey,
          nowMsk.time,
          timeMinutes,
          noteType,
          actor.id,
          actor.name,
          actor.avatarIcon,
          actor.accentColor,
          actor.title,
          profileId || actor.ownerProfileId || null,
          note.title,
          note.text,
          moodEmoji,
          tags,
          JSON.stringify(mediaAttachments),
          pinToHero,
        ],
      );
    } catch {
      const existing = this.memoryViews.get(actor.id) ?? [];
      this.memoryViews.set(actor.id, [note, ...existing]);
    }

    const seasonsSync = await this.seasonsBridge.syncCharacterViewNote({
      note: {
        id: note.id,
        boardId,
        dateKey: note.dateKey,
        time: note.time,
        type: note.type,
        actorId: actor.id,
        actorName: actor.name,
        actorAvatar: actor.avatarIcon,
        authorProfileId: profileId || actor.ownerProfileId || null,
        title: note.title,
        text: note.text,
        moodEmoji: note.moodEmoji,
        tags,
        mediaAttachments,
      },
      actor: {
        id: actor.id,
        name: actor.name,
        title: actor.title,
        tower: actor.tower ?? null,
      },
      vectorTags: vectorTag ? [`vector:${vectorTag}`] : [],
      todoList,
    });

    if (seasonsSync.synced && seasonsSync.noteId) {
      note.seasonsNoteId = seasonsSync.noteId;
      note.seasonsSyncedAt = new Date().toISOString();
    }

    return { note, seasonsSync };
  }

  /** Sets a real PNG/JPG/WebP avatar image (supporting >620KB, up to 15MB) for a character via multipart file or dataBase64/url. */
  async setCharacterAvatar(
    idOrHandle: string,
    dto: SetCharacterAvatarDto,
    file?: { originalname?: string; mimetype?: string; buffer: Buffer },
  ): Promise<{
    actorId: string;
    avatarImageUrl: string;
    mimeType?: string;
    sizeBytes?: number;
  }> {
    const actor = await this.actorsService.findOne(idOrHandle);
    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    const maxBinaryBytes = 15 * 1024 * 1024; // 15 MB

    let avatarImageUrl = dto?.url?.trim() || '';
    let mimeType = dto?.mimeType?.trim().toLowerCase() || undefined;
    let sizeBytes: number | undefined;

    const inlineData = dto?.dataBase64?.trim() || (avatarImageUrl.startsWith('data:') ? avatarImageUrl : '');

    if (file?.buffer || inlineData) {
      let resolvedMime = (file?.mimetype || mimeType || 'image/png').toLowerCase();
      let buffer: Buffer;

      if (file?.buffer) {
        buffer = file.buffer;
      } else {
        const dataUrlMatch = inlineData.match(/^data:([^;]+);base64,/i);
        resolvedMime = (dataUrlMatch?.[1] || mimeType || 'image/png').toLowerCase();
        const cleanBase64 = inlineData.replace(/^data:[^;]+;base64,/, '');
        buffer = Buffer.from(cleanBase64, 'base64');
      }

      if (!allowedMimes.has(resolvedMime)) {
        throw new BadRequestException('Поддерживаются только PNG, JPG или WebP изображения для аватара.');
      }
      if (buffer.byteLength === 0) {
        throw new BadRequestException('Файл изображения пуст.');
      }
      if (buffer.byteLength > maxBinaryBytes) {
        throw new BadRequestException('Размер изображения аватара превышает лимит 15 МБ.');
      }

      const ext = resolvedMime === 'image/png' ? 'png' : resolvedMime === 'image/webp' ? 'webp' : 'jpg';
      const filename = file?.originalname?.trim() || dto?.filename?.trim() || `${actor.id}-avatar.${ext}`;
      const uploadOptions = {
        filename,
        mimeType: resolvedMime,
        caption: `${actor.name} · Real Avatar`,
        boardPrivacy: 'PUBLIC' as const,
        folderPath: `universe/characters/${actor.id}/avatar`,
        tags: [`character:${actor.id}`, 'real-avatar', 'showcase'],
      };
      const uploadRes =
        file?.buffer && typeof (this.seasonsBridge as any).uploadMediaBuffer === 'function'
          ? await this.seasonsBridge.uploadMediaBuffer({ ...uploadOptions, buffer })
          : await this.seasonsBridge.uploadMediaAttachment({
              ...uploadOptions,
              dataBase64: inlineData || `data:${resolvedMime};base64,${buffer.toString('base64')}`,
            });

      avatarImageUrl = uploadRes.attachment.url;
      mimeType = resolvedMime;
      sizeBytes = buffer.byteLength;
    } else if (dto?.showcaseAssetId?.trim()) {
      const targetId = dto.showcaseAssetId.trim();
      const assets = await this.listStoredAssets(actor.id);
      const found = assets.find((a) => a.id === targetId || a.mediaAssetId === targetId);
      if (!found) {
        throw new NotFoundException(`Ассет витрины '${targetId}' не найден для персонажа '${actor.id}'.`);
      }
      avatarImageUrl = found.url;
      mimeType = found.mimeType ?? undefined;
    }

    if (!avatarImageUrl) {
      throw new BadRequestException('Передайте файл, dataBase64 (PNG/JPG/WebP), url или showcaseAssetId.');
    }

    await this.actorsService.setAvatarImageUrl(actor.id, avatarImageUrl);

    return {
      actorId: actor.id,
      avatarImageUrl,
      ...(mimeType ? { mimeType } : {}),
      ...(sizeBytes !== undefined ? { sizeBytes } : {}),
    };
  }

  /** Clears a character's custom PNG/JPG/WebP avatar image (falls back to vector SVG icon). */
  async deleteCharacterAvatar(idOrHandle: string): Promise<{
    actorId: string;
    avatarImageUrl: null;
    deleted: boolean;
  }> {
    const actor = await this.actorsService.findOne(idOrHandle);
    await this.actorsService.setAvatarImageUrl(actor.id, null);
    return {
      actorId: actor.id,
      avatarImageUrl: null,
      deleted: true,
    };
  }
}
