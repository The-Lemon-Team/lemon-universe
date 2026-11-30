import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActorSkill } from '../models/flow.models';
import {
  CharacterShowcaseAsset,
  CharacterShowcasePayload,
  CharacterViewNote,
  CreateCharacterViewRequest,
  CreateShowcaseAssetRequest,
  CreateShowcaseAssetsBatchResponse,
  SetCharacterAvatarRequest,
  SetCharacterAvatarResponse,
  UpdateShowcaseAssetRequest,
  UpsertActorSkillRequest,
} from '../models/showcase.models';
import { registerRealActorAvatar } from '../../components/neuron-arena/actor-avatar.component';
import { ApiService } from './api.service';
import { ProfileService } from './profile.service';

const MAX_BATCH_BASE64_BYTES = 10 * 1024 * 1024;

@Injectable({ providedIn: 'root' })
export class CharacterShowcaseService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly profile = inject(ProfileService);
  private readonly base = `${environment.apiUrl}/actors`;

  readonly showcase = signal<CharacterShowcasePayload | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly submitting = signal<boolean>(false);
  readonly deletingAssetId = signal<string | null>(null);
  readonly updatingAssetId = signal<string | null>(null);
  readonly uploadProgress = signal<{ done: number; total: number } | null>(null);
  private activeRequestSeq = 0;

  private authHeaders(): HttpHeaders {
    const pid = this.profile.currentProfileId;
    return pid ? new HttpHeaders({ 'x-profile-id': pid }) : new HttpHeaders();
  }

  clearShowcase(): void {
    this.activeRequestSeq += 1;
    this.showcase.set(null);
    this.error.set(null);
    this.loading.set(false);
  }

  async loadShowcase(
    actorIdOrHandle: string,
    opts?: { includeSeasons?: boolean; vectorTag?: string },
  ): Promise<void> {
    const cleanKey = actorIdOrHandle.trim().toLowerCase();
    const current = this.showcase();
    const isSameActor =
      Boolean(current) &&
      (current!.actor.id.toLowerCase() === cleanKey ||
        current!.actor.handle.toLowerCase() === cleanKey);
    if (!isSameActor) {
      this.showcase.set(null);
    }

    const seq = ++this.activeRequestSeq;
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
      if (seq !== this.activeRequestSeq) return;

      if (data.actor?.avatarImageUrl) {
        registerRealActorAvatar(data.actor.id, data.actor.avatarImageUrl);
        registerRealActorAvatar(data.actor.avatarIcon, data.actor.avatarImageUrl);
      }
      this.showcase.set(data);
    } catch (err) {
      if (seq !== this.activeRequestSeq) return;
      this.error.set(
        err instanceof Error ? err.message : 'Не удалось загрузить витрину персонажа.',
      );
    } finally {
      if (seq === this.activeRequestSeq) {
        this.loading.set(false);
      }
    }
  }

  private async prepareAssetPayload(
    actorIdOrHandle: string,
    item: CreateShowcaseAssetRequest,
  ): Promise<CreateShowcaseAssetRequest> {
    if (!item.file) {
      const { file: _ignored, ...rest } = item;
      return rest;
    }

    const res = await firstValueFrom(
      this.api.uploadMediaFile(item.file, {
        filename: item.filename || item.file.name,
        folderPath: `universe/characters/${actorIdOrHandle}/showcase`,
        caption: item.caption || item.title || item.file.name,
        boardPrivacy: 'PUBLIC',
        tags: ['showcase', `character:${actorIdOrHandle}`, `slot:${item.slot.toLowerCase()}`],
      }),
    );
    const { file: _file, dataBase64: _b64, ...rest } = item;
    return {
      ...rest,
      mediaAssetId: res.attachment.mediaAssetId ?? item.mediaAssetId,
      url: res.attachment.url,
      thumbnailUrl: res.attachment.thumbnailUrl || res.attachment.url,
      filename: res.attachment.filename || item.filename || item.file.name,
      mimeType: res.attachment.mimeType || item.mimeType || item.file.type,
    };
  }

  async addAsset(
    actorIdOrHandle: string,
    payload: CreateShowcaseAssetRequest,
  ): Promise<CharacterShowcaseAsset> {
    this.submitting.set(true);
    try {
      const prepared = await this.prepareAssetPayload(actorIdOrHandle, payload);
      const created = await firstValueFrom(
        this.http.post<CharacterShowcaseAsset>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets`,
          prepared,
          { headers: this.authHeaders() },
        ),
      );
      await this.loadShowcase(actorIdOrHandle, { includeSeasons: true });
      return created;
    } finally {
      this.submitting.set(false);
    }
  }

  async addAssetsBatch(
    actorIdOrHandle: string,
    items: CreateShowcaseAssetRequest[],
  ): Promise<CharacterShowcaseAsset[]> {
    if (items.length === 0) return [];
    if (items.length === 1) {
      return [await this.addAsset(actorIdOrHandle, items[0])];
    }

    this.submitting.set(true);
    this.uploadProgress.set({ done: 0, total: items.length });
    const uploaded: CharacterShowcaseAsset[] = [];

    try {
      const preparedItems: CreateShowcaseAssetRequest[] = [];
      for (const item of items) {
        preparedItems.push(await this.prepareAssetPayload(actorIdOrHandle, item));
      }

      const chunks = this.chunkItemsByPayloadSize(preparedItems);
      for (const chunk of chunks) {
        const res = await firstValueFrom(
          this.http.post<CreateShowcaseAssetsBatchResponse>(
            `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets/batch`,
            { items: chunk },
            { headers: this.authHeaders() },
          ),
        );
        uploaded.push(...(res.assets ?? []));
        this.uploadProgress.set({ done: uploaded.length, total: items.length });
      }
      await this.loadShowcase(actorIdOrHandle, { includeSeasons: true });
      return uploaded;
    } finally {
      this.submitting.set(false);
      this.uploadProgress.set(null);
    }
  }

  private chunkItemsByPayloadSize(items: CreateShowcaseAssetRequest[]): CreateShowcaseAssetRequest[][] {
    const chunks: CreateShowcaseAssetRequest[][] = [];
    let current: CreateShowcaseAssetRequest[] = [];
    let currentBytes = 0;

    for (const item of items) {
      const itemBytes = item.dataBase64 ? item.dataBase64.length : 1024;
      if (current.length > 0 && currentBytes + itemBytes > MAX_BATCH_BASE64_BYTES) {
        chunks.push(current);
        current = [];
        currentBytes = 0;
      }
      current.push(item);
      currentBytes += itemBytes;
    }
    if (current.length > 0) chunks.push(current);
    return chunks;
  }

  async toggleFeatured(
    actorIdOrHandle: string,
    asset: CharacterShowcaseAsset,
  ): Promise<void> {
    if (asset.source !== 'SHOWCASE_DB') return;
    await this.updateAsset(actorIdOrHandle, asset.id, { isFeatured: !asset.isFeatured });
  }

  async updateAsset(
    actorIdOrHandle: string,
    assetId: string,
    payload: UpdateShowcaseAssetRequest,
  ): Promise<CharacterShowcaseAsset> {
    this.updatingAssetId.set(assetId);
    this.submitting.set(true);
    try {
      const updated = await firstValueFrom(
        this.http.patch<CharacterShowcaseAsset>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets/${encodeURIComponent(assetId)}`,
          payload,
          { headers: this.authHeaders() },
        ),
      );
      await this.loadShowcase(actorIdOrHandle);
      return updated;
    } finally {
      this.updatingAssetId.set(null);
      this.submitting.set(false);
    }
  }

  async deleteAsset(actorIdOrHandle: string, assetId: string): Promise<void> {
    this.deletingAssetId.set(assetId);
    this.submitting.set(true);
    try {
      await firstValueFrom(
        this.http.delete<{ deleted: boolean }>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/showcase/assets/${encodeURIComponent(assetId)}`,
          { headers: this.authHeaders() },
        ),
      );
      await this.loadShowcase(actorIdOrHandle);
    } finally {
      this.deletingAssetId.set(null);
      this.submitting.set(false);
    }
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

  async setAvatar(
    actorIdOrHandle: string,
    payload: SetCharacterAvatarRequest,
  ): Promise<SetCharacterAvatarResponse> {
    this.submitting.set(true);
    this.error.set(null);
    try {
      let body: SetCharacterAvatarRequest | FormData = payload;
      if (payload.file) {
        const form = new FormData();
        form.append('file', payload.file, payload.filename || `${actorIdOrHandle}-avatar.webp`);
        if (payload.mimeType) form.append('mimeType', payload.mimeType);
        body = form;
      }

      const res = await firstValueFrom(
        this.http.post<SetCharacterAvatarResponse>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/avatar`,
          body,
          { headers: this.authHeaders() },
        ),
      );
      const current = this.showcase();
      registerRealActorAvatar(res.actorId, res.avatarImageUrl);
      if (current?.actor?.avatarIcon) {
        registerRealActorAvatar(current.actor.avatarIcon, res.avatarImageUrl);
      }
      await this.loadShowcase(actorIdOrHandle);
      return res;
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Не удалось обновить аватар персонажа.',
      );
      throw err;
    } finally {
      this.submitting.set(false);
    }
  }

  async upsertSkill(
    actorIdOrHandle: string,
    payload: UpsertActorSkillRequest,
  ): Promise<ActorSkill[]> {
    this.submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ actorId: string; skill: ActorSkill; skills: ActorSkill[] }>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/skills`,
          payload,
          { headers: this.authHeaders() },
        ),
      );
      this.patchShowcaseActorSkills(res.skills);
      return res.skills;
    } finally {
      this.submitting.set(false);
    }
  }

  async deleteSkill(actorIdOrHandle: string, skillId: string): Promise<ActorSkill[]> {
    this.submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.delete<{ actorId: string; deleted: boolean; skills: ActorSkill[] }>(
          `${this.base}/${encodeURIComponent(actorIdOrHandle)}/skills/${encodeURIComponent(skillId)}`,
          { headers: this.authHeaders() },
        ),
      );
      this.patchShowcaseActorSkills(res.skills);
      return res.skills;
    } finally {
      this.submitting.set(false);
    }
  }

  private patchShowcaseActorSkills(skills: ActorSkill[]): void {
    const current = this.showcase();
    if (!current) return;
    this.showcase.set({
      ...current,
      actor: { ...current.actor, skills },
    });
  }
}
