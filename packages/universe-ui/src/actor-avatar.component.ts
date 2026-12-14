import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  buildHeroAvatarSvgMarkup,
  HeroAvatarRegistryEntry,
  registerRealHeroAvatar,
  registerRealHeroAvatars,
  resolveHeroAvatarImageUrl,
  subscribeRealHeroAvatars,
} from '@lemon/heroes-sdk';
import { LEMON_HEROES_WEB_URL } from './tokens';

const SANITIZED_AVATAR_CACHE = new Map<string, SafeHtml>();
const FAILED_AVATAR_SRCS = new Set<string>();
const failedSrcVersion = signal(0);
const realAvatarVersion = signal(0);
subscribeRealHeroAvatars(() => realAvatarVersion.update((v) => v + 1));

export function registerRealActorAvatar(keyOrId?: string | null, imageUrl?: string | null): void {
  registerRealHeroAvatar(keyOrId, imageUrl);
}

export function registerRealActorAvatars(entries: ReadonlyArray<HeroAvatarRegistryEntry>): void {
  registerRealHeroAvatars(entries);
}

@Component({
  selector: 'lemon-actor-avatar, app-actor-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: inline-flex;
        flex-shrink: 0;
      }
      .lemon-avatar-box {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        user-select: none;
        flex-shrink: 0;
        contain: layout style paint;
      }
      .lemon-avatar-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        pointer-events: none;
      }
      .lemon-avatar-svg {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
  template: `
    <div class="lemon-avatar-box" [class]="containerClass()">
      @if (resolvedImageUrl(); as imgUrl) {
        <img
          [src]="imgUrl"
          [alt]="displayName() || avatar() || 'avatar'"
          class="lemon-avatar-img"
          loading="lazy"
          decoding="async"
          (error)="onImageError(imgUrl)"
        />
      } @else {
        <div class="lemon-avatar-svg" [innerHTML]="safeSvg()"></div>
      }
    </div>
  `,
})
export class ActorAvatarComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly injectedHeroesWebUrl = inject(LEMON_HEROES_WEB_URL, { optional: true });

  readonly avatar = input<string | null | undefined>('alexey');
  readonly imageUrl = input<string | null | undefined>(undefined);
  readonly heroesBaseUrl = input<string | null | undefined>(undefined);
  readonly displayName = input<string | null | undefined>(undefined);
  readonly containerClass = input<string>('w-12 h-12 rounded-2xl shadow-xs');

  readonly resolvedImageUrl = computed<string | null>(() => {
    failedSrcVersion();
    realAvatarVersion();
    const rawAvatar = this.avatar()?.trim() || undefined;
    const candidate = resolveHeroAvatarImageUrl({
      imageUrl: this.imageUrl(),
      avatar: rawAvatar,
      heroesBaseUrl: this.heroesBaseUrl() ?? this.injectedHeroesWebUrl ?? undefined,
    });

    if (!candidate || FAILED_AVATAR_SRCS.has(candidate)) {
      return null;
    }
    return candidate;
  });

  readonly safeSvg = computed<SafeHtml>(() => {
    const raw = this.avatar()?.trim() || 'alexey';
    const key = raw.startsWith('actor-') ? raw.slice('actor-'.length) : raw;
    const cached = SANITIZED_AVATAR_CACHE.get(key);
    if (cached) {
      return cached;
    }
    const svg = buildHeroAvatarSvgMarkup(key);
    const sanitized = this.sanitizer.bypassSecurityTrustHtml(svg);
    SANITIZED_AVATAR_CACHE.set(key, sanitized);
    return sanitized;
  });

  onImageError(src: string): void {
    if (FAILED_AVATAR_SRCS.has(src)) return;
    FAILED_AVATAR_SRCS.add(src);
    failedSrcVersion.update((v) => v + 1);
  }
}
