import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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

export class CreateShowcaseAssetDto {
  @ApiPropertyOptional({ description: 'Existing Media Hub asset ID (if already uploaded)' })
  mediaAssetId?: string;

  @ApiPropertyOptional({
    description: 'Showcase slot',
    enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
    default: 'GALLERY',
  })
  slot?: ShowcaseAssetSlot;

  @ApiPropertyOptional({
    description: 'Semantic intent for AI agent decision rendering',
    enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
    default: 'showcase',
  })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ description: 'Development vector tag (e.g. wet-clouds-ui, architecture)' })
  vectorTag?: string;

  @ApiPropertyOptional({ description: 'Asset title' })
  title?: string;

  @ApiPropertyOptional({ description: 'Caption or decision example description' })
  caption?: string;

  @ApiPropertyOptional({ description: 'Direct URL if linking external/pre-hosted media' })
  url?: string;

  @ApiPropertyOptional({ description: 'Thumbnail URL' })
  thumbnailUrl?: string;

  @ApiPropertyOptional({ description: 'Original filename for base64 upload' })
  filename?: string;

  @ApiPropertyOptional({ description: 'MIME type for base64 upload', example: 'image/png' })
  mimeType?: string;

  @ApiPropertyOptional({ description: 'Base64 file data (or data URL) to ingest into Media Hub' })
  dataBase64?: string;

  @ApiPropertyOptional({ description: 'Parent/source Media Asset ID for lineage tracking' })
  sourceAssetId?: string;

  @ApiPropertyOptional({ description: 'Visual style tag (e.g. lofi-pixelart, nature-wet-clouds)' })
  style?: string;

  @ApiPropertyOptional({ description: 'Generation prompt or artistic brief' })
  prompt?: string;

  @ApiPropertyOptional({ description: 'Custom tags', type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Visibility contour', enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ description: 'Pin as featured in Character Showcase', default: false })
  isFeatured?: boolean;

  @ApiPropertyOptional({ description: 'Manual sort order', default: 0 })
  sortOrder?: number;
}

export class CreateShowcaseAssetsBatchDto {
  @ApiProperty({ description: 'List of Showcase assets to upload or attach', type: [CreateShowcaseAssetDto] })
  items!: CreateShowcaseAssetDto[];

  @ApiPropertyOptional({
    description: 'Default slot applied to items without explicit slot',
    enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
  })
  defaultSlot?: ShowcaseAssetSlot;

  @ApiPropertyOptional({
    description: 'Default intent applied to items without explicit intent',
    enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
  })
  defaultIntent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ description: 'Default vectorTag applied to items without explicit vectorTag' })
  defaultVectorTag?: string;

  @ApiPropertyOptional({ description: 'Default caption applied to items without explicit caption' })
  defaultCaption?: string;

  @ApiPropertyOptional({ description: 'Default visibility applied to items without explicit visibility', enum: ['PUBLIC', 'PRIVATE'] })
  defaultVisibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ description: 'Default featured flag applied to items without explicit isFeatured' })
  defaultIsFeatured?: boolean;
}

export class UpdateShowcaseAssetDto {
  @ApiPropertyOptional({
    enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
  })
  slot?: ShowcaseAssetSlot;

  @ApiPropertyOptional({
    enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
  })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ nullable: true })
  vectorTag?: string | null;

  @ApiPropertyOptional({ nullable: true })
  title?: string | null;

  @ApiPropertyOptional({ nullable: true })
  caption?: string | null;

  @ApiPropertyOptional()
  isFeatured?: boolean;

  @ApiPropertyOptional()
  sortOrder?: number;
}

export class CharacterViewTodoDto {
  @ApiPropertyOptional()
  id?: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ default: false })
  completed?: boolean;

  @ApiPropertyOptional({ enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' })
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
}

export class CreateCharacterViewNoteDto {
  @ApiPropertyOptional({ description: 'Optional headline for the character view note' })
  title?: string;

  @ApiProperty({ description: 'Markdown/text representing character view, stance, or development vector' })
  text!: string;

  @ApiPropertyOptional({ enum: ['thought', 'action', 'proposal'], default: 'thought' })
  type?: 'thought' | 'action' | 'proposal';

  @ApiPropertyOptional({ description: 'Target board ID or slug', default: 'board-global-day' })
  boardId?: string;

  @ApiPropertyOptional({ description: 'Mood emoji', default: '✨' })
  moodEmoji?: string;

  @ApiPropertyOptional({ description: 'Development vector tag (e.g. wet-clouds-ui)' })
  vectorTag?: string;

  @ApiPropertyOptional({ description: 'Additional tags', type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Showcase asset IDs or Media Hub asset IDs to attach', type: [String] })
  mediaAssetIds?: string[];

  @ApiPropertyOptional({ description: 'Development vector checklist synced to Lemon Seasons todoList', type: [CharacterViewTodoDto] })
  todoList?: CharacterViewTodoDto[];

  @ApiPropertyOptional({ description: 'Pin note to character showcase/hero profile', default: true })
  pinToHero?: boolean;
}

export class SetCharacterAvatarDto {
  @ApiPropertyOptional({ description: 'Direct URL or static path for character avatar (e.g. /avatars/alisa.png)' })
  url?: string;

  @ApiPropertyOptional({ description: 'Base64 PNG/JPG/WebP image data (supports >620KB, up to 15MB)' })
  dataBase64?: string;

  @ApiPropertyOptional({ description: 'Original filename', example: 'alisa-avatar.png' })
  filename?: string;

  @ApiPropertyOptional({ description: 'MIME type (image/png, image/jpeg, image/webp)', example: 'image/png' })
  mimeType?: string;

  @ApiPropertyOptional({ description: 'Promote an existing Showcase asset ID to become the character avatar' })
  showcaseAssetId?: string;
}
