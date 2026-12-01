import { InjectionToken, Provider } from '@angular/core';

/** Optional base URL of the Lemon Heroes web/assets host (e.g. http://localhost:4250). */
export const LEMON_HEROES_WEB_URL = new InjectionToken<string>('LEMON_HEROES_WEB_URL');

/** Provides the base URL used to resolve relative `/avatars/...` hero image paths. */
export function provideLemonHeroesAssets(heroesWebUrl: string): Provider {
  return { provide: LEMON_HEROES_WEB_URL, useValue: heroesWebUrl };
}
