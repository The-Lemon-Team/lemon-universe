import type { OpenAPIObject } from '@nestjs/swagger';

export interface JsonSchemaProperty {
  type?: string;
  description?: string;
  enum?: string[];
  default?: unknown;
  items?: Record<string, unknown>;
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  example?: unknown;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  /** Optional Swagger DTO schema name to sync property metadata with OpenAPI. */
  swaggerDto?: string;
  /** Property names omitted from the Swagger DTO when building MCP schema (e.g. weather). */
  excludeFields?: string[];
  inputSchema: {
    type: 'object';
    properties: Record<string, JsonSchemaProperty>;
    required?: string[];
  };
}

export interface SwaggerMcpSyncReport {
  syncedTools: string[];
  missingSchemas: string[];
  syncedAt: string;
}

const DATE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}$';
const TIME_PATTERN = '^\\d{2}:\\d{2}$';

export const TIMELINES_MCP_INSTRUCTIONS =
  'Lemon Universe TimeLines & Character Showcase MCP Server. ' +
  'Authenticate remotely via `Authorization: Bearer <token>` or `x-api-key: <token>` header. ' +
  'Caller identity is locked by the server; private boards require explicit membership, and personal diaries with agent access disabled are strictly excluded from MCP. ' +
  'Use list_boards / get_board to inspect boards, get_timeline_notes / get_latest_timeline_notes to read notes of a specific timeline (accepts board ID or slug), ' +
  'post_note / post_agent_summary to publish structured reports (defaults to Europe/Moscow date/time and resolves actor metadata by actorId), ' +
  'create_cross_link to link notes across boards, and list_actors / get_actor / get_character_showcase / add_showcase_asset / add_showcase_assets_batch / update_showcase_asset / delete_showcase_asset / set_character_avatar / delete_character_avatar / post_character_view / upsert_actor_skill / delete_actor_skill to manage Character Showcases and avatars. ' +
  'Weather module is intentionally excluded at this stage.';

