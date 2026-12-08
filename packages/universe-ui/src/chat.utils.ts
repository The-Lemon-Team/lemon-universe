import { ChatAttachment, ChatMessage } from './chat.types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Formats a chat timestamp: HH:mm for today, "вчера", or a short date. */
export function formatChatTime(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now.getTime() - DAY_MS);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'вчера';

  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
}

/** Derives stable uppercase initials for a fallback avatar. */
export function chatInitials(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

/** Icon used for a media/link attachment chip. */
export function chatAttachmentIcon(kind: ChatAttachment['kind']): string {
  switch (kind) {
    case 'image':
      return '🖼️';
    case 'audio':
      return '🎧';
    case 'video':
      return '🎬';
    case 'link':
      return '🔗';
    default:
      return '📄';
  }
}

export function chatAttachmentLabel(attachment: ChatAttachment): string {
  return attachment.title?.trim() || attachment.url.replace(/^https?:\/\//, '').slice(0, 42) || attachment.kind;
}

/** Plain-text preview used in reply banners and compact lists. */
export function chatSnippet(text: string, limit = 96): string {
  const plain = (text || '')
    .replace(/[*_`#>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > limit ? `${plain.slice(0, limit)}…` : plain || 'Без текста';
}

/** Sorts messages chronologically without mutating the caller's array. */
export function sortChatMessages(messages: readonly ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}
