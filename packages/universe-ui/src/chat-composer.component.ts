import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  viewChild,
  ElementRef,
} from '@angular/core';
import { ChatComposerActor, ChatSendEvent } from './chat.types';
import { CloudSelectOption, CloudThemedSelectComponent } from './cloud-themed-select.component';

/**
 * Shared chat composer for Lemon Universe TimeLines and Lemon Boards.
 * Emits a plain `{ text, tags }` payload; the host decides where the message is stored.
 */
@Component({
  selector: 'lemon-chat-composer',
  standalone: true,
  imports: [CloudThemedSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lemon-chat-composer-host' },
  styles: [
    `
      :host {
        display: block;
        color: var(--lemon-chat-ink, #1d1a24);
        font-family: 'Inter', system-ui, sans-serif;
      }
      .lemon-composer {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px;
        border-radius: 18px;
        border: 1px solid var(--lemon-chat-border, rgba(255, 255, 255, 0.68));
        background: var(--lemon-chat-composer-bg, rgba(255, 255, 255, 0.72));
        box-shadow: var(--lemon-chat-composer-shadow, 0 10px 30px -22px rgba(29, 26, 36, 0.55));
        backdrop-filter: var(--lemon-chat-composer-backdrop, blur(16px) saturate(1.1));
        -webkit-backdrop-filter: var(--lemon-chat-composer-backdrop, blur(16px) saturate(1.1));
      }
      .lemon-composer-top {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .lemon-composer-actor-select {
        max-width: 100%;
      }
      .lemon-composer-text {
        width: 100%;
        min-height: 36px;
        max-height: 120px;
        resize: vertical;
        border: 1px solid var(--lemon-chat-border, rgba(15, 23, 42, 0.12));
        border-radius: 12px;
        background: var(--lemon-chat-input-bg, rgba(255, 255, 255, 0.65));
        color: var(--lemon-chat-ink, #1d1a24);
        padding: 7px 9px;
        font: inherit;
        font-size: 12px;
        line-height: 1.4;
        outline: none;
      }
      .lemon-composer-text::placeholder {
        color: var(--lemon-chat-muted, #7c7487);
      }
      .lemon-composer-text:focus {
        border-color: var(--lemon-chat-focus, rgba(139, 92, 246, 0.6));
      }
      .lemon-composer-bottom {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .lemon-composer-tags {
        min-width: 0;
        flex: 1;
        border: 0;
        border-bottom: 1px dashed var(--lemon-chat-border, rgba(15, 23, 42, 0.12));
        background: transparent;
        color: var(--lemon-chat-muted, #7c7487);
        padding: 2px 1px;
        font-size: 10px;
        outline: none;
      }
      .lemon-composer-hint {
        flex: none;
        color: var(--lemon-chat-muted, #7c7487);
        font-size: 9px;
        white-space: nowrap;
      }
      .lemon-composer-send {
        flex: none;
        border: 0;
        border-radius: 999px;
        padding: 6px 12px;
        background: var(--lemon-chat-accent, #6d28d9);
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 6px 14px -8px var(--lemon-chat-accent, #6d28d9);
      }
      .lemon-composer-send:disabled {
        cursor: not-allowed;
        opacity: 0.45;
        box-shadow: none;
      }
      .lemon-composer-send:not(:disabled):hover {
        filter: brightness(1.06);
      }
    `,
  ],
  template: `
    <div class="lemon-composer">
      @if (selectedActor(); as active) {
        <div class="lemon-composer-top">
          <lemon-themed-select
            class="lemon-composer-actor-select"
            [options]="actorOptions()"
            [value]="active.id"
            [searchable]="true"
            [searchPlaceholder]="actorSearchPlaceholder()"
            [placement]="actorPlacement()"
            [compact]="true"
            panelWidthClass="w-72"
            ariaLabel="Автор сообщения"
            (valueChange)="onActorSelect($event)"
          />
        </div>
      }

      <textarea
        #textInput
        class="lemon-composer-text"
        rows="2"
        [style.min-height.px]="minInputHeight()"
        [style.max-height.px]="maxInputHeight()"
        [style.resize]="autoResize() ? 'none' : 'vertical'"
        [placeholder]="placeholder()"
        [value]="text()"
        [disabled]="disabled()"
        (input)="setText($event)"
        (keydown)="onKeydown($event)"
        aria-label="Новое сообщение"
      ></textarea>

      <div class="lemon-composer-bottom">
        <input
          class="lemon-composer-tags"
          type="text"
          [placeholder]="tagsPlaceholder()"
          [value]="tagsText()"
          [disabled]="disabled()"
          (input)="setTags($event)"
          aria-label="Теги сообщения"
        />
        <span class="lemon-composer-hint">{{ hint() }}</span>
        <button
          type="button"
          class="lemon-composer-send"
          [disabled]="!canSend()"
          (click)="submit()"
        >
          {{ busy() ? 'Отправляем…' : sendLabel() }}
        </button>
      </div>
    </div>
  `,
})
export class ChatComposerComponent {
  private readonly textInput = viewChild<ElementRef<HTMLTextAreaElement>>('textInput');

  readonly actors = input<readonly ChatComposerActor[]>([]);
  readonly actorId = input<string | null>(null);
  readonly actorPlacement = input<'up' | 'down'>('up');
  readonly actorSearchPlaceholder = input('Найти персонажа…');
  readonly placeholder = input('Написать сообщение…');
  readonly tagsPlaceholder = input('#теги через запятую');
  readonly hint = input('Ctrl+Enter — отправить');
  readonly sendLabel = input('Отправить');
  readonly disabled = input(false);
  readonly busy = input(false);
  readonly enterToSend = input(false);
  readonly allowEmptyText = input(false);
  readonly autoResize = input(false);
  readonly minInputHeight = input(36);
  readonly maxInputHeight = input(120);

  readonly send = output<ChatSendEvent>();
  readonly actorChange = output<string | null>();
  readonly cancel = output<void>();

  readonly text = signal('');
  readonly tagsText = signal('');

  readonly selectedActor = computed<ChatComposerActor | null>(
    () => this.actors().find((actor) => actor.id === this.actorId()) ?? this.actors()[0] ?? null,
  );
  readonly actorOptions = computed<CloudSelectOption<string>[]>(() =>
    this.actors().map((actor) => ({
      value: actor.id,
      label: actor.name,
      subtitle: actor.subtitle ?? undefined,
      avatarIcon: actor.avatar || 'alexey',
      imageUrl: actor.avatarUrl ?? null,
    })),
  );
  readonly canSend = computed(
    () => !this.disabled() && !this.busy() && (Boolean(this.text().trim()) || this.allowEmptyText()),
  );

  focus(): void {
    this.textInput()?.nativeElement.focus();
  }

  private resizeTextarea(): void {
    if (!this.autoResize()) return;
    const el = this.textInput()?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.max(this.minInputHeight(), Math.min(this.maxInputHeight(), el.scrollHeight));
    el.style.height = `${next}px`;
  }

  setText(event: Event): void {
    this.text.set((event.target as HTMLTextAreaElement).value);
    this.resizeTextarea();
  }

  setTags(event: Event): void {
    this.tagsText.set((event.target as HTMLInputElement).value);
  }

  onActorSelect(actorId: string | null): void {
    this.actorChange.emit(actorId || null);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.cancel.emit();
      return;
    }
    if (event.key === 'Enter') {
      if (this.enterToSend()) {
        if (event.shiftKey || event.ctrlKey || event.metaKey) {
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            const el = event.target as HTMLTextAreaElement;
            const start = el.selectionStart ?? el.value.length;
            const end = el.selectionEnd ?? el.value.length;
            const next = `${el.value.slice(0, start)}\n${el.value.slice(end)}`;
            el.value = next;
            el.selectionStart = el.selectionEnd = start + 1;
            this.text.set(next);
            this.resizeTextarea();
          }
          return;
        }
        event.preventDefault();
        this.submit();
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        this.submit();
      }
    }
  }

  submit(): void {
    if (!this.canSend()) return;
    const payload: ChatSendEvent = {
      text: this.text().trim(),
      tags: this.tagsText()
        .split(',')
        .map((tag) => tag.trim().replace(/^#/, ''))
        .filter(Boolean),
    };
    this.send.emit(payload);
    this.text.set('');
    this.tagsText.set('');
    const el = this.textInput()?.nativeElement;
    if (el && this.autoResize()) {
      el.style.height = `${this.minInputHeight()}px`;
    }
  }
}