export const TIMELINES_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'list_boards',
    description: 'List visible TimeLine boards (returns board id, slug, title, privacy, boardMode, defaultActorId, notesCount, and members).',
    inputSchema: {
      type: 'object',
      properties: {
        profileId: { type: 'string', description: 'Optional caller profile UUID (locked to authenticated/agent MCP identity).' },
        includeArchived: { type: 'boolean', description: 'Include archived boards (default: false).', default: false },
      },
    },
  },
  {
    name: 'get_board',
    description: 'Get a single TimeLine board by board ID (e.g. "board-tower-fire") or slug (e.g. "tower-fire", "coding-sessions").',
    inputSchema: {
      type: 'object',
      properties: {
        board: { type: 'string', description: 'Board ID or slug.' },
        profileId: { type: 'string', description: 'Optional caller profile UUID.' },
      },
      required: ['board'],
    },
  },
  {
    name: 'create_board',
    description: 'Create a new TimeLine board and its Core Combinator flow.',
    swaggerDto: 'CreateBoardDto',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Human-readable title of the TimeLine board.' },
        slug: { type: 'string', description: 'Optional URL-safe slug.' },
        description: { type: 'string', description: 'Board description.' },
        hashtags: { type: 'array', items: { type: 'string' }, description: 'Board hashtags.' },
        icon: { type: 'string', description: 'Material symbol icon name.' },
        colorTheme: { type: 'string', description: 'Accent color theme.' },
        boardMode: { type: 'string', enum: ['TIMELINE', 'DIARY'], default: 'TIMELINE', description: 'Board display mode.' },
        privacy: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], default: 'PRIVATE', description: 'Privacy contour.' },
        defaultActorId: { type: 'string', description: 'Default character/actor ID for this board.' },
        memberProfileIds: { type: 'array', items: { type: 'string' }, description: 'Initial member profile UUIDs.' },
        profileId: { type: 'string', description: 'Caller/owner profile UUID.' },
      },
      required: ['title'],
    },
  },
  {
    name: 'update_board',
    description: 'Update settings, title, description, privacy, defaultActorId, or archive state of an existing TimeLine board.',
    swaggerDto: 'UpdateBoardDto',
    inputSchema: {
      type: 'object',
      properties: {
        board: { type: 'string', description: 'Board ID or slug.' },
        title: { type: 'string', description: 'Board title.' },
        description: { type: 'string', description: 'Board description.' },
        hashtags: { type: 'array', items: { type: 'string' }, description: 'Board hashtags.' },
        icon: { type: 'string', description: 'Material symbol icon name.' },
        colorTheme: { type: 'string', description: 'Accent color theme.' },
        boardMode: { type: 'string', enum: ['TIMELINE', 'DIARY'], description: 'Board mode.' },
        privacy: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], description: 'Board privacy.' },
        defaultActorId: { type: 'string', nullable: true, description: 'Default actor ID or null to clear.' },
        isArchived: { type: 'boolean', description: 'Archive flag.' },
        profileId: { type: 'string', description: 'Caller profile UUID (must be owner/editor).' },
      },
      required: ['board'],
    },
  },
  {
    name: 'manage_board_members',
    description: 'List, add/update, or remove members (humans or AI agents) of a TimeLine board.',
    swaggerDto: 'UpsertBoardMemberDto',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'upsert', 'remove'], description: 'Operation to perform on board members.' },
        board: { type: 'string', description: 'Board ID or slug.' },
        targetProfileId: { type: 'string', description: 'Target member profile UUID (required for upsert/remove).' },
        role: { type: 'string', enum: ['OWNER', 'EDITOR', 'MEMBER', 'AGENT', 'VIEWER'], default: 'MEMBER', description: 'Member role.' },
        canPost: { type: 'boolean', default: true, description: 'Whether member can post notes.' },
        canCrossLink: { type: 'boolean', default: true, description: 'Whether member can create cross-links.' },
        profileId: { type: 'string', description: 'Caller profile UUID.' },
      },
      required: ['action', 'board'],
    },
  },
  {
    name: 'get_timeline_notes',
    description:
      'Get notes of a specific TimeLine board (by ID or slug) with date, date-range, actor, tag, search, ordering, and pagination.',
    inputSchema: {
      type: 'object',
      properties: {
        board: { type: 'string', description: 'Target TimeLine board ID or slug (e.g. "coding-sessions", "board-tower-fire").' },
        dateKey: { type: 'string', pattern: DATE_PATTERN, description: 'Exact date filter YYYY-MM-DD.' },
        fromDate: { type: 'string', pattern: DATE_PATTERN, description: 'Start date inclusive YYYY-MM-DD.' },
        toDate: { type: 'string', pattern: DATE_PATTERN, description: 'End date inclusive YYYY-MM-DD.' },
        actorId: { type: 'string', description: 'Filter by actorId or subActorId (e.g. "actor-hades").' },
        tag: { type: 'string', description: 'Filter by hashtag (with or without #).' },
        search: { type: 'string', description: 'Case-insensitive text/title/tag search query.' },
        limit: { type: 'number', minimum: 1, maximum: 200, default: 30, description: 'Maximum number of notes to return (1..200, default 30).' },
        offset: { type: 'number', minimum: 0, default: 0, description: 'Pagination offset.' },
        order: { type: 'string', enum: ['latest', 'chronological'], default: 'latest', description: 'Sort order: "latest" (newest first) or "chronological".' },
        compact: { type: 'boolean', default: true, description: 'Return lightweight notes without mediaAttachments/heavy metadata (default: true). Pass false for full objects.' },
        profileId: { type: 'string', description: 'Optional caller profile UUID.' },
      },
      required: ['board'],
    },
  },
  {
    name: 'get_latest_timeline_notes',
    description: 'Quickly fetch the N most recent notes of a specific TimeLine board (by ID or slug), newest first.',
    inputSchema: {
      type: 'object',
      properties: {
        board: { type: 'string', description: 'Target TimeLine board ID or slug.' },
        limit: { type: 'number', minimum: 1, maximum: 100, default: 10, description: 'Number of latest notes (default 10).' },
        actorId: { type: 'string', description: 'Optional actorId filter.' },
        tag: { type: 'string', description: 'Optional hashtag filter.' },
        compact: { type: 'boolean', default: true, description: 'Return lightweight notes without mediaAttachments/heavy metadata (default: true).' },
        profileId: { type: 'string', description: 'Optional caller profile UUID.' },
      },
      required: ['board'],
    },
  },
  {
    name: 'get_note',
    description: 'Get a single TimeLine note by noteId together with its crossRefs and boardSlug.',
    inputSchema: {
      type: 'object',
      properties: {
        noteId: { type: 'string', description: 'Note ID (e.g. "note-...").' },
        profileId: { type: 'string', description: 'Optional caller profile UUID.' },
      },
      required: ['noteId'],
    },
  },
  {
    name: 'post_note',
    description:
      'Create a structured note on a specific TimeLine board. Resolves board slug->id, auto-resolves actorName/avatar by actorId, and defaults dateKey/time to Europe/Moscow (+03:00).',
    swaggerDto: 'CreateNoteDto',
    excludeFields: ['weather', 'worldMoment'],
    inputSchema: {
      type: 'object',
      properties: {
        boardId: { type: 'string', description: 'Target TimeLine board ID or slug (e.g. "coding-sessions", "tower-fire").' },
        title: { type: 'string', description: 'Short headline/title of the note.' },
        text: { type: 'string', description: 'Main markdown/text content of the note.' },
        type: { type: 'string', enum: ['thought', 'action', 'proposal'], default: 'action', description: 'Note type.' },
        actorId: { type: 'string', description: 'Character/Actor ID (e.g. "actor-hades", "actor-akin", "actor-antigravity-agent").' },
        actorName: { type: 'string', description: 'Optional display name (auto-resolved from actorId if omitted).' },
        subActorId: { type: 'string', description: 'Optional co-author sub-character ID.' },
        dateKey: { type: 'string', pattern: DATE_PATTERN, description: 'Date YYYY-MM-DD (defaults to today in Europe/Moscow).' },
        time: { type: 'string', pattern: TIME_PATTERN, description: 'Time HH:mm (defaults to current time in Europe/Moscow).' },
        moodEmoji: { type: 'string', default: '💭', description: 'Mood emoji.' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tags (merged with inline #hashtags from text).' },
        mediaAssetIds: { type: 'array', items: { type: 'string' }, description: 'Showcase or Media Hub asset IDs to attach to this note.' },
        replyToNoteId: { type: 'string', description: 'Optional parent note ID to reply to.' },
        sharedWithGroup: { type: 'boolean', default: false, description: 'Share synced Seasons note with board group.' },
        crossRefs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              targetBoardId: { type: 'string' },
              targetNoteId: { type: 'string' },
              relationLabel: { type: 'string' },
            },
            required: ['targetBoardId', 'targetNoteId'],
          },
          description: 'Optional cross-links to attach immediately.',
        },
        profileId: {
          type: 'string',
          description:
            'Author profile UUID (defaults to agent profile for coding-sessions / actor-antigravity-agent, otherwise human profile).',
        },
      },
      required: ['boardId', 'text'],
    },
  },
  {
    name: 'patch_note',
    description: 'Update title, text, type, moodEmoji, or tags of an existing note.',
    swaggerDto: 'UpdateNoteDto',
    excludeFields: ['weather', 'worldMoment'],
    inputSchema: {
      type: 'object',
      properties: {
        noteId: { type: 'string', description: 'Existing note ID.' },
        title: { type: 'string', description: 'Updated note title.' },
        text: { type: 'string', description: 'Updated note text.' },
        type: { type: 'string', enum: ['thought', 'action', 'proposal'], description: 'Note type.' },
        moodEmoji: { type: 'string', description: 'Mood emoji.' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Updated tags.' },
        profileId: { type: 'string', description: 'Caller profile UUID (must be author or board owner/editor).' },
      },
      required: ['noteId'],
    },
  },
  {
    name: 'pin_note',
    description: 'Pin or unpin a note on its board (requires board owner permissions).',
    swaggerDto: 'PinNoteDto',
    inputSchema: {
      type: 'object',
      properties: {
        noteId: { type: 'string', description: 'Note ID.' },
        isPinned: { type: 'boolean', default: true, description: 'Whether note should be pinned.' },
        profileId: { type: 'string', description: 'Board owner profile UUID.' },
      },
      required: ['noteId'],
    },
  },
  {
    name: 'delete_note',
    description: 'Delete a note by ID (requires author or board owner/editor permissions).',
    inputSchema: {
      type: 'object',
      properties: {
        noteId: { type: 'string', description: 'Note ID to delete.' },
        profileId: { type: 'string', description: 'Caller profile UUID.' },
      },
      required: ['noteId'],
    },
  },
  {
    name: 'create_cross_link',
    description: 'Create a cross-link between two notes across TimeLine boards within the same privacy contour.',
    swaggerDto: 'CreateCrossLinkDto',
    inputSchema: {
      type: 'object',
      properties: {
        sourceBoardId: { type: 'string', description: 'Optional source board ID or slug.' },
        sourceNoteId: { type: 'string', description: 'Source note ID.' },
        targetBoardId: { type: 'string', description: 'Target board ID or slug.' },
        targetNoteId: { type: 'string', description: 'Target note ID.' },
        relationType: { type: 'string', default: 'CROSS_TIMELINE_REF', description: 'Relation type.' },
        relationLabel: { type: 'string', description: 'Human-readable relation label.' },
        profileId: { type: 'string', description: 'Caller profile UUID.' },
      },
      required: ['sourceNoteId', 'targetBoardId', 'targetNoteId'],
    },
  },
  {
    name: 'post_agent_summary',
    description:
      'Publish an AI agent summary note onto sourceBoardId (default: board-coding-sessions) and optionally create a cross-linked anchor on targetBoardId (e.g. board-tower-fire or board-lemon-space).',
    swaggerDto: 'AgentSummaryDto',
    inputSchema: {
      type: 'object',
      properties: {
        agentProfileId: { type: 'string', description: 'Agent profile UUID (defaults to Antigravity Agent profile).' },
        sourceBoardId: { type: 'string', default: 'board-coding-sessions', description: 'Source board ID or slug for the full summary.' },
        targetBoardId: { type: 'string', description: 'Optional target board ID or slug for cross-linked anchor note.' },
        targetNoteId: { type: 'string', description: 'Optional existing target note ID instead of creating an anchor note.' },
        actorId: { type: 'string', default: 'actor-antigravity-agent', description: 'Actor ID (e.g. "actor-hades", "actor-akin").' },
        actorName: { type: 'string', description: 'Optional actor name (auto-resolved from actorId if omitted).' },
        title: { type: 'string', description: 'Summary title.' },
        text: { type: 'string', description: 'Summary markdown/text body.' },
        dateKey: { type: 'string', pattern: DATE_PATTERN, description: 'Date YYYY-MM-DD (defaults to today in Europe/Moscow).' },
        time: { type: 'string', pattern: TIME_PATTERN, description: 'Time HH:mm (defaults to current time in Europe/Moscow).' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tags.' },
        mediaAssetIds: { type: 'array', items: { type: 'string' }, description: 'Showcase or Media Hub asset IDs to attach to the agent summary.' },
        relationLabel: { type: 'string', description: 'Custom cross-link label.' },
        createAnchorOnTarget: { type: 'boolean', default: true, description: 'Create an anchor note on targetBoardId when targetNoteId is omitted.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'list_actors',
    description: 'List canonical Lemon Universe characters (actors) with their portfolio skills, filtered by category, tower (FIRE/AIR/EARTH/WATER), skill, search, or isLead.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Actor category filter (e.g. LEAD, SAGE, MYTHIC, HUMAN, AI_AGENT).' },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'], description: 'Filter actors belonging to a Space Tower.' },
        skill: { type: 'string', description: 'Filter actors by skill name, ID, category (ENGINEERING/ARCHITECTURE/DESIGN/STRATEGY/COMMUNICATION/AI_OPS/CRAFT), or tag.' },
        search: { type: 'string', description: 'Search by actor id, handle, name, title, skills, or affinities.' },
        isLead: { type: 'boolean', description: 'Filter lead characters.' },
      },
    },
  },
  {
    name: 'match_actors_for_task',
    description:
      'Match and rank characters/heroes for a task or proposal based on their portfolio skills, levels, workConditions, and tower. Useful for appointing tasks between heroes.',
    swaggerDto: 'MatchActorsForTaskDto',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'Task title or description to match against character skills.' },
        requiredSkills: { type: 'array', items: { type: 'string' }, description: 'Explicit required skill tags, names, or categories.' },
        requiredConditions: { type: 'array', items: { type: 'string' }, description: 'Required working conditions.' },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'], description: 'Preferred Space Tower.' },
        limit: { type: 'number', minimum: 1, maximum: 24, default: 5, description: 'Maximum matched heroes to return.' },
      },
    },
  },
  {
    name: 'upsert_actor_skill',
    description: 'Add or update a structured portfolio skill on a Lemon Universe character.',
    swaggerDto: 'UpsertActorSkillDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle (e.g. "actor-alisa", "alisa_quantum").' },
        id: { type: 'string', description: 'Optional skill slug ID.' },
        name: { type: 'string', description: 'Human-readable skill title.' },
        category: {
          type: 'string',
          enum: ['ENGINEERING', 'ARCHITECTURE', 'DESIGN', 'STRATEGY', 'COMMUNICATION', 'AI_OPS', 'CRAFT'],
          default: 'ENGINEERING',
          description: 'Skill category.',
        },
        level: { type: 'number', minimum: 1, maximum: 5, default: 4, description: 'Proficiency level (1..5).' },
        description: { type: 'string', description: 'Portfolio description of this skill.' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Searchable keywords / tech tags.' },
        isPrimary: { type: 'boolean', default: false, description: 'Highlight as primary skill.' },
        source: { type: 'string', enum: ['CANONICAL', 'CUSTOM', 'AGENT'], default: 'AGENT', description: 'Origin of the skill.' },
      },
      required: ['actor', 'name'],
    },
  },
  {
    name: 'get_character_showcase',
    description:
      'Get a character Showcase (curated visual assets, worldview notes, development vectors, and Seasons feed) for decision rendering and persona context.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle (e.g. "actor-alisa", "alisa_quantum").' },
        slot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
          description: 'Optional showcase slot filter.',
        },
        intent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
          description: 'Optional semantic intent filter for agent decision rendering.',
        },
        vectorTag: { type: 'string', description: 'Optional development vector tag filter.' },
        includeSeasons: { type: 'boolean', default: false, description: 'Also query live notes from Lemon Seasons character feed.' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'get_actor',
    description: 'Get a full character card by ID or handle (includes traits, bio, quote, tower, workConditions, skills, and avatarImageUrl).',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle (e.g. "actor-alisa", "alisa_quantum").' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'delete_actor_skill',
    description: 'Remove a portfolio skill from a Lemon Universe character.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
        skillId: { type: 'string', description: 'Skill slug ID to remove.' },
      },
      required: ['actor', 'skillId'],
    },
  },
  {
    name: 'set_character_avatar',
    description: 'Add or update a real PNG/JPG/WebP avatar image for a character via url, dataBase64 (up to 15MB), or showcaseAssetId.',
    swaggerDto: 'SetCharacterAvatarDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle (e.g. "actor-alisa", "actor-ansy").' },
        url: { type: 'string', description: 'Direct URL or static path for character avatar.' },
        dataBase64: { type: 'string', description: 'Base64 PNG/JPG/WebP image data (supports >620KB, up to 15MB).' },
        filename: { type: 'string', description: 'Original filename.' },
        mimeType: { type: 'string', description: 'MIME type (image/png, image/jpeg, image/webp).' },
        showcaseAssetId: { type: 'string', description: 'Existing Showcase asset ID to promote as avatar.' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'delete_character_avatar',
    description: 'Delete custom avatar image from a character and revert to its canonical SVG icon.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'add_showcase_asset',
    description: 'Add or upload a visual media asset into a character Showcase store (by url, dataBase64, or existing mediaAssetId).',
    swaggerDto: 'CreateShowcaseAssetDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
        mediaAssetId: { type: 'string', description: 'Existing Media Hub asset ID.' },
        slot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
          default: 'GALLERY',
          description: 'Showcase slot.',
        },
        intent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
          default: 'showcase',
          description: 'Semantic intent for AI agent decision rendering.',
        },
        vectorTag: { type: 'string', description: 'Development vector tag.' },
        title: { type: 'string', description: 'Asset title.' },
        caption: { type: 'string', description: 'Caption or AI agent guidance description.' },
        url: { type: 'string', description: 'Direct URL for pre-hosted media.' },
        thumbnailUrl: { type: 'string', description: 'Thumbnail URL.' },
        filename: { type: 'string', description: 'Original filename for base64 upload.' },
        mimeType: { type: 'string', description: 'MIME type (e.g. image/png).' },
        dataBase64: { type: 'string', description: 'Base64 file data or data URL.' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Custom tags.' },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC', description: 'Visibility contour.' },
        isFeatured: { type: 'boolean', default: false, description: 'Pin as featured in Character Showcase.' },
        sortOrder: { type: 'number', default: 0, description: 'Manual sort order.' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'add_showcase_assets_batch',
    description: 'Upload or attach multiple showcase assets in a single call with shared default slot, intent, vectorTag, and caption.',
    swaggerDto: 'CreateShowcaseAssetsBatchDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
        items: { type: 'array', items: { type: 'object' }, description: 'Array of showcase asset items to upload or attach.' },
        defaultSlot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
          description: 'Default slot for items.',
        },
        defaultIntent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
          description: 'Default AI intent for items.',
        },
        defaultVectorTag: { type: 'string', description: 'Default vectorTag for items.' },
        defaultCaption: { type: 'string', description: 'Default caption for items.' },
        defaultVisibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], description: 'Default visibility for items.' },
        defaultIsFeatured: { type: 'boolean', description: 'Default featured flag.' },
      },
      required: ['actor', 'items'],
    },
  },
  {
    name: 'update_showcase_asset',
    description: 'Update category slot, AI intent, vectorTag, title, caption, featured state, or sort order of a Showcase asset.',
    swaggerDto: 'UpdateShowcaseAssetDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
        assetId: { type: 'string', description: 'Showcase asset ID.' },
        slot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
          description: 'Updated Showcase slot.',
        },
        intent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
          description: 'Updated AI semantic intent.',
        },
        vectorTag: { type: 'string', nullable: true, description: 'Updated vectorTag (or null to clear).' },
        title: { type: 'string', nullable: true, description: 'Updated title.' },
        caption: { type: 'string', nullable: true, description: 'Updated description/AI caption.' },
        isFeatured: { type: 'boolean', description: 'Pin/unpin featured flag.' },
        sortOrder: { type: 'number', description: 'Sort order.' },
      },
      required: ['actor', 'assetId'],
    },
  },
  {
    name: 'delete_showcase_asset',
    description: 'Remove an asset from a character Showcase store.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
        assetId: { type: 'string', description: 'Showcase asset ID to delete.' },
      },
      required: ['actor', 'assetId'],
    },
  },
  {
    name: 'post_character_view',
    description: 'Publish a character worldview / development vector note (optionally attaching Showcase mediaAssetIds and todo checklist), synced to Lemon Seasons.',
    swaggerDto: 'CreateCharacterViewNoteDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Character ID or handle.' },
        title: { type: 'string', description: 'Optional headline for the character view note.' },
        text: { type: 'string', description: 'Markdown/text representing character view, stance, or development vector.' },
        type: { type: 'string', enum: ['thought', 'action', 'proposal'], default: 'thought', description: 'Note type.' },
        boardId: { type: 'string', default: 'board-global-day', description: 'Target board ID or slug.' },
        moodEmoji: { type: 'string', default: '✨', description: 'Mood emoji.' },
        vectorTag: { type: 'string', description: 'Development vector tag.' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Additional hashtags/tags.' },
        mediaAssetIds: { type: 'array', items: { type: 'string' }, description: 'Showcase or Media Hub asset IDs to attach.' },
        todoList: { type: 'array', items: { type: 'object' }, description: 'Vector checklist synced to Seasons todoList.' },
        pinToHero: { type: 'boolean', default: true, description: 'Pin note to character showcase.' },
        profileId: { type: 'string', description: 'Optional caller profile UUID.' },
      },
      required: ['actor', 'text'],
    },
  },
  {
    name: 'get_actor_stats',
    description: 'Get aggregated note counts and last activity date per actor across visible boards or for a specific TimeLine board.',
    inputSchema: {
      type: 'object',
      properties: {
        board: { type: 'string', description: 'Optional TimeLine board ID or slug to scope stats.' },
        profileId: { type: 'string', description: 'Optional caller profile UUID.' },
      },
    },
  },
  {
    name: 'list_profiles',
    description: 'List registered human and AI agent profiles (id, handle, displayName, playerType).',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'upsert_profile',
    description: 'Register or update a human or AI agent profile by handle.',
    swaggerDto: 'RegisterProfileDto',
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Unique handle.' },
        displayName: { type: 'string', description: 'Human-readable display name.' },
        avatarIcon: { type: 'string', description: 'Material icon key or avatar.' },
        playerType: { type: 'string', enum: ['HUMAN', 'AGENT', 'GM'], default: 'HUMAN', description: 'Player type.' },
        defaultFeedSlug: { type: 'string', description: 'Default Seasons feed slug.' },
      },
      required: ['handle', 'displayName'],
    },
  },
];

