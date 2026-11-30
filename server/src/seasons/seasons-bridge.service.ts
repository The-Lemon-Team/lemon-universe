import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  MediaAsset,
  MediaIngestRequest,
  MediaLifecycleAxon,
  MediaVisibility,
} from '@lemon/media-hub-neurons';
import {
  IngestSeasonNoteInput,
  NoteMediaAttachmentInput,
  NoteTodoItem,
  SeasonsApiClient,
  SeasonsCombinatorBridge,
  SeasonsMediaAxon,
} from '@lemon/seasons-neurons';
import { DatabaseService } from '../database/database.service';
import { BoardPrivacy, TimelineBoardMode } from '../timelines/timelines.privacy';

export interface TimelineBoardSyncTarget {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  hashtags?: string[];
  icon?: string;
  privacy: BoardPrivacy;
  boardKind: string;
  boardMode: TimelineBoardMode;
  ownerProfileId?: string | null;
  seasonsStreamSlug: string;
  seasonsFeedSlug: string;
}

export interface TimelineNoteSyncPayload {
  id: string;
  boardId: string;
  dateKey: string;
  time: string;
  type: string;
  actorId: string;
  actorName: string;
  actorAvatar: string;
  subActorId?: string | null;
  authorProfileId?: string | null;
  authorProfileName?: string | null;
  title?: string | null;
  text: string;
  moodEmoji?: string | null;
  tags?: string[];
  mediaAttachments?: NoteMediaAttachmentInput[];
  crossRefs?: any[];
  replyToNoteId?: string | null;
  activeFlowSessionIds?: string[];
}

export interface MediaUploadInputDto {
  filename: string;
  mimeType: string;
  dataBase64: string;
  caption?: string;
  boardPrivacy?: BoardPrivacy;
  folderPath?: string;
  tags?: string[];
}

export interface MediaBufferUploadInputDto {
  filename: string;
  mimeType?: string;
  buffer: Buffer;
  caption?: string;
  boardPrivacy?: BoardPrivacy;
  folderPath?: string;
  tags?: string[];
}

export interface MediaMigrationReport {
  migratedActors: number;
  migratedAssets: number;
  migratedNotes: number;
  failed: number;
  details: string[];
}

interface ResolvedAccountContext {
  seasonsUserId?: string;
  client: SeasonsApiClient;
  bridge: SeasonsCombinatorBridge;
  mediaAxon: SeasonsMediaAxon;
}

@Injectable()
export class SeasonsBridgeService implements OnModuleDestroy {
  private readonly logger = new Logger(SeasonsBridgeService.name);
  public readonly seasonsUrl: string;
  public readonly mediaHubUrl: string;
  private readonly defaultSeasonsToken: string;
  private readonly mediaHubApiKey?: string;
  private readonly mediaHubUsername: string;
  private readonly mediaHubPassword: string;
  private readonly localMediaDir: string;
  private mediaHubAuthInFlight: Promise<void> | null = null;
  private readonly defaultClient: SeasonsApiClient;
  private readonly defaultBridge: SeasonsCombinatorBridge;
  private readonly mediaAxon: MediaLifecycleAxon;
  private readonly defaultSeasonsMediaAxon: SeasonsMediaAxon;
  private readonly ensuredStreams = new Set<string>();

  constructor(private readonly db: DatabaseService) {
    this.seasonsUrl = (process.env.LEMON_SEASONS_URL || 'http://127.0.0.1:3001').replace(/\/+$/, '');
    this.mediaHubUrl = (process.env.LEMON_MEDIA_HUB_URL || 'http://127.0.0.1:3005').replace(/\/+$/, '');
    this.defaultSeasonsToken =
      process.env.LEMON_SEASONS_TOKEN ||
      'lenta_adm_master_permanent_7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c';
    this.mediaHubApiKey = process.env.LEMON_MEDIA_HUB_API_KEY?.trim() || undefined;
    this.mediaHubUsername = process.env.LEMON_MEDIA_HUB_USERNAME?.trim() || 'admin';
    this.mediaHubPassword = process.env.LEMON_MEDIA_HUB_PASSWORD?.trim() || 'lemon_admin_change_me';
    this.localMediaDir = path.resolve(process.env.LEMON_MEDIA_LOCAL_DIR?.trim() || 'uploads/media');

    this.defaultClient = new SeasonsApiClient({
      baseUrl: this.seasonsUrl,
      token: this.defaultSeasonsToken,
    });

    this.defaultBridge = new SeasonsCombinatorBridge({
      seasons: this.defaultClient,
      defaultStreamSlug: 'lemon-universe',
      defaultPrivacy: 'private',
      bestEffortTelemetry: true,
    });

    this.mediaAxon = new MediaLifecycleAxon({
      baseUrl: this.mediaHubUrl,
      token: process.env.LEMON_MEDIA_HUB_TOKEN?.trim() || undefined,
      apiKey: this.mediaHubApiKey,
      folderPath: 'universe/timelines',
      autoConnectSse: false,
    });

    this.defaultSeasonsMediaAxon = new SeasonsMediaAxon({
      bridge: this.defaultBridge,
      mediaAxon: this.mediaAxon,
      defaultFolderPath: 'universe/timelines',
    });
  }

  onModuleDestroy(): void {
    this.mediaAxon.stop();
  }

  isDataUrl(value?: string | null): boolean {
    return typeof value === 'string' && /^data:[^;]+;base64,/i.test(value.trim());
  }

