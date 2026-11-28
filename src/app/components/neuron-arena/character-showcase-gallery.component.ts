import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CharacterShowcaseAsset, ShowcaseAssetSlot } from '../../core/models/showcase.models';

@Component({
  selector: 'app-character-showcase-gallery',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-showcase-gallery.component.html',
})
export class CharacterShowcaseGalleryComponent {
  readonly actorName = input.required<string>();
  readonly folderPath = input.required<string>();
  readonly assets = input.required<CharacterShowcaseAsset[]>();
  readonly selectedVector = input<string | null>(null);

  readonly openUpload = output<void>();
  readonly toggleFeatured = output<CharacterShowcaseAsset>();
  readonly removeAsset = output<CharacterShowcaseAsset>();

  readonly activeSlot = signal<'ALL' | ShowcaseAssetSlot>('ALL');

  readonly slotTabs: Array<{ id: 'ALL' | ShowcaseAssetSlot; label: string; icon: string }> = [
    { id: 'ALL', label: 'Все ассеты', icon: 'collections' },
    { id: 'HERO_BANNER', label: 'Баннеры', icon: 'panorama' },
    { id: 'ATTENTION_HOOK', label: 'Внимание', icon: 'campaign' },
    { id: 'DECISION_CARD', label: 'Для ИИ-решений', icon: 'psychology' },
    { id: 'VECTOR_EXAMPLE', label: 'Векторы', icon: 'alt_route' },
    { id: 'GALLERY', label: 'Галерея', icon: 'photo_library' },
  ];

  readonly heroBanner = computed(() => {
    const list = this.assets();
    return (
      list.find((a) => a.slot === 'HERO_BANNER' && a.isFeatured) ??
      list.find((a) => a.slot === 'HERO_BANNER') ??
      list.find((a) => a.isFeatured) ??
      null
    );
  });

  readonly filteredAssets = computed(() => {
    const slot = this.activeSlot();
    const vec = this.selectedVector();
    return this.assets().filter((asset) => {
      if (slot !== 'ALL' && asset.slot !== slot) return false;
      if (vec && asset.vectorTag !== vec && !asset.tags.includes(`vector:${vec}`)) {
        return false;
      }
      return true;
    });
  });

  slotLabel(slot: ShowcaseAssetSlot): string {
    return this.slotTabs.find((t) => t.id === slot)?.label ?? slot;
  }
}
