import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ActorAvatarComponent } from './actor-avatar.component';

export type CloudSelectTone = 'default' | 'amber' | 'emerald' | 'indigo' | 'violet' | 'rose';

export interface CloudSelectOption<T = string | null> {
  value: T;
  label: string;
  subtitle?: string;
  materialIcon?: string;
  emoji?: string;
  avatarIcon?: string;
  imageUrl?: string | null;
  badge?: string | number;
  tone?: CloudSelectTone;
}

/**
 * Reusable site-themed dropdown select supporting hero avatars (SVG + image),
 * emojis, Material icons, optional search, keyboard navigation, and upward/downward placement.
 */
@Component({
  selector: 'lemon-themed-select, app-cloud-themed-select',
  standalone: true,
  imports: [ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `:host{display:inline-block;max-width:100%}.ls-root{position:relative;display:inline-block;max-width:100%}
.ls-trig{display:inline-flex;align-items:center;justify-content:space-between;gap:.5rem;max-width:100%;border:1px solid var(--lemon-control-border,rgba(15,23,42,.18));background:rgb(var(--lemon-control-rgb,var(--c-surface-container-low,255 255 255))/.92);color:rgb(var(--lemon-text-main-rgb,var(--c-on-surface,56 58 66)));cursor:pointer;user-select:none;transition:background-color 140ms,border-color 140ms}
.ls-trig:hover{background:rgb(var(--lemon-control-hover-rgb,var(--c-surface-container,248 250 252)));border-color:var(--lemon-control-border-hover,rgba(15,23,42,.32))}
.ls-trig:focus-visible{outline:2px solid rgb(var(--lemon-primary-rgb,var(--c-primary,112 118 0))/.55);outline-offset:1px}
.ls-trig--sm{padding:.25rem .625rem;border-radius:.75rem}.ls-trig--md{padding:.375rem .75rem;border-radius:1rem}
.ls-trig--on{background:var(--lemon-primary-bg,rgb(var(--c-primary-container,242 214 117)/.28));border-color:var(--lemon-primary-border,rgb(var(--c-primary,112 118 0)/.4))}
.ls-main{display:flex;align-items:center;gap:.375rem;min-width:0}
.ls-pfx{font-size:11px;font-weight:500;color:rgb(var(--lemon-text-secondary-rgb,var(--c-on-surface-variant,92 99 112)));flex-shrink:0}
.ls-lbl,.ls-ph,.ls-olbl,.ls-osub{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ls-lbl,.ls-ph{font-size:12px}
.ls-lbl{color:rgb(var(--lemon-text-main-rgb,var(--c-on-surface,56 58 66)))}
.ls-ph{font-weight:500;color:rgb(var(--lemon-text-muted-rgb,var(--c-on-surface-variant,124 132 146)))}
.ls-ctrls,.ls-oright{display:flex;align-items:center;flex-shrink:0}
.ls-ctrls{gap:.125rem}
.ls-clr{width:1rem;height:1rem;border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;border:0;background:transparent;padding:0;cursor:pointer;color:rgb(var(--lemon-text-muted-rgb,var(--c-on-surface-variant,124 132 146)))}
.ls-clr:hover{color:rgb(var(--lemon-text-main-rgb,var(--c-on-surface,56 58 66)));background:rgb(var(--lemon-tile-muted-rgb,var(--c-surface-container-highest,226 232 240)))}
.ls-avatar{flex-shrink:0;border-radius:9999px;overflow:hidden}.ls-avatar--sm{width:1rem;height:1rem}.ls-avatar--md{width:1.25rem;height:1.25rem}.ls-avatar--opt{width:1.75rem;height:1.75rem}
.ls-check{color:rgb(var(--lemon-primary-rgb,var(--c-primary,112 118 0)));flex-shrink:0}
.ls-chev{color:rgb(var(--lemon-text-muted-rgb,var(--c-on-surface-variant,124 132 146)));transition:transform 150ms;flex-shrink:0;display:inline-flex;align-items:center}.ls-chev--open{transform:rotate(180deg)}
.ls-bd{position:fixed;inset:0;z-index:60}
.ls-panel{position:absolute;z-index:70;border-radius:1rem;padding:.375rem;display:flex;flex-direction:column;gap:.25rem;max-width:calc(100vw - 1.5rem);max-height:20rem;background:rgb(var(--lemon-tile-rgb,var(--c-surface-container-lowest,255 255 255)));border:1px solid var(--lemon-tile-border,rgba(15,23,42,.16));box-shadow:var(--lemon-panel-shadow,0 12px 32px -6px rgba(15,23,42,.22));contain:layout style paint}
:where(.ls-panel){width:18rem}.ls-panel--down{top:calc(100% + .375rem)}.ls-panel--up{bottom:calc(100% + .375rem)}.ls-panel--left{left:0}.ls-panel--right{right:0}
.ls-swrap{flex:none;padding:.125rem .25rem .25rem;border-bottom:1px solid var(--lemon-tile-border,rgba(15,23,42,.12))}
.ls-sbox{display:flex;align-items:center;gap:.375rem;padding:.375rem .625rem;border-radius:.75rem;background:rgb(var(--lemon-control-rgb,var(--c-surface-container-low,248 250 252)));border:1px solid var(--lemon-control-border,rgba(15,23,42,.14))}
.ls-sbox:focus-within{border-color:rgb(var(--lemon-primary-rgb,var(--c-primary,112 118 0))/.55)}
.ls-sinput{width:100%;background:transparent;border:0;font-size:12px;color:rgb(var(--lemon-text-main-rgb,var(--c-on-surface,56 58 66)));outline:none}
.ls-sinput::placeholder{color:rgb(var(--lemon-text-muted-rgb,var(--c-on-surface-variant,124 132 146)))}
.ls-list{display:flex;flex-direction:column;gap:.125rem;flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;will-change:scroll-position;contain:layout style paint;padding-right:.125rem}
.ls-opt{width:100%;text-align:left;padding:.45rem .625rem;border-radius:.75rem;border:1px solid transparent;background:transparent;color:rgb(var(--lemon-text-secondary-rgb,var(--c-on-surface-variant,92 99 112)));display:flex;align-items:center;justify-content:space-between;gap:.625rem;cursor:pointer;contain:layout style}
.ls-opt:hover,.ls-opt--hi{background:rgb(var(--lemon-control-hover-rgb,var(--c-surface-container-low,241 245 249)));color:rgb(var(--lemon-text-main-rgb,var(--c-on-surface,56 58 66)))}
.ls-opt--sel{background:var(--lemon-primary-bg,rgb(var(--c-primary-container,242 214 117)/.35));border-color:var(--lemon-primary-border,rgb(var(--c-primary,112 118 0)/.35));color:rgb(var(--lemon-text-main-rgb,var(--c-on-surface,56 58 66)));font-weight:700}
.ls-oleft{display:flex;align-items:center;gap:.5rem;min-width:0}
.ls-oibox{width:1.75rem;height:1.75rem;border-radius:.625rem;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:rgb(var(--lemon-tile-muted-rgb,var(--c-surface-container-high,226 232 240)))}
.ls-otxt{display:flex;flex-direction:column;min-width:0}
.ls-olbl{font-size:12px;line-height:1.3}
.ls-osub{font-size:10px;line-height:1.25;color:rgb(var(--lemon-text-muted-rgb,var(--c-on-surface-variant,124 132 146)))}
.ls-oright{gap:.375rem}
.ls-badge{padding:1px 6px;border-radius:9999px;font-size:10px;font-weight:700;flex-shrink:0}
.ls-empty{padding:.875rem .75rem;text-align:center;font-size:12px;font-style:italic;color:rgb(var(--lemon-text-muted-rgb,var(--c-on-surface-variant,124 132 146)))}
.ls-foot{padding-top:.25rem;margin-top:.125rem;border-top:1px solid var(--lemon-tile-border,rgba(15,23,42,.12))}
.ls-fbtn{width:100%;padding:.375rem .625rem;border-radius:.75rem;border:0;background:transparent;color:rgb(var(--lemon-primary-rgb,var(--c-primary,112 118 0)));font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:.375rem;cursor:pointer}
.ls-fbtn:hover{background:rgb(var(--lemon-control-hover-rgb,var(--c-surface-container-low,241 245 249)))}`,
  ],
  template: `
    <div class="ls-root" (keydown)="onRootKeydown($event)">
      <!-- Trigger Button -->
      <button
        #triggerBtn
        type="button"
        (click)="toggle($event)"
        class="ls-trig"
        [class]="resolvedTriggerClass()"
        [attr.aria-expanded]="isOpen()"
        [attr.aria-label]="ariaLabel()"
        aria-haspopup="listbox"
      >
        <div class="ls-main">
          @if (prefixLabel()) {
            <span class="ls-pfx">{{ prefixLabel() }}</span>
          }

          @if (selectedOption(); as active) {
            @if (active.avatarIcon || active.imageUrl) {
              <lemon-actor-avatar
                class="ls-avatar"
                [class.ls-avatar--sm]="compact()"
                [class.ls-avatar--md]="!compact()"
                [avatar]="active.avatarIcon || 'alexey'"
                [imageUrl]="active.imageUrl"
                [heroesBaseUrl]="heroesBaseUrl()"
                [displayName]="active.label"
                containerClass="w-full h-full rounded-full"
              />
            } @else if (active.emoji) {
              <span class="text-sm leading-none flex-shrink-0">{{ active.emoji }}</span>
            } @else if (active.materialIcon) {
              <span
                class="material-symbols-rounded flex-shrink-0"
                [class]="(compact() ? 'text-sm ' : 'text-base ') + getIconToneClass(active.tone)"
              >
                {{ active.materialIcon }}
              </span>
            }

            <span
              class="ls-lbl"
              [class]="compact() ? 'font-semibold' : 'font-bold'"
            >
              {{ active.label }}
            </span>

            @if (active.badge !== undefined && active.badge !== null && active.badge !== '') {
              <span class="ls-badge" [class]="getBadgeToneClass(active.tone)">
                {{ active.badge }}
              </span>
            }
          } @else {
            @if (placeholderIcon()) {
              <span
                class="material-symbols-rounded flex-shrink-0"
                [class]="compact() ? 'text-sm' : 'text-base'"
              >
                {{ placeholderIcon() }}
              </span>
            }
            <span class="ls-ph">{{ placeholder() }}</span>
          }
        </div>

        <div class="ls-ctrls">
          @if (showClearButton()) {
            <span
              role="button"
              tabindex="0"
              (click)="clearSelection($event)"
              (keydown.enter)="clearSelection($event)"
              class="ls-clr"
              title="Сбросить выбор"
              aria-label="Сбросить выбор"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </span>
          }

          <span class="ls-chev" [class.ls-chev--open]="isOpen()">
            <svg
              [attr.width]="compact() ? 14 : 16"
              [attr.height]="compact() ? 14 : 16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 8l4 4 4-4" />
            </svg>
          </span>
        </div>
      </button>

      <!-- Click-outside Backdrop & Floating Dropdown Panel -->
      @if (isOpen()) {
        <div class="ls-bd" (click)="close()" aria-hidden="true"></div>

        <div
          #panelEl
          role="listbox"
          [attr.aria-label]="ariaLabel()"
          class="ls-panel"
          [class]="panelClass()"
          [style.max-height.px]="panelMaxHeightPx()"
          (click)="$event.stopPropagation()"
        >
          @if (searchable()) {
            <div class="ls-swrap">
              <div class="ls-sbox">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  class="shrink-0 opacity-65"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="5.5" />
                  <path stroke-linecap="round" d="M13.5 13.5L17 17" />
                </svg>
                <input
                  #searchInput
                  type="text"
                  [value]="searchQuery()"
                  (input)="onSearchInput($event)"
                  [placeholder]="searchPlaceholder()"
                  class="ls-sinput"
                />
                @if (searchQuery()) {
                  <button
                    type="button"
                    (click)="onSearchChange('')"
                    class="ls-clr cursor-pointer border-0 bg-transparent p-0"
                    aria-label="Очистить поиск"
                  >
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </button>
                }
              </div>
            </div>
          }

          <div #listEl class="ls-list">
            @for (opt of filteredOptions(); track trackOption($index, opt); let idx = $index) {
              <button
                type="button"
                role="option"
                [attr.aria-selected]="isSelected(opt)"
                (click)="selectOption(opt)"
                class="ls-opt"
                [class.ls-opt--sel]="isSelected(opt)"
                [class.ls-opt--hi]="keyboardNavActive() && highlightedIndex() === idx && !isSelected(opt)"
              >
                <div class="ls-oleft">
                  @if (opt.avatarIcon || opt.imageUrl) {
                    <lemon-actor-avatar
                      class="ls-avatar ls-avatar--opt"
                      [avatar]="opt.avatarIcon || 'alexey'"
                      [imageUrl]="opt.imageUrl"
                      [heroesBaseUrl]="heroesBaseUrl()"
                      [displayName]="opt.label"
                      containerClass="w-full h-full rounded-full"
                    />
                  } @else if (opt.emoji) {
                    <span class="ls-oibox text-sm">{{ opt.emoji }}</span>
                  } @else if (opt.materialIcon) {
                    <span class="ls-oibox">
                      <span class="material-symbols-rounded text-base" [class]="getIconToneClass(opt.tone)">
                        {{ opt.materialIcon }}
                      </span>
                    </span>
                  }

                  <div class="ls-otxt">
                    <span class="ls-olbl">{{ opt.label }}</span>
                    @if (opt.subtitle) {
                      <span class="ls-osub">{{ opt.subtitle }}</span>
                    }
                  </div>
                </div>

                <div class="ls-oright">
                  @if (opt.badge !== undefined && opt.badge !== null && opt.badge !== '') {
                    <span class="ls-badge" [class]="getBadgeToneClass(opt.tone)">
                      {{ opt.badge }}
                    </span>
                  }
                  @if (isSelected(opt)) {
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.2"
                      class="ls-check"
                      aria-hidden="true"
                    >
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3.5 8.5l3 3 6-6.5" />
                    </svg>
                  }
                </div>
              </button>
            } @empty {
              <div class="ls-empty">Ничего не найдено</div>
            }
          </div>

          @if (footerActionLabel()) {
            <div class="ls-foot">
              <button type="button" (click)="triggerFooterAction()" class="ls-fbtn">
                @if (footerActionIcon()) {
                  <span class="material-symbols-rounded text-sm">{{ footerActionIcon() }}</span>
                }
                <span>{{ footerActionLabel() }}</span>
              </button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class CloudThemedSelectComponent<T = string | null> {
  readonly options = input.required<CloudSelectOption<T>[]>();
  readonly value = input<T | null>(null);
  readonly placeholder = input<string>('Выбрать...');
  readonly placeholderIcon = input<string>('');
  readonly prefixLabel = input<string>('');
  readonly searchable = input<boolean>(false);
  readonly searchPlaceholder = input<string>('Поиск...');
  readonly placement = input<'down' | 'up'>('down');
  readonly align = input<'left' | 'right'>('left');
  readonly clearable = input<boolean>(false);
  readonly clearValue = input<T | null>(null);
  readonly panelWidthClass = input<string>('w-72');
  readonly triggerClass = input<string>('');
  readonly ariaLabel = input<string>('Выбрать значение');
  readonly compact = input<boolean>(false);
  readonly highlightActive = input<boolean>(false);
  readonly footerActionLabel = input<string>('');
  readonly footerActionIcon = input<string>('');
  readonly heroesBaseUrl = input<string | null>(null);

  readonly valueChange = output<T>();
  readonly footerAction = output<void>();

  private readonly doc = inject(DOCUMENT);
  private readonly ngZone = inject(NgZone);
  private readonly hostEl = inject(ElementRef<HTMLElement>);
  private readonly searchInputEl = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly triggerBtnEl = viewChild<ElementRef<HTMLButtonElement>>('triggerBtn');
  private readonly listEl = viewChild<ElementRef<HTMLElement>>('listEl');

  readonly isOpen = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly highlightedIndex = signal<number>(0);
  readonly keyboardNavActive = signal<boolean>(false);
  readonly effectivePlacement = signal<'down' | 'up' | null>(null);
  readonly effectiveAlign = signal<'left' | 'right' | null>(null);
  readonly panelMaxHeightPx = signal<number | null>(null);

  private readonly indexedOptions = computed(() =>
    this.options().map((opt) => ({
      opt,
      searchKey: opt.subtitle ? `${opt.label} ${opt.subtitle}`.toLowerCase() : opt.label.toLowerCase(),
    })),
  );

  readonly selectedOption = computed<CloudSelectOption<T> | null>(() => {
    const cur = this.value();
    return this.options().find((o) => o.value === cur) ?? null;
  });

  readonly filteredOptions = computed<CloudSelectOption<T>[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.indexedOptions();
    if (!q) return this.options();
    const matches: CloudSelectOption<T>[] = [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].searchKey.includes(q)) {
        matches.push(list[i].opt);
      }
    }
    return matches;
  });

  readonly showClearButton = computed<boolean>(() => {
    if (!this.clearable()) return false;
    return this.value() !== this.clearValue();
  });

  readonly panelPositionClass = computed<string>(() => {
    const dir = this.effectivePlacement() ?? this.placement();
    const horz = this.effectiveAlign() ?? this.align();
    const vertical = dir === 'up' ? 'ls-panel--up' : 'ls-panel--down';
    const horizontal = horz === 'right' ? 'ls-panel--right' : 'ls-panel--left';
    return `${vertical} ${horizontal}`;
  });

  readonly panelClass = computed<string>(
    () => `${this.panelPositionClass()} ${this.panelWidthClass()}`,
  );

  readonly resolvedTriggerClass = computed<string>(() => {
    const custom = this.triggerClass();
    if (custom) return custom;
    const size = this.compact() ? 'ls-trig--sm' : 'ls-trig--md';
    const active = this.highlightActive() && this.value() !== this.clearValue();
    return active ? `${size} ls-trig--on` : size;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.isOpen()) return;
      this.ngZone.runOutsideAngular(() => {
        const onDocClick = (event: MouseEvent) => {
          if (!this.hostEl.nativeElement.contains(event.target as Node | null)) {
            this.ngZone.run(() => this.close());
          }
        };
        const onDocKeydown = (event: KeyboardEvent) => {
          if (event.key === 'Escape') {
            this.ngZone.run(() => {
              this.close();
              this.triggerBtnEl()?.nativeElement.focus({ preventScroll: true });
            });
          }
        };
        const onViewportChange = () => {
          this.ngZone.run(() => this.recomputePanelBounds());
        };
        const vv = typeof window !== 'undefined' ? window.visualViewport : null;
        this.doc.addEventListener('click', onDocClick);
        this.doc.addEventListener('keydown', onDocKeydown);
        window?.addEventListener('resize', onViewportChange);
        vv?.addEventListener('resize', onViewportChange);
        onCleanup(() => {
          this.doc.removeEventListener('click', onDocClick);
          this.doc.removeEventListener('keydown', onDocKeydown);
          window?.removeEventListener('resize', onViewportChange);
          vv?.removeEventListener('resize', onViewportChange);
        });
      });
    });
  }

  onRootKeydown(event: KeyboardEvent): void {
    if (!this.isOpen()) return;
    const opts = this.filteredOptions();
    if (opts.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.keyboardNavActive.set(true);
      const next = (this.highlightedIndex() + 1) % opts.length;
      this.highlightedIndex.set(next);
      this.scrollHighlightedIntoView(next);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.keyboardNavActive.set(true);
      const prev = (this.highlightedIndex() - 1 + opts.length) % opts.length;
      this.highlightedIndex.set(prev);
      this.scrollHighlightedIntoView(prev);
    } else if (event.key === 'Enter') {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT') {
        event.preventDefault();
        const opt = opts[this.highlightedIndex()];
        if (opt) this.selectOption(opt);
      }
    }
  }

  toggle(event?: MouseEvent): void {
    event?.stopPropagation();
    const next = !this.isOpen();
    if (next) {
      this.recomputePanelBounds();
    }
    this.isOpen.set(next);
    if (next) {
      this.searchQuery.set('');
      this.keyboardNavActive.set(false);
      const selectedIdx = this.options().findIndex((o) => o.value === this.value());
      this.highlightedIndex.set(selectedIdx >= 0 ? selectedIdx : 0);
      this.ngZone.runOutsideAngular(() => {
        requestAnimationFrame(() => {
          this.ngZone.run(() => this.recomputePanelBounds());
          if (this.searchable()) {
            this.searchInputEl()?.nativeElement.focus({ preventScroll: true });
          }
          if (selectedIdx >= 0) {
            this.scrollHighlightedIntoView(selectedIdx);
          }
        });
      });
    } else {
      this.panelMaxHeightPx.set(null);
      this.effectivePlacement.set(null);
      this.effectiveAlign.set(null);
    }
  }

  close(): void {
    this.isOpen.set(false);
    this.searchQuery.set('');
    this.keyboardNavActive.set(false);
    this.panelMaxHeightPx.set(null);
    this.effectivePlacement.set(null);
    this.effectiveAlign.set(null);
  }

  private recomputePanelBounds(): void {
    if (typeof window === 'undefined') return;
    const btn = this.triggerBtnEl()?.nativeElement;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vv = window.visualViewport;
    const vpTop = vv?.offsetTop ?? 0;
    const vpHeight = vv?.height ?? window.innerHeight;
    const vpBottom = vpTop + vpHeight;
    const vpWidth = vv?.width ?? window.innerWidth;

    const spaceAbove = Math.max(0, rect.top - vpTop - 14);
    const spaceBelow = Math.max(0, vpBottom - rect.bottom - 14);
    let dir = this.placement();
    if (dir === 'up' && spaceAbove < 140 && spaceBelow > spaceAbove + 30) {
      dir = 'down';
    } else if (dir === 'down' && spaceBelow < 140 && spaceAbove > spaceBelow + 30) {
      dir = 'up';
    }
    const available = dir === 'up' ? spaceAbove : spaceBelow;
    this.effectivePlacement.set(dir);
    this.panelMaxHeightPx.set(Math.max(110, Math.min(320, Math.floor(available))));

    const estPanelWidth = Math.min(288, vpWidth - 24);
    let align = this.align();
    if (align === 'left' && rect.left + estPanelWidth > vpWidth - 12 && rect.right - estPanelWidth >= 12) {
      align = 'right';
    } else if (align === 'right' && rect.right - estPanelWidth < 12 && rect.left + estPanelWidth <= vpWidth - 12) {
      align = 'left';
    }
    this.effectiveAlign.set(align);
  }

  onSearchInput(event: Event): void {
    this.onSearchChange((event.target as HTMLInputElement).value);
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.highlightedIndex.set(0);
    this.keyboardNavActive.set(false);
  }

  private scrollHighlightedIntoView(index: number): void {
    const list = this.listEl()?.nativeElement;
    if (!list) return;
    const item = list.children[index] as HTMLElement | undefined;
    if (!item) return;
    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.offsetHeight;
    if (itemTop < list.scrollTop) {
      list.scrollTop = itemTop;
    } else if (itemBottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, itemBottom - list.clientHeight);
    }
  }

  selectOption(opt: CloudSelectOption<T>): void {
    this.valueChange.emit(opt.value);
    this.close();
  }

  clearSelection(event: Event): void {
    event.stopPropagation();
    this.valueChange.emit(this.clearValue() as T);
    this.close();
  }

  triggerFooterAction(): void {
    this.close();
    this.footerAction.emit();
  }

  isSelected(opt: CloudSelectOption<T>): boolean {
    return opt.value === this.value();
  }

  trackOption(index: number, opt: CloudSelectOption<T>): string {
    return opt.value === null || opt.value === undefined
      ? `__null_${index}`
      : String(opt.value);
  }

  getIconToneClass(tone?: CloudSelectTone): string {
    switch (tone) {
      case 'amber':
        return 'text-amber-600 dark:text-amber-300';
      case 'emerald':
        return 'text-emerald-600 dark:text-emerald-300';
      case 'indigo':
        return 'text-indigo-600 dark:text-indigo-300';
      case 'violet':
        return 'text-violet-600 dark:text-violet-300';
      case 'rose':
        return 'text-rose-600 dark:text-rose-300';
      default:
        return 'text-primary';
    }
  }

  getBadgeToneClass(tone?: CloudSelectTone): string {
    switch (tone) {
      case 'amber':
        return 'bg-amber-400/20 text-amber-800 dark:text-amber-200';
      case 'emerald':
        return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
      case 'indigo':
        return 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200';
      case 'violet':
        return 'bg-violet-500/15 text-violet-800 dark:text-violet-200';
      case 'rose':
        return 'bg-rose-500/15 text-rose-800 dark:text-rose-200';
      default:
        return 'bg-tile-muted text-text-secondary';
    }
  }
}
