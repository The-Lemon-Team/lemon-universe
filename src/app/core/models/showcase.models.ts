import type {
  ActorSkillCategory,
  ActorSkillLevel,
  ArenaActorCard,
  TimelineMediaAttachment,
} from './flow.models';

export type ShowcaseAssetSlot =
  | 'HERO_BANNER'
  | 'ATTENTION_HOOK'
  | 'VECTOR_EXAMPLE'
  | 'DECISION_CARD'
  | 'GALLERY';

export type ShowcaseAssetIntent =
  | 'showcase'
  | 'support'
  | 'counter'
  | 'paradox'
  | 'summary';

export interface CharacterShowcaseAsset {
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

export interface CharacterViewNote {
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
  mediaAttachments: TimelineMediaAttachment[];
  isPinnedToHero: boolean;
  votesCount: number;
  seasonsNoteId: string | null;
  seasonsSyncedAt: string | null;
  createdAt: string;
}

export interface CharacterDevelopmentVector {
  tag: string;
  label: string;
  source: 'WORK_CONDITION' | 'NOTE' | 'ASSET' | 'AFFINITY';
  notesCount: number;
  assetsCount: number;
}

export interface CharacterShowcasePayload {
  actor: ArenaActorCard;
  folderPath: string;
  seasonsFeedSlug: string;
  assets: CharacterShowcaseAsset[];
  views: CharacterViewNote[];
  developmentVectors: CharacterDevelopmentVector[];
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

export interface CreateShowcaseAssetRequest {
  mediaAssetId?: string;
  slot: ShowcaseAssetSlot;
  intent: ShowcaseAssetIntent;
  vectorTag?: string;
  title?: string;
  caption?: string;
  url?: string;
  thumbnailUrl?: string;
  filename?: string;
  mimeType?: string;
  dataBase64?: string;
  file?: File;
  style?: string;
  prompt?: string;
  isFeatured?: boolean;
}

export interface CreateShowcaseAssetsBatchRequest {
  items: CreateShowcaseAssetRequest[];
  defaultSlot?: ShowcaseAssetSlot;
  defaultIntent?: ShowcaseAssetIntent;
  defaultVectorTag?: string;
  defaultCaption?: string;
  defaultVisibility?: 'PUBLIC' | 'PRIVATE';
  defaultIsFeatured?: boolean;
}

export interface CreateShowcaseAssetsBatchResponse {
  uploadedCount: number;
  assets: CharacterShowcaseAsset[];
}

export interface UpdateShowcaseAssetRequest {
  slot?: ShowcaseAssetSlot;
  intent?: ShowcaseAssetIntent;
  vectorTag?: string | null;
  title?: string | null;
  caption?: string | null;
  isFeatured?: boolean;
  sortOrder?: number;
}

export interface SetCharacterAvatarRequest {
  url?: string;
  dataBase64?: string;
  file?: Blob;
  filename?: string;
  mimeType?: string;
  showcaseAssetId?: string;
}

export interface SetCharacterAvatarResponse {
  actorId: string;
  avatarImageUrl: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface CreateCharacterViewRequest {
  title?: string;
  text: string;
  type?: 'thought' | 'action' | 'proposal';
  moodEmoji?: string;
  vectorTag?: string;
  mediaAssetIds?: string[];
  todoList?: Array<{ title: string; completed?: boolean; priority?: 'LOW' | 'MEDIUM' | 'HIGH' }>;
  pinToHero?: boolean;
}

export interface UpsertActorSkillRequest {
  id?: string;
  name: string;
  category?: ActorSkillCategory;
  level?: ActorSkillLevel;
  description?: string;
  tags?: string[];
  isPrimary?: boolean;
  source?: 'CANONICAL' | 'CUSTOM' | 'AGENT';
}
