import {
  ChatAttachment,
  ChatComposerActor,
  ChatMessage,
  sortChatMessages,
} from '@lemon/universe-ui';
import { ArenaActorCard, CloudDayNote, TimelineMediaAttachment } from '../../core/models/flow.models';

function attachmentKind(mime: string | undefined): ChatAttachment['kind'] {
  const clean = (mime || '').toLowerCase();
  if (clean.startsWith('image/')) return 'image';
  if (clean.startsWith('audio/')) return 'audio';
  if (clean.startsWith('video/')) return 'video';
  return 'document';
}

function toAttachment(media: TimelineMediaAttachment, index: number): ChatAttachment {
  return {
    id: `${media.mediaAssetId || media.url}-${index}`,
    kind: attachmentKind(media.mimeType),
    url: media.url,
    title: media.caption || media.filename || media.alt,
    thumbnailUrl: media.thumbnailUrl,
  };
}

/** Adapts TimeLines notes to the shared chat feed without changing the domain model. */
export function toTimelineChatMessages(notes: readonly CloudDayNote[]): ChatMessage[] {
  const messages = notes.map((note) => ({
    id: note.id,
    author: {
      id: note.actorId,
      name: note.actorName,
      avatar: note.actorAvatar,
      accent: note.actorAccent,
      subtitle: note.actorTitle,
    },
    title: note.title || null,
    text: note.text,
    createdAt: note.createdAt || `${note.dateKey}T${note.time || '00:00'}:00`,
    tags: note.tags ?? [],
    attachments: (note.mediaAttachments ?? []).map(toAttachment),
    pinned: Boolean(note.isPinned || note.isPinnedToCloud || note.isPinnedToHero),
    replyTo: note.replyToNoteId
      ? {
          id: note.replyToNoteId,
          authorName: note.replyToAuthorName || 'Сообщение',
          snippet: note.replyToTextSnippet || note.replyToNoteId,
        }
      : null,
    meta: note.actorTitle || note.type,
    badge: note.seasonsSynced || note.seasonsNoteId ? 'Seasons' : null,
  }));
  return sortChatMessages(messages);
}

export function toTimelineChatActors(actors: readonly ArenaActorCard[]): ChatComposerActor[] {
  return actors.map((actor) => ({
    id: actor.id,
    name: actor.name,
    avatar: actor.avatarIcon,
    avatarUrl: actor.avatarImageUrl,
    accent: actor.accentColor,
    subtitle: actor.title || null,
  }));
}
