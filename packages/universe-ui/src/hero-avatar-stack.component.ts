import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ActorAvatarComponent } from './actor-avatar.component';

export interface HeroAvatarStackItem {
  id?: string;
  avatarIcon?: string | null;
  imageUrl?: string | null;
  displayName: string;
  subtitle?: string | null;
  towerElement?: string | null;
}

const TOWER_ACCENT_BORDERS: Record<string, string> = {
  WATER: 'rgba(56, 189, 248, 0.72)',
  FIRE: 'rgba(245, 158, 11, 0.75)',
  AIR: 'rgba(34, 211, 238, 0.72)',
  EARTH: 'rgba(16, 185, 129, 0.72)',
  GENESIS: 'rgba(129, 140, 248, 0.75)',
};

@Component({
  selector: 'lemon-hero-avatar-stack',
  standalone: true,
  imports: [ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
      }
      .lemon-avatar-stack {
        display: inline-flex;
        align-items: center;
        overflow: visible;
      }
      .lemon-stack-item {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 9999px;
        border: 1.5px solid rgb(var(--lemon-tile-rgb, var(--c-surface-container-lowest, 255 255 255)));
        box-shadow:
          0 0 0 1px var(--stack-ring-color, var(--lemon-tile-border, rgba(15, 23, 42, 0.16))),
          0 1px 2px rgba(0, 0, 0, 0.14);
        background-color: rgb(var(--lemon-tile-subtle-rgb, var(--c-surface-container-low, 241 245 249)));
        overflow: hidden;
        flex-shrink: 0;
        transition:
          transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
          z-index 0ms;
      }
      .lemon-stack-item-btn {
        padding: 0;
        cursor: pointer;
      }
      .lemon-stack-item:hover,
      .lemon-stack-item:focus-visible {
        z-index: 30 !important;
        transform: translateY(-1px) scale(1.08);
        outline: none;
      }
      .lemon-stack--xs .lemon-stack-item {
        width: 20px;
        height: 20px;
      }
      .lemon-stack--xs .lemon-stack-item + .lemon-stack-item {
        margin-inline-start: -6px;
      }
      .lemon-stack--sm .lemon-stack-item {
        width: 26px;
        height: 26px;
      }
      .lemon-stack--sm .lemon-stack-item + .lemon-stack-item {
        margin-inline-start: -8px;
      }
      .lemon-stack--md .lemon-stack-item {
        width: 32px;
        height: 32px;
      }
      .lemon-stack--md .lemon-stack-item + .lemon-stack-item {
        margin-inline-start: -9px;
      }
      .lemon-stack-overflow {
        width: auto !important;
        min-width: 24px;
        padding-inline: 6px;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10px;
        font-weight: 700;
        color: rgb(var(--lemon-text-secondary-rgb, var(--c-on-surface-variant, 92 99 112)));
        background-color: rgb(var(--lemon-tile-muted-rgb, var(--c-surface-container-high, 226 232 240)));
      }
      .lemon-stack--xs .lemon-stack-overflow {
        min-width: 20px;
        padding-inline: 4px;
        font-size: 9px;
      }
      .lemon-stack-empty {
        display: inline-flex;
        align-items: center;
        border-radius: 9999px;
        border: 1px dashed var(--lemon-tile-border, rgba(15, 23, 42, 0.2));
        padding: 2px 8px;
        font-size: 10px;
        color: rgb(var(--lemon-text-muted-rgb, var(--c-outline, 124 132 146)));
      }
    `,
  ],
  template: `
    @if (heroes().length > 0) {
      <div
        class="lemon-avatar-stack"
        [class.lemon-stack--xs]="size() === 'xs'"
        [class.lemon-stack--sm]="size() === 'sm'"
        [class.lemon-stack--md]="size() === 'md'"
      >
        @for (hero of visibleHeroes(); track hero.id || hero.displayName + '-' + $index; let idx = $index) {
          @if (interactive()) {
            <button
              type="button"
              class="lemon-stack-item lemon-stack-item-btn"
              [style.z-index]="idx + 1"
              [style.--stack-ring-color]="ringColor(hero)"
              [title]="itemTitle(hero)"
              [attr.aria-label]="itemTitle(hero)"
              (click)="onHeroClick($event, hero)"
            >
              <lemon-actor-avatar
                [avatar]="hero.avatarIcon || hero.id || 'alexey'"
                [imageUrl]="hero.imageUrl"
                [heroesBaseUrl]="heroesBaseUrl()"
                [displayName]="hero.displayName"
                containerClass="w-full h-full rounded-full"
              />
            </button>
          } @else {
            <span
              class="lemon-stack-item"
              [style.z-index]="idx + 1"
              [style.--stack-ring-color]="ringColor(hero)"
              [title]="itemTitle(hero)"
            >
              <lemon-actor-avatar
                [avatar]="hero.avatarIcon || hero.id || 'alexey'"
                [imageUrl]="hero.imageUrl"
                [heroesBaseUrl]="heroesBaseUrl()"
                [displayName]="hero.displayName"
                containerClass="w-full h-full rounded-full"
              />
            </span>
          }
        }

        @if (overflowHeroes().length > 0) {
          @if (interactive()) {
            <button
              type="button"
              class="lemon-stack-item lemon-stack-item-btn lemon-stack-overflow"
              [style.z-index]="visibleHeroes().length + 1"
              [title]="overflowTitle()"
              [attr.aria-label]="overflowTitle()"
              (click)="onOverflowClick($event)"
            >
              +{{ overflowHeroes().length }}
            </button>
          } @else {
            <span
              class="lemon-stack-item lemon-stack-overflow"
              [style.z-index]="visibleHeroes().length + 1"
              [title]="overflowTitle()"
            >
              +{{ overflowHeroes().length }}
            </span>
          }
        }
      </div>
    } @else if (emptyLabel()) {
      <span class="lemon-stack-empty">{{ emptyLabel() }}</span>
    }
  `,
})
export class HeroAvatarStackComponent {
  readonly heroes = input<HeroAvatarStackItem[]>([]);
  readonly maxVisible = input<number>(4);
  readonly size = input<'xs' | 'sm' | 'md'>('sm');
  readonly heroesBaseUrl = input<string | null>(null);
  readonly interactive = input<boolean>(false);
  readonly emptyLabel = input<string>('');

  readonly heroClicked = output<HeroAvatarStackItem>();
  readonly overflowClicked = output<HeroAvatarStackItem[]>();

  readonly visibleHeroes = computed(() => {
    const cap = Math.max(1, this.maxVisible());
    return this.heroes().slice(0, cap);
  });

  readonly overflowHeroes = computed(() => {
    const cap = Math.max(1, this.maxVisible());
    return this.heroes().slice(cap);
  });

  ringColor(hero: HeroAvatarStackItem): string | null {
    const key = hero.towerElement?.toUpperCase() || '';
    return (key && TOWER_ACCENT_BORDERS[key]) || null;
  }

  itemTitle(hero: HeroAvatarStackItem): string {
    return hero.subtitle ? `${hero.displayName} (${hero.subtitle})` : hero.displayName;
  }

  overflowTitle(): string {
    return this.overflowHeroes()
      .map((h) => this.itemTitle(h))
      .join(', ');
  }

  onHeroClick(event: Event, hero: HeroAvatarStackItem): void {
    event.stopPropagation();
    this.heroClicked.emit(hero);
  }

  onOverflowClick(event: Event): void {
    event.stopPropagation();
    this.overflowClicked.emit(this.overflowHeroes());
  }
}
