/**
 * Shared chat contracts used by Lemon Universe TimeLines and Lemon Boards.
 *
 * The model is deliberately presentation-oriented: both apps adapt their own
 * note entities to `ChatMessage` and keep their domain rules (privacy, pinning,
 * Seasons projection) in their stores/services.
 */

export type ChatDensity = 'compact' | 'comfortable';

export interface ChatAuthor {
  id?: string | null;
  name: string;
  avatar?: string | null;
  avatarUrl?: string | null;
  accent?: string | null;
  subtitle?: string | null;
}

export type ChatAttachmentKind = 'image' | 'audio' | 'video' | 'document' | 'link';

export interface ChatAttachment {
  id?: string;
  kind: ChatAttachmentKind;
  url: string;
  title?: string | null;
  thumbnailUrl?: string | null;
}

export interface ChatReplyPreview {
  id: string;
  authorName: string;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  author: ChatAuthor;
  text: string;
  createdAt: string;
  /** Optional headline shown above the message body. */
  title?: string | null;
  tags?: string[];
  attachments?: ChatAttachment[];
  pinned?: boolean;
  replyTo?: ChatReplyPreview | null;
  /** Short label for the author row (workstation, board, source). */
  meta?: string | null;
  /** Domain status badge, e.g. "Seasons" or "TimeLine". */
  badge?: string | null;
}

export interface ChatSendEvent {
  text: string;
  tags: string[];
}

export interface ChatComposerActor {
  id: string;
  name: string;
  avatar?: string | null;
  avatarUrl?: string | null;
  accent?: string | null;
  subtitle?: string | null;
}
