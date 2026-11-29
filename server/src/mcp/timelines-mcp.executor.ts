import {
  assertOptionalDateKey,
  assertOptionalTimeHm,
  getMoscowNowFormatted,
} from './timelines-mcp.contract';

export interface TimelinesMcpBackend {
  listBoards(opts: { profileId?: string; includeArchived?: boolean }): Promise<any>;
  getBoard(board: string, profileId?: string): Promise<any>;
  createBoard(dto: Record<string, any>, profileId?: string): Promise<any>;
  updateBoard(board: string, dto: Record<string, any>, profileId?: string): Promise<any>;
  getBoardMembers(board: string, profileId?: string): Promise<any>;
  upsertBoardMember(board: string, dto: Record<string, any>, profileId?: string): Promise<any>;
  removeBoardMember(board: string, targetProfileId: string, profileId?: string): Promise<any>;
  getNotes(opts: Record<string, any>): Promise<any>;
  getNoteById(noteId: string, profileId?: string): Promise<any>;
  createNote(dto: Record<string, any>, profileId?: string): Promise<any>;
  updateNote(noteId: string, dto: Record<string, any>, profileId?: string): Promise<any>;
  pinNote(noteId: string, isPinned: boolean, profileId?: string): Promise<any>;
  deleteNote(noteId: string, profileId?: string): Promise<any>;
  createCrossLink(dto: Record<string, any>, profileId?: string): Promise<any>;
  postAgentSummary(dto: Record<string, any>): Promise<any>;
  listActors(query: Record<string, any>): Promise<any>;
  getActor?(actor: string): Promise<any>;
  matchActorsForTask?(dto: Record<string, any>): Promise<any>;
  upsertActorSkill?(actor: string, dto: Record<string, any>): Promise<any>;
  deleteActorSkill?(actor: string, skillId: string): Promise<any>;
  getCharacterShowcase?(actor: string, query?: Record<string, any>): Promise<any>;
  setCharacterAvatar?(actor: string, dto: Record<string, any>): Promise<any>;
  deleteCharacterAvatar?(actor: string): Promise<any>;
  addShowcaseAsset?(actor: string, dto: Record<string, any>): Promise<any>;
  addShowcaseAssetsBatch?(actor: string, dto: Record<string, any>): Promise<any>;
  updateShowcaseAsset?(actor: string, assetId: string, dto: Record<string, any>): Promise<any>;
  deleteShowcaseAsset?(actor: string, assetId: string): Promise<any>;
  postCharacterView?(actor: string, dto: Record<string, any>, profileId?: string): Promise<any>;
  getActorStats(opts: { boardId?: string; profileId?: string }): Promise<any>;
  listProfiles(): Promise<any>;
  upsertProfile(dto: Record<string, any>): Promise<any>;
}

export interface McpExecutionOptions {
  lockProfileId?: boolean;
}

const DEFAULT_MCP_AGENT_PROFILE_ID = 'a7e49c10-9100-4b22-a811-9000a6e17001';

function requireNonEmptyString(value: unknown, fieldName: string): string {
  const str = typeof value === 'string' ? value.trim() : '';
  if (!str) {
    throw new Error(`Missing required argument '${fieldName}'.`);
  }
  return str;
}

