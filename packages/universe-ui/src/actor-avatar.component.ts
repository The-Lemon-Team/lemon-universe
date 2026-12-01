import { ChangeDetectionStrategy, Component, Input, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  buildHeroAvatarSvgMarkup,
  registerRealHeroAvatar,
  resolveHeroAvatarImageUrl,
} from '@lemon/heroes-sdk';
import { LEMON_HEROES_WEB_URL } from './tokens';

const SANITIZED_AVATAR_CACHE = new Map<string, SafeHtml>();

export function registerRealActorAvatar(keyOrId?: string | null, imageUrl?: string | null): void {
  registerRealHeroAvatar(keyOrId, imageUrl);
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
    <div class="lemon-avatar-box" [class]="containerClass">
      @if (resolvedImageUrl; as imgUrl) {
        <img
          [src]="imgUrl"
          [alt]="displayName || avatar || 'avatar'"
          class="lemon-avatar-img"
          loading="lazy"
          (error)="onImageError(imgUrl)"
        />
      } @else {
        <div class="lemon-avatar-svg" [innerHTML]="safeSvg"></div>
      }
    </div>
  `,
})
export class ActorAvatarComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly injectedHeroesWebUrl = inject(LEMON_HEROES_WEB_URL, { optional: true });
  private readonly failedSrcs = signal<ReadonlySet<string>>(new Set());

  @Input() avatar: string | null | undefined = 'alexey';
  @Input() imageUrl?: string | null;
  @Input() heroesBaseUrl?: string | null;
  @Input() displayName?: string | null;
  @Input() containerClass = 'w-12 h-12 rounded-2xl shadow-xs';

  get resolvedImageUrl(): string | null {
    const rawAvatar = this.avatar?.trim() || undefined;
    const candidate = resolveHeroAvatarImageUrl({
      imageUrl: this.imageUrl,
      avatar: rawAvatar,
      heroesBaseUrl: this.heroesBaseUrl ?? this.injectedHeroesWebUrl ?? undefined,
    });

    if (!candidate || this.failedSrcs().has(candidate)) {
      return null;
    }
    return candidate;
  }

  onImageError(src: string): void {
    this.failedSrcs.update((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }

  get safeSvg(): SafeHtml {
    const raw = this.avatar?.trim() || 'alexey';
    const key = raw.startsWith('actor-') ? raw.slice('actor-'.length) : raw;
    const cached = SANITIZED_AVATAR_CACHE.get(key);
    if (cached) {
      return cached;
    }
    const svg = buildHeroAvatarSvgMarkup(key);
    const sanitized = this.sanitizer.bypassSecurityTrustHtml(svg);
    SANITIZED_AVATAR_CACHE.set(key, sanitized);
    return sanitized;
  }
}