  /** Rewrites internal Media Hub URLs (e.g. host.docker.internal:3005) to browser-safe relative `/api/media/...` paths. */
  normalizeMediaUrl(rawUrl?: string | null): string {
    const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!trimmed) return '';
    if (trimmed.startsWith('/api/media/')) return trimmed;

    const match = trimmed.match(/^https?:\/\/[^/]+(\/api\/media\/.*)$/i);
    if (match) {
      return match[1];
    }
    return trimmed;
  }

  getMediaHubAuthHeaders(): Record<string, string> {
    return this.mediaAxon.apiClient.getAuthHeaders();
  }

  getLocalMediaFilePath(filename: string): string {
    const safeName = path.basename(filename);
    return path.join(this.localMediaDir, safeName);
  }

  async ensureMediaHubAuth(forceRefresh = false): Promise<void> {
    const headers = this.mediaAxon.apiClient.getAuthHeaders();
    if (!forceRefresh && (headers['X-Media-Api-Key'] || headers.Authorization)) {
      return;
    }
    if (this.mediaHubAuthInFlight) {
      return this.mediaHubAuthInFlight;
    }

    this.mediaHubAuthInFlight = (async () => {
      try {
        await this.mediaAxon.apiClient.loginAdmin(this.mediaHubUsername, this.mediaHubPassword);
      } catch (err) {
        this.logger.warn(
          `Media Hub admin login skipped: ${err instanceof Error ? err.message : String(err)}`,
        );
      } finally {
        this.mediaHubAuthInFlight = null;
      }
    })();

    return this.mediaHubAuthInFlight;
  }

  async resolveAccountId(profileId?: string | null): Promise<string | undefined> {
    if (!profileId) return undefined;
    try {
      const { rows } = await this.db.query<{ seasonsUserId: string | null }>(
        `SELECT seasons_user_id AS "seasonsUserId" FROM profiles WHERE id = $1::uuid LIMIT 1`,
        [profileId],
      );
      return rows[0]?.seasonsUserId?.trim() || undefined;
    } catch {
      return undefined;
    }
  }

  private async resolveAccountContext(profileId?: string | null): Promise<ResolvedAccountContext> {
    if (!profileId) {
      return {
        seasonsUserId: undefined,
        client: this.defaultClient,
        bridge: this.defaultBridge,
        mediaAxon: this.defaultSeasonsMediaAxon,
      };
    }

    try {
      const { rows } = await this.db.query<{
        seasonsUserId: string | null;
        seasonsUserKey: string | null;
      }>(
        `SELECT seasons_user_id AS "seasonsUserId", seasons_user_key AS "seasonsUserKey" FROM profiles WHERE id = $1::uuid LIMIT 1`,
        [profileId],
      );
      const row = rows[0];
      const seasonsUserId = row?.seasonsUserId?.trim() || undefined;
      const customKey = row?.seasonsUserKey?.trim();
      if (!customKey) {
        return {
          seasonsUserId,
          client: this.defaultClient,
          bridge: this.defaultBridge,
          mediaAxon: this.defaultSeasonsMediaAxon,
        };
      }

      const client = new SeasonsApiClient({ baseUrl: this.seasonsUrl, token: customKey });
      const bridge = new SeasonsCombinatorBridge({
        seasons: client,
        defaultStreamSlug: 'lemon-universe',
        defaultPrivacy: 'private',
        bestEffortTelemetry: true,
      });
      const mediaAxon = new SeasonsMediaAxon({
        bridge,
        mediaAxon: this.mediaAxon,
        defaultFolderPath: 'universe/timelines',
      });
      return { seasonsUserId, client, bridge, mediaAxon };
    } catch {
      return {
        seasonsUserId: undefined,
        client: this.defaultClient,
        bridge: this.defaultBridge,
        mediaAxon: this.defaultSeasonsMediaAxon,
      };
    }
  }

  async checkSeasonsHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${this.seasonsUrl}/api/health`);
      return res.ok;
    } catch {
      return false;
    }
  }

  private normalizeStreamSlug(slug?: string): string {
    const raw = (slug || 'lemon_universe').trim();
    return raw.replace(/-/g, '_');
  }

  async ensureBoardTopology(board: TimelineBoardSyncTarget): Promise<void> {
    const streamSlug = this.normalizeStreamSlug(board.seasonsStreamSlug);
    const feedSlug = board.seasonsFeedSlug || `universe-${board.slug}`;
    const privacy: 'private' = 'private';
    const ctx = await this.resolveAccountContext(board.ownerProfileId);

    // Keep Feed.hashtags scoped to the board identifier so Lemon Seasons' OR-based feed filter
    // never pulls unrelated news/notes sharing generic tags like #economy or #design.
    const boardHashtags = [`board:${board.slug}`];

    try {
      const streamRes = await ctx.client.ensureStream({
        slug: streamSlug,
        title: '🌌 Lemon Universe',
        description: 'Приватный поток всех досок и каналов TimeLines из Lemon Universe',
        icon: '🌌',
        color: '#8b5cf6',
        privacy: 'private',
        tags: ['lemon-universe', 'timelines'],
      }).catch(() => undefined);

      const feedRes = await ctx.client.ensureFeed({
        slug: feedSlug,
        title: board.title,
        description: board.description || undefined,
        icon: board.icon || 'timeline',
        privacy,
        hashtags: boardHashtags,
      });

      const streamId = streamRes?.id || streamSlug;
      const feedId = feedRes?.id || feedSlug;
      await ctx.client.attachFeedToStream(streamId, feedId).catch(() => undefined);

      this.ensuredStreams.add(`${streamSlug}:${privacy}`);
    } catch (err) {
      this.logger.debug(
        `Seasons topology ensure skipped (${streamSlug}/${feedSlug}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async ensureTimelinesStream(opts?: {
    streamSlug?: string;
    profileId?: string | null;
  }): Promise<{
    success: boolean;
    stream?: any;
    streamSlug: string;
    attachedFeedsCount: number;
    feeds: Array<{ slug: string; title: string; attached: boolean }>;
    error?: string;
  }> {
    const streamSlug = this.normalizeStreamSlug(opts?.streamSlug);
    const ctx = await this.resolveAccountContext(opts?.profileId);

    try {
      const streamRes = await ctx.client.ensureStream({
        slug: streamSlug,
        title: '🌌 Lemon Universe',
        description: 'Приватный поток всех досок и каналов TimeLines из Lemon Universe',
        icon: '🌌',
        color: '#8b5cf6',
        privacy: 'private',
        tags: ['lemon-universe', 'timelines', 'universe'],
      });

      const streamId = streamRes?.id || streamSlug;

      const { rows: boards } = await this.db
        .query<any>(
          `
        SELECT
          id, slug, title, description, hashtags, icon, privacy,
          board_kind AS "boardKind",
          board_mode AS "boardMode",
          seasons_stream_slug AS "seasonsStreamSlug",
          seasons_feed_slug AS "seasonsFeedSlug"
        FROM timeline_boards
        WHERE is_archived = FALSE
        ORDER BY created_at ASC
      `,
        )
        .catch(() => ({ rows: [] }));

      const feedTargets: Array<{
        slug: string;
        title: string;
        icon: string;
        privacy: 'public' | 'private';
        hashtags?: string[];
      }> = [
        {
          slug: 'universe-personal-feed',
          title: 'Личный фид Universe',
          icon: '👤',
          privacy: 'private',
          hashtags: ['board:global-day'],
        },
      ];

      for (const b of boards) {
        const feedSlug = b.seasonsFeedSlug || `universe-${b.slug}`;
        if (!feedTargets.some((f) => f.slug === feedSlug)) {
          feedTargets.push({
            slug: feedSlug,
            title: b.title || feedSlug,
            icon: b.icon || 'timeline',
            privacy: 'private',
            hashtags: [`board:${b.slug}`],
          });
        }
      }

      const results: Array<{ slug: string; title: string; attached: boolean }> = [];
      let attachedCount = 0;

      for (const f of feedTargets) {
        try {
          const feedRes = await ctx.client.ensureFeed({
            slug: f.slug,
            title: f.title,
            icon: f.icon,
            privacy: f.privacy,
            hashtags: f.hashtags || [],
          });
          const feedId = feedRes?.id || f.slug;
          await ctx.client.attachFeedToStream(streamId, feedId).catch(() => undefined);
          results.push({ slug: f.slug, title: f.title, attached: true });
          attachedCount++;
        } catch {
          results.push({ slug: f.slug, title: f.title, attached: false });
        }
      }

      this.ensuredStreams.add(`${streamSlug}:public`);
      this.ensuredStreams.add(`${streamSlug}:private`);

      return {
        success: true,
        stream: streamRes,
        streamSlug,
        attachedFeedsCount: attachedCount,
        feeds: results,
      };
    } catch (err) {
      return {
        success: false,
        streamSlug,
        attachedFeedsCount: 0,
        feeds: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async fetchSeasonsStream(rawSlug?: string, profileId?: string) {
    try {
      const streamSlug = this.normalizeStreamSlug(rawSlug);
      const ctx = await this.resolveAccountContext(profileId);
      const stream = await ctx.client.ensureStream({
        slug: streamSlug,
        title: '🌌 Lemon Universe',
        description: 'Сводный поток всех досок и каналов TimeLines из Lemon Universe',
        icon: '🌌',
        color: '#8b5cf6',
        privacy: 'public',
        tags: ['lemon-universe', 'timelines', 'universe'],
      });
      return {
        connected: true,
        stream,
      };
    } catch (err) {
      return {
        connected: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private extensionForMime(mimeType: string, fallbackName: string): string {
    const cleanMime = mimeType.toLowerCase();
    if (cleanMime.includes('webp')) return '.webp';
    if (cleanMime.includes('jpeg') || cleanMime.includes('jpg')) return '.jpg';
    if (cleanMime.includes('png')) return '.png';
    if (cleanMime.includes('gif')) return '.gif';
    if (cleanMime.includes('svg')) return '.svg';
    const ext = path.extname(fallbackName);
    return ext || '.bin';
  }

  private async saveLocalMediaFallback(
    buffer: Buffer,
    filename: string,
    mimeType: string,
    caption?: string,
  ): Promise<NoteMediaAttachmentInput> {
    await fs.mkdir(this.localMediaDir, { recursive: true });
    const ext = this.extensionForMime(mimeType, filename);
    const storedName = `${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(this.localMediaDir, storedName), buffer);
    const localUrl = `/api/media/local/${storedName}`;
    return {
      url: localUrl,
      thumbnailUrl: localUrl,
      filename,
      mimeType,
      sizeBytes: buffer.byteLength,
      caption,
      isMain: true,
    };
  }

  private normalizeAttachmentUrls(attachment: NoteMediaAttachmentInput): NoteMediaAttachmentInput {
    const url = this.normalizeMediaUrl(attachment.url);
    const thumbnailUrl = attachment.thumbnailUrl ? this.normalizeMediaUrl(attachment.thumbnailUrl) : url;
    return {
      ...attachment,
      url,
      thumbnailUrl,
    };
  }

  async uploadMediaBuffer(input: MediaBufferUploadInputDto): Promise<{
    uploadedToHub: boolean;
    attachment: NoteMediaAttachmentInput;
  }> {
    const mimeType = input.mimeType?.trim() || 'image/png';
    const visibility: MediaVisibility = input.boardPrivacy === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE';
    const req: MediaIngestRequest = {
      file: input.buffer,
      filename: input.filename,
      mimeType,
      folderPath: input.folderPath || 'universe/timelines',
      visibility,
      title: input.caption || input.filename,
      tags: ['lemon-universe', 'timelines', ...(input.tags || [])],
    };

    try {
      await this.ensureMediaHubAuth();
      let ingested;
      try {
        ingested = await this.mediaAxon.addMedia(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/401|403|unauthorized/i.test(msg)) {
          await this.ensureMediaHubAuth(true);
          ingested = await this.mediaAxon.addMedia(req);
        } else {
          throw err;
        }
      }

      let resolvedView: any;
      try {
        resolvedView = await this.mediaAxon.viewMedia({
          assetId: ingested.asset.id,
          trackUsage: false,
        });
      } catch {
        resolvedView = undefined;
      }

      const rawAttachment = this.defaultSeasonsMediaAxon.toNoteAttachment(ingested.asset, {
        isMain: true,
        caption: input.caption,
        resolvedView,
      });

      return {
        uploadedToHub: true,
        attachment: this.normalizeAttachmentUrls(rawAttachment),
      };
    } catch (err) {
      this.logger.warn(
        `Media Hub offline/unavailable, saving to local disk storage instead of inline base64: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return {
        uploadedToHub: false,
        attachment: await this.saveLocalMediaFallback(input.buffer, input.filename, mimeType, input.caption),
      };
    }
  }

  async uploadMediaAttachment(input: MediaUploadInputDto): Promise<{
    uploadedToHub: boolean;
    attachment: NoteMediaAttachmentInput;
  }> {
    const dataUrlMatch = input.dataBase64.match(/^data:([^;]+);base64,/i);
    const cleanBase64 = input.dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    return this.uploadMediaBuffer({
      buffer,
      filename: input.filename,
      mimeType: dataUrlMatch?.[1] || input.mimeType || 'image/png',
      caption: input.caption,
      boardPrivacy: input.boardPrivacy,
      folderPath: input.folderPath,
      tags: input.tags,
    });
  }

  async syncTimelineNote(
    note: TimelineNoteSyncPayload,
    board: TimelineBoardSyncTarget,
  ): Promise<{ synced: boolean; noteId?: string; externalId: string; seasonsAccountId?: string; error?: string }> {
    const origin =
      board.boardMode === 'AGENT_SUMMARY' || board.boardKind === 'CODING_SESSIONS'
        ? 'CODING_AGENT'
        : board.boardMode === 'DIARY'
          ? 'TIMELINE_DIARY'
          : 'NEURON_PARTY';

    const noteType =
      note.type === 'action' ? 'DONE' : note.type === 'proposal' ? 'EVENT' : 'SINGLE';

    const externalId = `${origin.toLowerCase()}:${board.id}:${note.id}`;
    // Sync timeline notes into Lemon Seasons' private `lemon_universe` contour so they stay isolated from public `all`.
    const privacy: 'public' | 'private' = 'private';
    const feedSlug = board.seasonsFeedSlug || `universe-${board.slug}`;
    const streamSlug = this.normalizeStreamSlug(board.seasonsStreamSlug);

    const ctx = await this.resolveAccountContext(note.authorProfileId || board.ownerProfileId);
    const summaryText = note.text.replace(/\s+/g, ' ').trim();
    const sliceCodePoints = (str: string, max: number) => Array.from(str).slice(0, max).join('');
    const title = note.title?.trim() || `${note.actorName}: ${sliceCodePoints(summaryText, 64)}`;

    const mediaList = Array.isArray(note.mediaAttachments) ? note.mediaAttachments : [];
    const existingAssetIds = mediaList
      .map((m) => m.mediaAssetId)
      .filter((id): id is string => Boolean(id));

    let parentNoteId: string | undefined = undefined;
    if (note.replyToNoteId) {
      try {
        const parentRes = await this.db.query<{ seasons_note_id: string | null }>(
          `SELECT seasons_note_id FROM timeline_notes WHERE id = $1 LIMIT 1`,
          [note.replyToNoteId],
        );
        if (parentRes.rows[0]?.seasons_note_id) {
          parentNoteId = parentRes.rows[0].seasons_note_id;
        } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(note.replyToNoteId)) {
          parentNoteId = note.replyToNoteId;
        }
      } catch (err) {
        this.logger.warn(`Could not resolve parent seasons_note_id for replyToNoteId=${note.replyToNoteId}: ${err}`);
      }
    }

    const ingestInput: IngestSeasonNoteInput = {
      externalId,
      title,
      content: note.text,
      summary: sliceCodePoints(summaryText, 180),
      type: noteType,
      privacy,
      ...(ctx.seasonsUserId ? { ownerUserId: ctx.seasonsUserId } : {}),
      status: 'PUBLISHED',
      feedSlug,
      streamSlug,
      author: note.actorId,
      parentNoteId,
      startDate: `${note.dateKey}T${note.time.length === 5 ? `${note.time}:00` : note.time}Z`,
      icon: note.moodEmoji || '🍋',
      tags: Array.from(
        new Set([
          ...(note.tags || []),
          'lemon-universe',
          `board:${board.slug}`,
          `mode:${board.boardMode.toLowerCase()}`,
          `privacy:${privacy}`,
          `actor:${note.actorId}`,
          ...(note.authorProfileId ? [`user:${note.authorProfileId}`] : []),
        ]),
      ),
      origin,
      images: mediaList.length > 0 ? mediaList : undefined,
      mediaAssetIds: existingAssetIds.length > 0 ? existingAssetIds : undefined,
      metadata: {
        lemonUniverseKind: 'TimelineNote',
        boardId: board.id,
        boardTitle: board.title,
        boardMode: board.boardMode,
        boardPrivacy: board.privacy,
        partyNoteId: note.id,
        dateKey: note.dateKey,
        time: note.time,
        actorId: note.actorId,
        actorName: note.actorName,
        actorAvatar: note.actorAvatar,
        subActorId: note.subActorId ?? null,
        authorProfileId: note.authorProfileId ?? null,
        authorProfileName: note.authorProfileName ?? null,
        seasonsAccountId: ctx.seasonsUserId ?? null,
        crossRefs: note.crossRefs || [],
        activeFlowSessionIds: note.activeFlowSessionIds || [],
      },
    };

    try {
      await this.ensureBoardTopology(board);
      const res =
        existingAssetIds.length > 0 || mediaList.length > 0
          ? await ctx.mediaAxon.ingestNoteWithMedia({
              note: ingestInput,
              existingAssetIds,
            })
          : await ctx.bridge.ingestNote(ingestInput);

      if (res.noteId) {
        await this.db
          .query(
            `UPDATE timeline_notes
             SET seasons_note_id = $1,
                 seasons_external_id = $2,
                 seasons_account_id = $3,
                 seasons_synced_at = NOW()
             WHERE id = $4`,
            [res.noteId, externalId, ctx.seasonsUserId ?? null, note.id],
          )
          .catch(() => undefined);
      }

      return {
        synced: true,
        noteId: res.noteId,
        externalId,
        seasonsAccountId: ctx.seasonsUserId,
      };
    } catch (err) {
      return {
        synced: false,
        externalId,
        seasonsAccountId: ctx.seasonsUserId,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async deleteSeasonsNote(seasonsNoteId?: string | null, authorProfileId?: string | null): Promise<void> {
    if (!seasonsNoteId) return;
    try {
      const ctx = await this.resolveAccountContext(authorProfileId);
      await ctx.client.deleteNote(seasonsNoteId);
    } catch (err) {
      this.logger.debug(
        `Seasons note delete skipped (${seasonsNoteId}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async shareSeasonsNoteToGroup(input: {
    seasonsNoteId: string;
    ownerProfileId?: string | null;
    granteeProfileIds: string[];
    boardId: string;
  }): Promise<{ sharedCount: number }> {
    const ctx = await this.resolveAccountContext(input.ownerProfileId);
    const granteeUserIds = (
      await Promise.all(input.granteeProfileIds.map((pid) => this.resolveAccountId(pid)))
    ).filter((id): id is string => Boolean(id && id !== ctx.seasonsUserId));

    if (granteeUserIds.length === 0) return { sharedCount: 0 };

    try {
      const rows = await ctx.client.shareNote(input.seasonsNoteId, {
        granteeUserIds,
        scopeType: 'TIMELINE_GROUP',
        scopeRef: input.boardId,
        canReadMedia: true,
      });
      return { sharedCount: Array.isArray(rows) ? rows.length : granteeUserIds.length };
    } catch (err) {
      this.logger.debug(
        `Seasons NoteShare sync skipped (${input.seasonsNoteId}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return { sharedCount: 0 };
    }
  }

  async revokeSeasonsNoteShare(input: {
    seasonsNoteId: string;
    ownerProfileId?: string | null;
    granteeProfileId?: string;
    boardId?: string;
  }): Promise<void> {
    try {
      const ctx = await this.resolveAccountContext(input.ownerProfileId);
      const granteeUserId = input.granteeProfileId
        ? await this.resolveAccountId(input.granteeProfileId)
        : undefined;
      await ctx.client.revokeNoteShare(input.seasonsNoteId, {
        granteeUserId,
        scopeRef: input.boardId,
      });
    } catch {
      // Non-blocking
    }
  }

  async shareSeasonsFeedToMember(input: {
    feedSlug: string;
    ownerProfileId?: string | null;
    granteeProfileId: string;
    permission?: 'READ' | 'WRITE';
  }): Promise<void> {
    try {
      const ctx = await this.resolveAccountContext(input.ownerProfileId);
      const granteeUserId = await this.resolveAccountId(input.granteeProfileId);
      if (!granteeUserId || granteeUserId === ctx.seasonsUserId) return;
      await ctx.client.shareFeed(input.feedSlug, {
        granteeUserId,
        permission: input.permission || 'READ',
      });
    } catch {
      // Non-blocking
    }
  }

  async revokeSeasonsFeedShare(input: {
    feedSlug: string;
    ownerProfileId?: string | null;
    granteeProfileId: string;
  }): Promise<void> {
    try {
      const ctx = await this.resolveAccountContext(input.ownerProfileId);
      const granteeUserId = await this.resolveAccountId(input.granteeProfileId);
      if (!granteeUserId) return;
      await ctx.client.revokeFeedShare(input.feedSlug, granteeUserId);
    } catch {
      // Non-blocking
    }
  }

  async fetchSeasonsFeedNotes(opts: {
    feedSlug?: string;
    profileId?: string;
    limit?: number;
  }) {
    try {
      const ctx = await this.resolveAccountContext(opts.profileId);
      const page = opts.feedSlug
        ? await ctx.client.getFeedNotesPage(opts.feedSlug, { limit: opts.limit ?? 30 })
        : await ctx.client.getNotesPage({ streamSource: 'lemon-universe', limit: opts.limit ?? 30 });
      return {
        connected: true,
        seasonsAccountId: ctx.seasonsUserId,
        ...page,
      };
    } catch (err) {
      return {
        connected: false,
        total: 0,
        limit: opts.limit ?? 30,
        offset: 0,
        hasMore: false,
        items: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async ingestRawNotePayload(payload: IngestSeasonNoteInput & { metadata?: Record<string, any> }) {
    try {
      const streamSlug = this.normalizeStreamSlug(payload.streamSlug);
      const feedSlug = payload.feedSlug || 'universe-personal-feed';
      const privacy: 'private' = 'private';
      const profileId = payload.metadata?.authorProfileId as string | undefined;
      const ctx = await this.resolveAccountContext(profileId);

      await ctx.bridge
        .ensureTopology({
          streamSlug,
          streamTitle: '🌌 Lemon Universe',
          feeds: [
            {
              slug: feedSlug,
              title: payload.metadata?.boardTitle || feedSlug,
              icon: '🍋',
              privacy,
            },
          ],
        })
        .catch(() => undefined);

      const resolvedOwnerUserId = payload.ownerUserId?.trim() || ctx.seasonsUserId;
      const res = await ctx.mediaAxon.ingestNoteWithMedia({
        note: {
          ...payload,
          ...(resolvedOwnerUserId ? { ownerUserId: resolvedOwnerUserId } : {}),
        },
        existingAssetIds: payload.mediaAssetIds,
      });

      if (payload.metadata?.partyNoteId && res.noteId) {
        await this.db
          .query(
            `UPDATE timeline_notes
             SET seasons_note_id = $1,
                 seasons_external_id = $2,
                 seasons_account_id = $3,
                 seasons_synced_at = NOW()
             WHERE id = $4`,
            [res.noteId, payload.externalId || null, resolvedOwnerUserId ?? null, payload.metadata.partyNoteId],
          )
          .catch(() => undefined);
      }

      return { synced: true, ...res };
    } catch (err) {
      return {
        synced: false,
        queuedInPersonalFeed: true,
        error: err instanceof Error ? err.message : String(err),
        noteId: payload.externalId || `seasons-local-${Date.now()}`,
        feedSlug: payload.feedSlug || 'universe-personal-feed',
        streamSlug: payload.streamSlug || 'lemon-universe',
      };
    }
  }

  /** Queries Media Hub assets stored under a character's folder or tagged with `character:<actorId>`. */
  async queryActorMediaHubAssets(
    actorId: string,
    opts?: { tag?: string; limit?: number },
  ): Promise<MediaAsset[]> {
    const cleanActorId = actorId.trim();
    if (!cleanActorId) return [];
    const folderPath = `universe/characters/${cleanActorId}`;
    const limit = opts?.limit ?? 50;

    try {
      await this.ensureMediaHubAuth();
      const normalize = (items: MediaAsset[] | undefined): MediaAsset[] =>
        Array.isArray(items)
          ? items.map((item) => ({
              ...item,
              url: this.normalizeMediaUrl(item.url),
              thumbnailUrl: item.thumbnailUrl ? this.normalizeMediaUrl(item.thumbnailUrl) : item.thumbnailUrl,
            }))
          : [];

      const byFolder = await this.mediaAxon.apiClient.listAssets({
        folderPath,
        ...(opts?.tag ? { tag: opts.tag } : {}),
        limit,
      });
      if (Array.isArray(byFolder?.items) && byFolder.items.length > 0) {
        return normalize(byFolder.items);
      }

      const byTag = await this.mediaAxon.apiClient.listAssets({
        tag: opts?.tag || `character:${cleanActorId}`,
        limit,
      });
      return normalize(byTag?.items);
    } catch {
      return [];
    }
  }

  /** Resolves Media Hub asset IDs into NoteMediaAttachmentInput entries, tracking usage when viewed. */
  async resolveMediaHubAttachments(
    mediaAssetIds: string[],
    opts?: { trackUsage?: boolean },
  ): Promise<NoteMediaAttachmentInput[]> {
    const uniqueIds = Array.from(new Set(mediaAssetIds.map((id) => id.trim()).filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    await this.ensureMediaHubAuth();
    const attachments: NoteMediaAttachmentInput[] = [];
    for (let i = 0; i < uniqueIds.length; i++) {
      const assetId = uniqueIds[i];
      try {
        const view = await this.mediaAxon.viewMedia({
          assetId,
          trackUsage: opts?.trackUsage ?? true,
        });
        attachments.push(
          this.normalizeAttachmentUrls(
            this.defaultSeasonsMediaAxon.toNoteAttachment(view.asset, {
              isMain: i === 0,
              resolvedView: view,
            }),
          ),
        );
      } catch {
        // Fallback: keep minimal reference when Media Hub is unreachable
      }
    }
    return attachments;
  }

  /** Migrates existing inline base64 data URLs in PostgreSQL (`arena_actors`, `character_showcase_assets`, `timeline_notes`) to Media Hub. */
  async migrateBase64MediaToHub(): Promise<MediaMigrationReport> {
    const report: MediaMigrationReport = {
      migratedActors: 0,
      migratedAssets: 0,
      migratedNotes: 0,
      failed: 0,
      details: [],
    };

    try {
      const { rows: actorRows } = await this.db.query<{ id: string; name: string; avatarImageUrl: string }>(
        `SELECT id, name, avatar_image_url AS "avatarImageUrl" FROM arena_actors WHERE avatar_image_url LIKE 'data:%'`,
      );
      for (const row of actorRows) {
        try {
          const mimeMatch = row.avatarImageUrl.match(/^data:([^;]+);base64,/i);
          const mimeType = mimeMatch?.[1] || 'image/webp';
          const ext = this.extensionForMime(mimeType, 'avatar.webp').replace(/^\./, '');
          const uploadRes = await this.uploadMediaAttachment({
            filename: `${row.id}-avatar.${ext}`,
            mimeType,
            dataBase64: row.avatarImageUrl,
            caption: `${row.name} · Real Avatar`,
            boardPrivacy: 'PUBLIC',
            folderPath: `universe/characters/${row.id}/avatar`,
            tags: [`character:${row.id}`, 'real-avatar', 'migrated-from-base64'],
          });
          await this.db.query(`UPDATE arena_actors SET avatar_image_url = $2 WHERE id = $1`, [
            row.id,
            uploadRes.attachment.url,
          ]);
          report.migratedActors += 1;
          report.details.push(`actor:${row.id} -> ${uploadRes.attachment.url}`);
        } catch (err) {
          report.failed += 1;
          report.details.push(`actor:${row.id} FAILED: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    } catch (err) {
      report.details.push(`actors scan skipped: ${err instanceof Error ? err.message : String(err)}`);
    }

    try {
      const { rows: assetRows } = await this.db.query<{
        id: string;
        actorId: string;
        slot: string;
        title: string;
        filename: string | null;
        mimeType: string | null;
        url: string;
        thumbnailUrl: string | null;
        visibility: string;
        tags: string[] | null;
      }>(
        `SELECT id, actor_id AS "actorId", slot, title, filename, mime_type AS "mimeType",
                url, thumbnail_url AS "thumbnailUrl", visibility, tags
         FROM character_showcase_assets
         WHERE url LIKE 'data:%' OR thumbnail_url LIKE 'data:%'`,
      );
      for (const row of assetRows) {
        try {
          const sourceData = this.isDataUrl(row.url) ? row.url : row.thumbnailUrl || '';
          if (!this.isDataUrl(sourceData)) continue;
          const mimeMatch = sourceData.match(/^data:([^;]+);base64,/i);
          const mimeType = mimeMatch?.[1] || row.mimeType || 'image/jpeg';
          const ext = this.extensionForMime(mimeType, row.filename || 'asset.jpg').replace(/^\./, '');
          const uploadRes = await this.uploadMediaAttachment({
            filename: row.filename || `${row.id}.${ext}`,
            mimeType,
            dataBase64: sourceData,
            caption: row.title,
            boardPrivacy: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
            folderPath: `universe/characters/${row.actorId}/showcase`,
            tags: [...(row.tags || []), 'migrated-from-base64'],
          });
          await this.db.query(
            `UPDATE character_showcase_assets
             SET url = $2, thumbnail_url = $3, media_asset_id = COALESCE($4, media_asset_id), mime_type = $5
             WHERE id = $1`,
            [
              row.id,
              uploadRes.attachment.url,
              uploadRes.attachment.thumbnailUrl || uploadRes.attachment.url,
              uploadRes.attachment.mediaAssetId || null,
              uploadRes.attachment.mimeType || mimeType,
            ],
          );
          report.migratedAssets += 1;
          report.details.push(`asset:${row.id} -> ${uploadRes.attachment.url}`);
        } catch (err) {
          report.failed += 1;
          report.details.push(`asset:${row.id} FAILED: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    } catch (err) {
      report.details.push(`assets scan skipped: ${err instanceof Error ? err.message : String(err)}`);
    }

    try {
      const { rows: noteRows } = await this.db.query<{
        id: string;
        boardId: string;
        visibility: string;
        mediaAttachments: any[];
      }>(
        `SELECT id, board_id AS "boardId", visibility, media_attachments AS "mediaAttachments"
         FROM timeline_notes
         WHERE media_attachments::text LIKE '%data:%'`,
      );
      for (const row of noteRows) {
        try {
          const attachments = Array.isArray(row.mediaAttachments) ? row.mediaAttachments : [];
          let changed = false;
          const nextAttachments: any[] = [];
          for (let i = 0; i < attachments.length; i++) {
            const att = attachments[i];
            const dataUrl = this.isDataUrl(att?.url) ? att.url : this.isDataUrl(att?.thumbnailUrl) ? att.thumbnailUrl : null;
            if (!dataUrl) {
              nextAttachments.push(att);
              continue;
            }
            const mimeMatch = dataUrl.match(/^data:([^;]+);base64,/i);
            const mimeType = mimeMatch?.[1] || att?.mimeType || 'image/png';
            const ext = this.extensionForMime(mimeType, att?.filename || 'attachment.png').replace(/^\./, '');
            const uploadRes = await this.uploadMediaAttachment({
              filename: att?.filename || `${row.id}-${i}.${ext}`,
              mimeType,
              dataBase64: dataUrl,
              caption: att?.caption || att?.filename,
              boardPrivacy: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
              folderPath: 'universe/timelines',
              tags: [`board:${row.boardId}`, 'migrated-from-base64'],
            });
            nextAttachments.push({
              ...att,
              ...uploadRes.attachment,
              isMain: att?.isMain ?? i === 0,
            });
            changed = true;
          }
          if (changed) {
            await this.db.query(`UPDATE timeline_notes SET media_attachments = $2::jsonb WHERE id = $1`, [
              row.id,
              JSON.stringify(nextAttachments),
            ]);
            report.migratedNotes += 1;
            report.details.push(`note:${row.id} migrated`);
          }
        } catch (err) {
          report.failed += 1;
          report.details.push(`note:${row.id} FAILED: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    } catch (err) {
      report.details.push(`notes scan skipped: ${err instanceof Error ? err.message : String(err)}`);
    }

    return report;
  }

  /** Syncs a character worldview/vector note to the character's dedicated Lemon Seasons feed. */
  async syncCharacterViewNote(input: {
    note: TimelineNoteSyncPayload;
    actor: { id: string; name: string; title?: string; tower?: string | null };
    vectorTags?: string[];
    todoList?: NoteTodoItem[];
  }): Promise<{ synced: boolean; noteId?: string; feedSlug: string; externalId: string; error?: string }> {
    const feedSlug = `character-${input.actor.id}`;
    const streamSlug = this.normalizeStreamSlug('lemon-universe');
    const externalId = `character-view:${input.actor.id}:${input.note.id}`;
    const ctx = await this.resolveAccountContext(input.note.authorProfileId);
    const summaryText = input.note.text.replace(/\s+/g, ' ').trim();
    const title =
      input.note.title?.trim() || `${input.actor.name}: ${Array.from(summaryText).slice(0, 64).join('')}`;
    const mediaList = Array.isArray(input.note.mediaAttachments) ? input.note.mediaAttachments : [];
    const existingAssetIds = mediaList
      .map((m) => m.mediaAssetId)
      .filter((id): id is string => Boolean(id));

    const tags = Array.from(
      new Set([
        ...(input.note.tags || []),
        ...(input.vectorTags || []),
        'lemon-universe',
        'character-views',
        `actor:${input.actor.id}`,
        `character:${input.actor.id}`,
        ...(input.actor.tower ? [`tower:${input.actor.tower.toLowerCase()}`] : []),
      ]),
    );

    try {
      await ctx.bridge
        .ensureTopology({
          streamSlug,
          streamTitle: '🌌 Lemon Universe',
          feeds: [
            {
              slug: feedSlug,
              title: `${input.actor.name} · Взгляды`,
              description: input.actor.title || undefined,
              icon: input.note.moodEmoji || '✨',
              privacy: 'private',
              hashtags: [`actor:${input.actor.id}`, 'character-views'],
            },
          ],
        })
        .catch(() => undefined);

      const ingestInput: IngestSeasonNoteInput = {
        externalId,
        title,
        content: input.note.text,
        summary: Array.from(summaryText).slice(0, 180).join(''),
        type: input.note.type === 'action' ? 'DONE' : input.note.type === 'proposal' ? 'EVENT' : 'SINGLE',
        privacy: 'private',
        ...(ctx.seasonsUserId ? { ownerUserId: ctx.seasonsUserId } : {}),
        status: 'PUBLISHED',
        feedSlug,
        streamSlug,
        author: input.actor.id,
        startDate: `${input.note.dateKey}T${input.note.time.length === 5 ? `${input.note.time}:00` : input.note.time}Z`,
        icon: input.note.moodEmoji || '✨',
        tags,
        origin: 'CHARACTER_VIEW',
        ...(Array.isArray(input.todoList) && input.todoList.length > 0 ? { todoList: input.todoList } : {}),
        ...(mediaList.length > 0 ? { images: mediaList } : {}),
        ...(existingAssetIds.length > 0 ? { mediaAssetIds: existingAssetIds } : {}),
        metadata: {
          lemonUniverseKind: 'CharacterViewNote',
          actorId: input.actor.id,
          actorName: input.actor.name,
          tower: input.actor.tower ?? null,
          partyNoteId: input.note.id,
          vectorTags: input.vectorTags || [],
        },
      };

      const res =
        existingAssetIds.length > 0 || mediaList.length > 0
          ? await ctx.mediaAxon.ingestNoteWithMedia({ note: ingestInput, existingAssetIds })
          : await ctx.bridge.ingestNote(ingestInput);

      if (res.noteId) {
        await this.db
          .query(
            `UPDATE timeline_notes
             SET seasons_note_id = $1,
                 seasons_external_id = $2,
                 seasons_account_id = $3,
                 seasons_synced_at = NOW()
             WHERE id = $4`,
            [res.noteId, externalId, ctx.seasonsUserId ?? null, input.note.id],
          )
          .catch(() => undefined);
      }

      return { synced: true, noteId: res.noteId, feedSlug, externalId };
    } catch (err) {
      return {
        synced: false,
        feedSlug,
        externalId,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  /** Fetches character view notes synced into `character-<actorId>` in Lemon Seasons. */
  async fetchCharacterSeasonsViews(
    actorId: string,
    opts?: { profileId?: string; limit?: number },
  ) {
    return this.fetchSeasonsFeedNotes({
      feedSlug: `character-${actorId.trim()}`,
      profileId: opts?.profileId,
      limit: opts?.limit ?? 20,
    });
  }
}