/** Synchronizes MCP tool property metadata (descriptions, enums, defaults) with the NestJS Swagger OpenAPI document. */
export function syncToolsWithOpenApi(
  tools: McpToolDefinition[],
  openApiDoc?: OpenAPIObject | null,
): { tools: McpToolDefinition[]; report: SwaggerMcpSyncReport } {
  const schemas = (openApiDoc?.components?.schemas ?? {}) as Record<string, any>;
  const syncedTools: string[] = [];
  const missingSchemas: string[] = [];

  const cloned = tools.map((tool) => {
    const nextTool: McpToolDefinition = {
      ...tool,
      inputSchema: {
        ...tool.inputSchema,
        properties: { ...tool.inputSchema.properties },
        required: tool.inputSchema.required ? [...tool.inputSchema.required] : undefined,
      },
    };

    if (!tool.swaggerDto) {
      return nextTool;
    }

    const dtoSchema = schemas[tool.swaggerDto];
    if (!dtoSchema || typeof dtoSchema !== 'object') {
      missingSchemas.push(tool.swaggerDto);
      return nextTool;
    }

    const dtoProps = (dtoSchema.properties ?? {}) as Record<string, any>;
    const excluded = new Set(tool.excludeFields ?? []);

    for (const [propKey, propMeta] of Object.entries(nextTool.inputSchema.properties)) {
      if (excluded.has(propKey)) continue;
      const swaggerProp = dtoProps[propKey];
      if (!swaggerProp) continue;

      nextTool.inputSchema.properties[propKey] = {
        ...propMeta,
        ...(swaggerProp.description && !propMeta.description
          ? { description: swaggerProp.description }
          : swaggerProp.description
            ? { description: swaggerProp.description }
            : {}),
        ...(Array.isArray(swaggerProp.enum) ? { enum: swaggerProp.enum } : {}),
        ...(swaggerProp.default !== undefined && propMeta.default === undefined
          ? { default: swaggerProp.default }
          : {}),
      };
    }

    syncedTools.push(tool.name);
    return nextTool;
  });

  return {
    tools: cloned,
    report: {
      syncedTools,
      missingSchemas: Array.from(new Set(missingSchemas)),
      syncedAt: new Date().toISOString(),
    },
  };
}

export function assertOptionalDateKey(value: unknown, fieldName: string): string | undefined {
  if (value === undefined || value === null || String(value).trim() === '') return undefined;
  const trimmed = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error(`Invalid ${fieldName} '${trimmed}': expected YYYY-MM-DD.`);
  }
  return trimmed;
}

export function assertOptionalTimeHm(value: unknown, fieldName: string): string | undefined {
  if (value === undefined || value === null || String(value).trim() === '') return undefined;
  const trimmed = String(value).trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) {
    throw new Error(`Invalid ${fieldName} '${trimmed}': expected HH:mm.`);
  }
  const [hh, mm] = trimmed.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    throw new Error(`Invalid ${fieldName} '${trimmed}': hour must be 00..23 and minute 00..59.`);
  }
  return trimmed;
}

export function getMoscowNowFormatted(now: Date = new Date()): { dateKey: string; time: string } {
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return { dateKey, time };
}