/** Validates, normalizes (Moscow timezone + no weather), and dispatches an MCP tool call. */
export async function executeTimelinesMcpTool(
  backend: TimelinesMcpBackend,
  name: string,
  rawArgs: Record<string, any> = {},
  defaultProfileId?: string,
  options?: McpExecutionOptions,
): Promise<unknown> {
  const args = rawArgs ?? {};
  const explicitArgProfileId =
    typeof args.profileId === 'string' && args.profileId.trim() ? args.profileId.trim() : undefined;

  let resolvedProfileId: string | undefined;
  if (options?.lockProfileId) {
    const lockedId = defaultProfileId?.trim() || DEFAULT_MCP_AGENT_PROFILE_ID;
    if (explicitArgProfileId && explicitArgProfileId !== lockedId) {
      throw new Error('MCP caller identity is locked; overriding profileId is not allowed.');
    }
    resolvedProfileId = lockedId;
  } else {
    resolvedProfileId = explicitArgProfileId || defaultProfileId?.trim() || undefined;
  }

  switch (name) {
    case 'list_boards':
      return backend.listBoards({
        profileId: resolvedProfileId,
        includeArchived: Boolean(args.includeArchived),
      });

    case 'get_board':
      return backend.getBoard(requireNonEmptyString(args.board, 'board'), resolvedProfileId);

    case 'create_board':
      return backend.createBoard(
        {
          title: requireNonEmptyString(args.title, 'title'),
          slug: args.slug,
          description: args.description,
          hashtags: Array.isArray(args.hashtags) ? args.hashtags : undefined,
          icon: args.icon,
          colorTheme: args.colorTheme,
          boardMode: args.boardMode,
          privacy: args.privacy,
          defaultActorId: args.defaultActorId,
          memberProfileIds: Array.isArray(args.memberProfileIds) ? args.memberProfileIds : undefined,
        },
        resolvedProfileId,
      );

    case 'update_board': {
      const board = requireNonEmptyString(args.board, 'board');
      const { board: _b, profileId: _p, ...rest } = args;
      return backend.updateBoard(board, rest, resolvedProfileId);
    }

    case 'manage_board_members': {
      const action = requireNonEmptyString(args.action, 'action');
      const board = requireNonEmptyString(args.board, 'board');
      if (action === 'list') {
        return backend.getBoardMembers(board, resolvedProfileId);
      }
      if (action === 'upsert') {
        const targetProfileId = requireNonEmptyString(args.targetProfileId, 'targetProfileId');
        return backend.upsertBoardMember(
          board,
          {
            profileId: targetProfileId,
            role: args.role || 'MEMBER',
            canPost: args.canPost ?? true,
            canCrossLink: args.canCrossLink ?? true,
          },
          resolvedProfileId,
        );
      }
      if (action === 'remove') {
        const targetProfileId = requireNonEmptyString(args.targetProfileId, 'targetProfileId');
        return backend.removeBoardMember(board, targetProfileId, resolvedProfileId);
      }
      throw new Error(`Unsupported manage_board_members action '${action}'. Expected list | upsert | remove.`);
    }

    case 'get_timeline_notes': {
      const board = requireNonEmptyString(args.board, 'board');
      return backend.getNotes({
        boardId: board,
        profileId: resolvedProfileId,
        dateKey: assertOptionalDateKey(args.dateKey, 'dateKey'),
        fromDate: assertOptionalDateKey(args.fromDate, 'fromDate'),
        toDate: assertOptionalDateKey(args.toDate, 'toDate'),
        actorId: args.actorId,
        tag: args.tag,
        search: args.search,
        limit: args.limit ?? 30,
        offset: args.offset ?? 0,
        order: args.order === 'chronological' ? 'chronological' : 'latest',
        compact: args.compact !== false,
      });
    }

    case 'get_latest_timeline_notes': {
      const board = requireNonEmptyString(args.board, 'board');
      return backend.getNotes({
        boardId: board,
        profileId: resolvedProfileId,
        actorId: args.actorId,
        tag: args.tag,
        limit: args.limit ?? 10,
        offset: 0,
        order: 'latest',
        compact: args.compact !== false,
      });
    }

    case 'get_note':
      return backend.getNoteById(requireNonEmptyString(args.noteId, 'noteId'), resolvedProfileId);

    case 'post_note': {
      const boardId = requireNonEmptyString(args.boardId, 'boardId');
      const text = requireNonEmptyString(args.text, 'text');
      const nowMsk = getMoscowNowFormatted();
      const dateKey = assertOptionalDateKey(args.dateKey, 'dateKey') ?? nowMsk.dateKey;
      const time = assertOptionalTimeHm(args.time, 'time') ?? nowMsk.time;
      const normalizedBoard = boardId.toLowerCase();
      const isAgentContext =
        args.actorId === 'actor-antigravity-agent' ||
        normalizedBoard === 'board-coding-sessions' ||
        normalizedBoard === 'coding-sessions';
      const effectiveProfileId =
        resolvedProfileId || (isAgentContext ? DEFAULT_MCP_AGENT_PROFILE_ID : undefined);

      return backend.createNote(
        {
          boardId,
          title: args.title,
          text,
          type: args.type || 'action',
          actorId: args.actorId,
          actorName: args.actorName,
          subActorId: args.subActorId,
          dateKey,
          time,
          moodEmoji: args.moodEmoji,
          tags: Array.isArray(args.tags) ? args.tags : undefined,
          mediaAssetIds: Array.isArray(args.mediaAssetIds) ? args.mediaAssetIds : undefined,
          replyToNoteId: args.replyToNoteId,
          sharedWithGroup: Boolean(args.sharedWithGroup),
          crossRefs: Array.isArray(args.crossRefs) ? args.crossRefs : undefined,
        },
        effectiveProfileId,
      );
    }

    case 'patch_note': {
      const noteId = requireNonEmptyString(args.noteId, 'noteId');
      return backend.updateNote(
        noteId,
        {
          ...(args.title !== undefined ? { title: args.title } : {}),
          ...(args.text !== undefined ? { text: args.text } : {}),
          ...(args.type !== undefined ? { type: args.type } : {}),
          ...(args.moodEmoji !== undefined ? { moodEmoji: args.moodEmoji } : {}),
          ...(args.tags !== undefined ? { tags: args.tags } : {}),
        },
        resolvedProfileId,
      );
    }

    case 'pin_note':
      return backend.pinNote(
        requireNonEmptyString(args.noteId, 'noteId'),
        args.isPinned !== false,
        resolvedProfileId,
      );

    case 'delete_note':
      return backend.deleteNote(requireNonEmptyString(args.noteId, 'noteId'), resolvedProfileId);

    case 'create_cross_link':
      return backend.createCrossLink(
        {
          sourceBoardId: args.sourceBoardId,
          sourceNoteId: requireNonEmptyString(args.sourceNoteId, 'sourceNoteId'),
          targetBoardId: requireNonEmptyString(args.targetBoardId, 'targetBoardId'),
          targetNoteId: requireNonEmptyString(args.targetNoteId, 'targetNoteId'),
          relationType: args.relationType,
          relationLabel: args.relationLabel,
        },
        resolvedProfileId,
      );

    case 'post_agent_summary': {
      const text = requireNonEmptyString(args.text, 'text');
      const nowMsk = getMoscowNowFormatted();
      const explicitAgentProfileId =
        typeof args.agentProfileId === 'string' && args.agentProfileId.trim()
          ? args.agentProfileId.trim()
          : undefined;
      if (options?.lockProfileId && explicitAgentProfileId && explicitAgentProfileId !== resolvedProfileId) {
        throw new Error('MCP caller identity is locked; overriding agentProfileId is not allowed.');
      }
      return backend.postAgentSummary({
        agentProfileId: options?.lockProfileId ? resolvedProfileId : explicitAgentProfileId || defaultProfileId,
        sourceBoardId: args.sourceBoardId || 'board-coding-sessions',
        targetBoardId: args.targetBoardId,
        targetNoteId: args.targetNoteId,
        actorId: args.actorId || 'actor-antigravity-agent',
        actorName: args.actorName,
        title: args.title,
        text,
        dateKey: assertOptionalDateKey(args.dateKey, 'dateKey') ?? nowMsk.dateKey,
        time: assertOptionalTimeHm(args.time, 'time') ?? nowMsk.time,
        tags: Array.isArray(args.tags) ? args.tags : undefined,
        mediaAssetIds: Array.isArray(args.mediaAssetIds) ? args.mediaAssetIds : undefined,
        relationLabel: args.relationLabel,
        createAnchorOnTarget: args.createAnchorOnTarget !== false,
      });
    }

    case 'list_actors':
      return backend.listActors({
        category: args.category,
        tower: args.tower,
        skill: args.skill,
        search: args.search,
        isLead: args.isLead !== undefined ? String(args.isLead) : undefined,
      });

    case 'match_actors_for_task': {
      if (!backend.matchActorsForTask) {
        throw new Error('match_actors_for_task backend is not configured.');
      }
      return backend.matchActorsForTask({
        task: args.task,
        requiredSkills: Array.isArray(args.requiredSkills) ? args.requiredSkills : undefined,
        requiredConditions: Array.isArray(args.requiredConditions) ? args.requiredConditions : undefined,
        tower: args.tower,
        limit: args.limit,
      });
    }

    case 'upsert_actor_skill': {
      if (!backend.upsertActorSkill) {
        throw new Error('upsert_actor_skill backend is not configured.');
      }
      return backend.upsertActorSkill(requireNonEmptyString(args.actor, 'actor'), {
        id: args.id,
        name: requireNonEmptyString(args.name, 'name'),
        category: args.category,
        level: args.level,
        description: args.description,
        tags: Array.isArray(args.tags) ? args.tags : undefined,
        isPrimary: args.isPrimary,
        source: args.source || 'AGENT',
      });
    }

    case 'get_character_showcase': {
      if (!backend.getCharacterShowcase) {
        throw new Error('get_character_showcase backend is not configured.');
      }
      return backend.getCharacterShowcase(requireNonEmptyString(args.actor, 'actor'), {
        slot: args.slot,
        intent: args.intent,
        vectorTag: args.vectorTag,
        includeSeasons: args.includeSeasons ? 'true' : undefined,
        profileId: resolvedProfileId,
      });
    }

    case 'get_actor': {
      if (!backend.getActor) {
        throw new Error('get_actor backend is not configured.');
      }
      return backend.getActor(requireNonEmptyString(args.actor, 'actor'));
    }

    case 'delete_actor_skill': {
      if (!backend.deleteActorSkill) {
        throw new Error('delete_actor_skill backend is not configured.');
      }
      return backend.deleteActorSkill(
        requireNonEmptyString(args.actor, 'actor'),
        requireNonEmptyString(args.skillId, 'skillId'),
      );
    }

    case 'set_character_avatar': {
      if (!backend.setCharacterAvatar) {
        throw new Error('set_character_avatar backend is not configured.');
      }
      const actor = requireNonEmptyString(args.actor, 'actor');
      const { actor: _a, ...dto } = args;
      return backend.setCharacterAvatar(actor, dto);
    }

    case 'delete_character_avatar': {
      if (!backend.deleteCharacterAvatar) {
        throw new Error('delete_character_avatar backend is not configured.');
      }
      return backend.deleteCharacterAvatar(requireNonEmptyString(args.actor, 'actor'));
    }

    case 'add_showcase_asset': {
      if (!backend.addShowcaseAsset) {
        throw new Error('add_showcase_asset backend is not configured.');
      }
      const actor = requireNonEmptyString(args.actor, 'actor');
      const { actor: _a, ...dto } = args;
      return backend.addShowcaseAsset(actor, dto);
    }

    case 'add_showcase_assets_batch': {
      if (!backend.addShowcaseAssetsBatch) {
        throw new Error('add_showcase_assets_batch backend is not configured.');
      }
      const actor = requireNonEmptyString(args.actor, 'actor');
      if (!Array.isArray(args.items) || args.items.length === 0) {
        throw new Error("Missing or empty required array 'items'.");
      }
      const { actor: _a, ...dto } = args;
      return backend.addShowcaseAssetsBatch(actor, dto);
    }

    case 'update_showcase_asset': {
      if (!backend.updateShowcaseAsset) {
        throw new Error('update_showcase_asset backend is not configured.');
      }
      const actor = requireNonEmptyString(args.actor, 'actor');
      const assetId = requireNonEmptyString(args.assetId, 'assetId');
      const { actor: _a, assetId: _id, ...dto } = args;
      return backend.updateShowcaseAsset(actor, assetId, dto);
    }

    case 'delete_showcase_asset': {
      if (!backend.deleteShowcaseAsset) {
        throw new Error('delete_showcase_asset backend is not configured.');
      }
      return backend.deleteShowcaseAsset(
        requireNonEmptyString(args.actor, 'actor'),
        requireNonEmptyString(args.assetId, 'assetId'),
      );
    }

    case 'post_character_view': {
      if (!backend.postCharacterView) {
        throw new Error('post_character_view backend is not configured.');
      }
      const actor = requireNonEmptyString(args.actor, 'actor');
      const text = requireNonEmptyString(args.text, 'text');
      const { actor: _a, profileId: _p, ...rest } = args;
      return backend.postCharacterView(actor, { ...rest, text }, resolvedProfileId);
    }

    case 'get_actor_stats':
      return backend.getActorStats({
        boardId: args.board,
        profileId: resolvedProfileId,
      });

    case 'list_profiles':
      return backend.listProfiles();

    case 'upsert_profile':
      return backend.upsertProfile({
        handle: requireNonEmptyString(args.handle, 'handle'),
        displayName: requireNonEmptyString(args.displayName, 'displayName'),
        avatarIcon: args.avatarIcon,
        playerType: args.playerType || 'HUMAN',
        defaultFeedSlug: args.defaultFeedSlug,
      });

    default:
      throw new Error(`Unknown MCP tool: ${name}`);
  }
}
