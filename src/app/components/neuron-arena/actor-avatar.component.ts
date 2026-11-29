import { ChangeDetectionStrategy, Component, Input, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ACTOR_AVATARS_PART_1 } from './actor-avatars-1.svg';
import { ACTOR_AVATARS_PART_2, DEFAULT_ACTOR_AVATAR_SVG } from './actor-avatars-2.svg';

const ALL_AVATARS: Record<string, string> = {
  ...ACTOR_AVATARS_PART_1,
  ...ACTOR_AVATARS_PART_2,
};

const SANITIZED_AVATAR_CACHE = new Map<string, SafeHtml>();

/** Global registry mapping actor IDs / avatarIcon keys to real PNG/JPG image URLs. */
const REAL_AVATAR_REGISTRY = new Map<string, string>([
  ['alisa', '/avatars/alisa.png'],
  ['actor-alisa', '/avatars/alisa.png'],
]);

const IMAGE_SOURCE_RE = /^(?:\/|https?:\/\/|data:image\/|blob:)|\.(?:png|jpe?g|webp|gif|avif)(?:[?#].*)?$/i;

export function registerRealActorAvatar(keyOrId?: string | null, imageUrl?: string | null): void {
  const key = keyOrId?.trim();
  const url = imageUrl?.trim();
  if (!key) return;
  if (url) {
    REAL_AVATAR_REGISTRY.set(key, url);
  } else {
    REAL_AVATAR_REGISTRY.delete(key);
  }
}

@Component({
  selector: 'app-actor-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: inline-flex;
        flex-shrink: 0;
      }
      .avatar-box {
        contain: layout style paint;
      }
    `,
  ],
  template: `
    <div
      class="avatar-box relative inline-flex items-center justify-center overflow-hidden select-none flex-shrink-0"
      [class]="containerClass"
    >
      @if (resolvedImageUrl; as imgUrl) {
        <img
          [src]="imgUrl"
          [alt]="avatar || 'avatar'"
          class="w-full h-full object-cover block pointer-events-none"
          loading="lazy"
          (error)="onImageError(imgUrl)"
        />
      } @else {
        <div class="w-full h-full" [innerHTML]="safeSvg"></div>
      }
    </div>
  `,
})
export class ActorAvatarComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly failedSrc = signal<string | null>(null);

  @Input() avatar = 'alexey';
  @Input() imageUrl?: string | null;
  @Input() containerClass = 'w-12 h-12 rounded-2xl shadow-xs';

  get resolvedImageUrl(): string | null {
    const explicit = this.imageUrl?.trim();
    const rawAvatar = this.avatar?.trim();
    const candidate =
      (explicit && explicit) ||
      (rawAvatar && IMAGE_SOURCE_RE.test(rawAvatar) ? rawAvatar : undefined) ||
      (rawAvatar ? REAL_AVATAR_REGISTRY.get(rawAvatar) : undefined) ||
      null;

    if (!candidate || candidate === this.failedSrc()) {
      return null;
    }
    return candidate;
  }

  onImageError(src: string): void {
    this.failedSrc.set(src);
  }

  get safeSvg(): SafeHtml {
    const key = this.avatar || 'alexey';
    const cached = SANITIZED_AVATAR_CACHE.get(key);
    if (cached) {
      return cached;
    }
    const inner = ALL_AVATARS[key] ?? DEFAULT_ACTOR_AVATAR_SVG;
    const svg = `<svg viewBox="0 0 100 100" class="w-full h-full block pointer-events-none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${key}">${inner}</svg>`;
    const sanitized = this.sanitizer.bypassSecurityTrustHtml(svg);
    SANITIZED_AVATAR_CACHE.set(key, sanitized);
    return sanitized;
  }
}
