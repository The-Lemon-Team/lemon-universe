import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CharacterShowcaseAsset,
  CreateCharacterViewRequest,
  CreateShowcaseAssetRequest,
} from '../../core/models/showcase.models';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { NeuronArenaService } from '../../core/services/neuron-arena.service';
import { ActorAvatarComponent } from './actor-avatar.component';
import { getAccentPillClasses } from './arena-ui.utils';
import { CharacterAssetUploadModalComponent } from './character-asset-upload-modal.component';
import { CharacterShowcaseGalleryComponent } from './character-showcase-gallery.component';
import { CharacterViewsStreamComponent } from './character-views-stream.component';

@Component({
  selector: 'app-character-showcase-page',
  standalone: true,
  imports: [
    RouterLink,
    ActorAvatarComponent,
    CharacterShowcaseGalleryComponent,
    CharacterViewsStreamComponent,
    CharacterAssetUploadModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-showcase-page.component.html',
})
export class CharacterShowcasePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly showcaseService = inject(CharacterShowcaseService);
  protected readonly arena = inject(NeuronArenaService);
  protected readonly getAccentPillClasses = getAccentPillClasses;

  readonly actorId = signal<string>('actor-alisa');
  readonly selectedVector = signal<string | null>(null);
  readonly uploadModalOpen = signal<boolean>(false);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('actorId') || 'actor-alisa';
      this.actorId.set(id);
      void this.showcaseService.loadShowcase(id, { includeSeasons: true });
    });
  }

  async handleUploadAsset(payload: CreateShowcaseAssetRequest): Promise<void> {
    await this.showcaseService.addAsset(this.actorId(), payload);
    this.uploadModalOpen.set(false);
  }

  async handleToggleFeatured(asset: CharacterShowcaseAsset): Promise<void> {
    await this.showcaseService.toggleFeatured(this.actorId(), asset);
  }

  async handleRemoveAsset(asset: CharacterShowcaseAsset): Promise<void> {
    await this.showcaseService.deleteAsset(this.actorId(), asset.id);
  }

  async handlePublishView(payload: CreateCharacterViewRequest): Promise<void> {
    await this.showcaseService.publishViewNote(this.actorId(), payload);
  }
}
