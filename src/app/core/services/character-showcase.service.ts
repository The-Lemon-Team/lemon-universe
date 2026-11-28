import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CharacterShowcaseAsset,
  CharacterShowcasePayload,
  CharacterViewNote,
  CreateCharacterViewRequest,
  CreateShowcaseAssetRequest,
} from '../models/showcase.models';
import { ProfileService } from './profile.service';

@Injectable({ providedIn: 'root' })
export class CharacterShowcaseService {
  private readonly http = inject(HttpClient);
  private readonly profile = inject(ProfileService);
  private readonly base = `${environment.apiUrl}/actors`;

  readonly showcase = signal<CharacterShowcasePayload | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly submitting = signal<boolean>(false);

  private authHeaders(): HttpHeaders {
    const pid = this.profile.currentProfileId;
    return pid ? new HttpHeaders({ 'x-profile-id': pid }) : new HttpHeaders();
  }

  async loadShowcase(
    actorIdOrHandle: string,
    opts?: { includeSeasons?: boolean; vectorTag?: string },
  ): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      let params = new HttpParams();
      if (opts?.includeSeasons) params = params.set('includeSeasons', 'true');
      if (opts?.vectorTag) params = params.set('vectorTag', opts.vectorTag);

      const data = await firstValueFrom(
        this.http.get<CharacterShowcasePayload>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase`,
          { params, headers: this.authHeaders() },
        ),
      );
      this.showcase.set(data);
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Не удалось загрузить витрину персонажа.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  async addAsset(
    actorIdOrHandle: string,
    payload: CreateShowcaseAssetRequest,
  ): Promise<CharacterShowcaseAsset> {
    this.submitting.set(true);
    try {
      const created = await firstValueFrom(
        this.http.post<CharacterShowcaseAsset>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets`,
          payload,
          { headers: this.authHeaders() },
        ),
      );
      await this.loadShowcase(actorIdOrHandle, { includeSeasons: true });
      return created;
    } finally {
      this.submitting.set(false);
    }
  }

  async toggleFeatured(
    actorIdOrHandle: string,
    asset: CharacterShowcaseAsset,
  ): Promise<void> {
    if (asset.source !== 'SHOWCASE_DB') return;
    await firstValueFrom(
      this.http.patch<CharacterShowcaseAsset>(
        `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets/${encodeURIComponent(asset.id)}`,
        { isFeatured: !asset.isFeatured },
        { headers: this.authHeaders() },
      ),
    );
    await this.loadShowcase(actorIdOrHandle);
  }

  async deleteAsset(actorIdOrHandle: string, assetId: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<{ deleted: boolean }>(
        `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets/${encodeURIComponent(assetId)}`,
        { headers: this.authHeaders() },
      ),
    );
    await this.loadShowcase(actorIdOrHandle);
  }

  async publishViewNote(
    actorIdOrHandle: string,
    payload: CreateCharacterViewRequest,
  ): Promise<{ note: CharacterViewNote; seasonsSync: { synced: boolean; feedSlug: string } }> {
    this.submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ note: CharacterViewNote; seasonsSync: { synced: boolean; feedSlug: string } }>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/views`,
          payload,
          { headers: this.authHeaders() },
        ),
      );
      await this.loadShowcase(actorIdOrHandle, { includeSeasons: true });
      return res;
    } finally {
      this.submitting.set(false);
    }
  }
}
