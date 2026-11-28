import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';
import {
  CreateShowcaseAssetRequest,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
} from '../../core/models/showcase.models';

@Component({
  selector: 'app-character-asset-upload-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-asset-upload-modal.component.html',
})
export class CharacterAssetUploadModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly actorName = input.required<string>();
  readonly submitting = input<boolean>(false);

  readonly close = output<void>();
  readonly submitAsset = output<CreateShowcaseAssetRequest>();

  slot: ShowcaseAssetSlot = 'ATTENTION_HOOK';
  intent: ShowcaseAssetIntent = 'showcase';
  vectorTag = '';
  title = '';
  caption = '';
  url = '';
  style = '';
  isFeatured = true;
  readonly selectedFileName = signal<string | null>(null);
  private dataBase64 = '';
  private mimeType = 'image/png';

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    this.selectedFileName.set(file.name);
    this.mimeType = file.type || 'image/png';
    if (!this.title.trim()) {
      this.title = file.name.replace(/\.[^.]+$/, '');
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.dataBase64 = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  onSubmit(): void {
    if (this.submitting()) return;
    if (!this.dataBase64 && !this.url.trim()) return;

    this.submitAsset.emit({
      slot: this.slot,
      intent: this.intent,
      vectorTag: this.vectorTag.trim() || undefined,
      title: this.title.trim() || undefined,
      caption: this.caption.trim() || undefined,
      url: this.url.trim() || undefined,
      filename: this.selectedFileName() || undefined,
      mimeType: this.dataBase64 ? this.mimeType : undefined,
      dataBase64: this.dataBase64 || undefined,
      style: this.style.trim() || undefined,
      isFeatured: this.isFeatured,
    });
    this.resetForm();
  }

  onDismiss(): void {
    if (this.submitting()) return;
    this.resetForm();
    this.close.emit();
  }

  private resetForm(): void {
    this.slot = 'ATTENTION_HOOK';
    this.intent = 'showcase';
    this.vectorTag = '';
    this.title = '';
    this.caption = '';
    this.url = '';
    this.style = '';
    this.isFeatured = true;
    this.dataBase64 = '';
    this.mimeType = 'image/png';
    this.selectedFileName.set(null);
  }
}
