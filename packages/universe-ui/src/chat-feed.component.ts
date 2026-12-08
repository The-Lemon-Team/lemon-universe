import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ChatDensity, ChatMessage } from './chat.types';
import {
  chatAttachmentIcon,
  chatAttachmentLabel,
  chatInitials,
  chatSnippet,
  formatChatTime,
} from './chat.utils';

/**
 * Presentational message feed shared by Lemon Universe TimeLines and Lemon Boards.
 * The host owns data loading, privacy and write actions; this component only renders
 * and emits user intents.
 */
@Component({
  selector: 'lemon-chat-feed',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lemon-chat-feed-host' },
  styles: [
    `
      :host {
        display: block;
        min-height: 0;
        color: var(--lemon-chat-ink, #1d1a24);
        font-family: 'Inter', system-ui, sans-serif;
      }
      .lemon-chat-feed {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 2px;
      }
      .lemon-chat-state {
        padding: 18px 14px;
        border-radius: 16px;
        text-align: center;
        color: var(--lemon-chat-muted, #7c7487);
        font-size: 12px;
        line-height: 1.45;
      }
      .lemon-chat-message {
        display: flex;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 16px;
        border: 1px solid var(--lemon-chat-border, rgba(255, 255, 255, 0.68));
        background: var(--lemon-chat-message-bg, rgba(255, 255, 255, 0.62));
        box-shadow: var(--lemon-chat-message-shadow, 0 8px 22px -18px rgba(29, 26, 36, 0.5));
        backdrop-filter: blur(14px) saturate(1.08);
        -webkit-backdrop-filter: blur(14px) saturate(1.08);
        cursor: pointer;
        transition:
          background 140ms ease-out,
          border-color 140ms ease-out,
          transform 140ms ease-out;
      }
      .lemon-chat-message:hover {
        background: var(--lemon-chat-message-bg-hover, rgba(255, 255, 255, 0.82));
        border-color: var(--lemon-chat-border-hover, rgba(139, 92, 246, 0.35));
      }
      .lemon-chat-message:active {
        transform: scale(0.995);
      }
      .lemon-chat-feed--compact .lemon-chat-message {
        padding: 8px 10px;
        gap: 8px;
      }
      .lemon-chat-avatar {
        display: flex;
        height: 30px;
        width: 30px;
        flex: none;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        border-radius: 10px;
        border: 1px solid var(--lemon-chat-avatar-border, rgba(255, 255, 255, 0.85));
        background: var(--lemon-chat-avatar-bg, #ede9fe);
        color: var(--lemon-chat-avatar-ink, #5b21b6);
        font-family: 'Plus Jakarta Sans', Inter, sans-serif;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.02em;
        user-select: none;
      }
      .lemon-chat-avatar img {
        height: 100%;
        width: 100%;
        object-fit: cover;
      }
      .lemon-chat-body {
        min-width: 0;
        flex: 1;
      }
      .lemon-chat-head {
        display: flex;
        align-items: baseline;
        gap: 6px;
        min-width: 0;
      }
      .lemon-chat-author {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: 'Plus Jakarta Sans', Inter, sans-serif;
        font-size: 11px;
        font-weight: 800;
      }
      .lemon-chat-meta,
      .lemon-chat-time {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--lemon-chat-muted, #7c7487);
        font-size: 9px;
      }
      .lemon-chat-time {
        margin-left: auto;
        flex: none;
        font-variant-numeric: tabular-nums;
      }
      .lemon-chat-badge {
        flex: none;
        border-radius: 999px;
        padding: 1px 6px;
        background: var(--lemon-chat-badge-bg, rgba(139, 92, 246, 0.14));
        color: var(--lemon-chat-badge-ink, #6d28d9);
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 0.02em;
        text-transform: uppercase;
      }
      .lemon-chat-pin {
        flex: none;
        font-size: 10px;
      }
      .lemon-chat-title {
        margin: 2px 0 0;
        font-size: 12px;
        font-weight: 700;
        line-height: 1.3;
      }
      .lemon-chat-reply {
        display: flex;
        align-items: baseline;
        gap: 4px;
        margin-top: 4px;
        padding: 3px 7px;
        border-radius: 8px;
        border: 1px solid var(--lemon-chat-border, rgba(255, 255, 255, 0.68));
        background: var(--lemon-chat-reply-bg, rgba(139, 92, 246, 0.08));
        color: var(--lemon-chat-muted, #7c7487);
        font-size: 9px;
      }
      .lemon-chat-reply strong {
        color: var(--lemon-chat-ink, #1d1a24);
      }
      .lemon-chat-text {
        margin: 3px 0 0;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        font-size: 12px;
        line-height: 1.42;
      }
      .lemon-chat-feed--compact .lemon-chat-text {
        font-size: 11px;
      }
      .lemon-chat-tags,
      .lemon-chat-attachments {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 5px;
      }
      .lemon-chat-tag {
        border-radius: 999px;
        padding: 1px 6px;
        background: var(--lemon-chat-tag-bg, rgba(139, 92, 246, 0.12));
        color: var(--lemon-chat-tag-ink, #6d28d9);
        font-size: 9px;
        font-weight: 600;
      }
      .lemon-chat-attachment {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        max-width: 100%;
        border-radius: 8px;
        padding: 2px 6px;
        border: 1px solid var(--lemon-chat-border, rgba(255, 255, 255, 0.68));
        color: var(--lemon-chat-muted, #7c7487);
        font-size: 9px;
        text-decoration: none;
      }
      .lemon-chat-attachment span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .lemon-chat-actions {
        display: flex;
        gap: 2px;
        margin-left: 4px;
        opacity: 0;
        transition: opacity 120ms ease-out;
      }
      .lemon-chat-message:hover .lemon-chat-actions,
      .lemon-chat-actions:focus-within {
        opacity: 1;
      }
      .lemon-chat-action {
        display: inline-flex;
        height: 22px;
        width: 22px;
        align-items: center;
        justify-content: center;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--lemon-chat-muted, #7c7487);
        font-size: 10px;
        cursor: pointer;
      }
      .lemon-chat-action:hover {
        background: var(--lemon-chat-action-hover, rgba(139, 92, 246, 0.12));
        color: var(--lemon-chat-ink, #1d1a24);
      }
    `,
  ],
  template: `
    <div class="lemon-chat-feed" [class.lemon-chat-feed--compact]="density() === 'compact'" role="list">
      @if (loading()) {
        <div class="lemon-chat-state">Загружаем сообщения…</div>
      } @else if (!messages().length) {
        <div class="lemon-chat-state">
          <div style="font-size: 20px" aria-hidden="true">{{ emptyIcon() }}</div>
          <div style="margin-top: 4px; font-weight: 700">{{ emptyTitle() }}</div>
          @if (emptyHint()) {
            <div style="margin-top: 2px; font-size: 10px">{{ emptyHint() }}</div>
          }
        </div>
      } @else {
        @for (message of messages(); track message.id) {
          <article
            class="lemon-chat-message"
            role="listitem"
            tabindex="0"
            [attr.aria-label]="message.author.name + ': ' + message.text"
            (click)="select.emit(message)"
            (keydown.enter)="select.emit(message)"
          >
            <div class="lemon-chat-avatar" aria-hidden="true">
              @if (message.author.avatarUrl) {
                <img [src]="message.author.avatarUrl" [alt]="''" loading="lazy" />
              } @else {
                {{ initials(message.author.name) }}
              }
            </div>

            <div class="lemon-chat-body">
              <div class="lemon-chat-head">
                <span class="lemon-chat-author">{{ message.author.name }}</span>
                @if (message.meta) {
                  <span class="lemon-chat-meta">· {{ message.meta }}</span>
                }
                @if (message.badge) {
                  <span class="lemon-chat-badge">{{ message.badge }}</span>
                }
                @if (message.pinned) {
                  <span class="lemon-chat-pin" title="Закреплено" aria-label="Закреплено">📌</span>
                }
                <time class="lemon-chat-time">{{ when(message.createdAt) }}</time>
              </div>

              @if (message.title) {
                <p class="lemon-chat-title">{{ message.title }}</p>
              }

              @if (message.replyTo; as reply) {
                <div class="lemon-chat-reply">
                  <span aria-hidden="true">↩</span>
                  <strong>{{ reply.authorName }}:</strong>
                  <span>{{ snippet(reply.snippet) }}</span>
                </div>
              }

              @if (message.text) {
                <p class="lemon-chat-text">{{ message.text }}</p>
              }

              @if (message.tags?.length) {
                <div class="lemon-chat-tags">
                  @for (tag of message.tags; track tag) {
                    <button
                      type="button"
                      class="lemon-chat-tag"
                      style="border: 0; cursor: pointer"
                      (click)="$event.stopPropagation(); tagClick.emit(tag)"
                    >
                      #{{ tag }}
                    </button>
                  }
                </div>
              }

              @if (message.attachments?.length) {
                <div class="lemon-chat-attachments">
                  @for (attachment of message.attachments; track attachment.id || attachment.url) {
                    <a
                      class="lemon-chat-attachment"
                      [href]="attachment.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      (click)="$event.stopPropagation()"
                    >
                      <span aria-hidden="true">{{ attachmentIcon(attachment.kind) }}</span>
                      <span>{{ attachmentLabel(attachment) }}</span>
                    </a>
                  }
                </div>
              }

              <div class="lemon-chat-actions">
                @if (showReply()) {
                  <button
                    type="button"
                    class="lemon-chat-action"
                    title="Ответить"
                    aria-label="Ответить"
                    (click)="$event.stopPropagation(); reply.emit(message)"
                  >
                    ↩
                  </button>
                }
                <button
                  type="button"
                  class="lemon-chat-action"
                  [title]="message.pinned ? 'Открепить' : 'Закрепить'"
                  [attr.aria-pressed]="message.pinned === true"
                  (click)="$event.stopPropagation(); pin.emit(message)"
                >
                  {{ message.pinned ? '📌' : '📍' }}
                </button>
              </div>
            </div>
          </article>
        }
      }
    </div>
  `,
})
export class ChatFeedComponent {
  readonly messages = input<readonly ChatMessage[]>([]);
  readonly density = input<ChatDensity>('comfortable');
  readonly loading = input(false);
  /** Reply action is opt-in: hosts without threading hide it. */
  readonly showReply = input(true);
  readonly emptyIcon = input('💬');
  readonly emptyTitle = input('Пока нет сообщений');
  readonly emptyHint = input('');

  readonly select = output<ChatMessage>();
  readonly tagClick = output<string>();
  readonly reply = output<ChatMessage>();
  readonly pin = output<ChatMessage>();

  initials = chatInitials;
  when = formatChatTime;
  snippet = chatSnippet;
  attachmentIcon = chatAttachmentIcon;
  attachmentLabel = chatAttachmentLabel;
}
