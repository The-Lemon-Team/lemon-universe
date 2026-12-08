import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatComposerActor, ChatComposerComponent } from '@lemon/universe-ui';

@Component({
  standalone: true,
  imports: [ChatComposerComponent],
  template: `
    <lemon-chat-composer
      [actors]="actors()"
      [actorId]="actorId()"
      (actorChange)="actorId.set($event)"
    />
  `,
})
class ChatComposerHostComponent {
  readonly actors = signal<ChatComposerActor[]>([
    { id: 'actor-alexey', name: 'Алексей (в халате)', avatar: 'alexey', subtitle: 'Ведущий' },
    { id: 'actor-alisa', name: 'Алиса', avatar: 'alisa', subtitle: 'Дизайн' },
    { id: 'actor-zeus', name: 'Зевс', avatar: 'zeus', subtitle: 'Архитектура' },
  ]);
  readonly actorId = signal<string | null>('actor-alexey');
}

describe('ChatComposerComponent', () => {
  let fixture: ComponentFixture<ChatComposerHostComponent>;
  let host: ChatComposerHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatComposerHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatComposerHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render themed actor select with avatar and filter/select actors', () => {
    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-haspopup="listbox"]');
    expect(trigger).toBeTruthy();
    expect(trigger.textContent).toContain('Алексей (в халате)');
    expect(trigger.querySelector('lemon-actor-avatar')).toBeTruthy();

    trigger.click();
    fixture.detectChanges();

    const listbox = fixture.nativeElement.querySelector('[role="listbox"]');
    expect(listbox).toBeTruthy();
    expect(listbox.classList.contains('ls-panel--up')).toBeTrue();

    const searchInput: HTMLInputElement = listbox.querySelector('input[type="text"]');
    expect(searchInput).toBeTruthy();
    searchInput.value = 'Зевс';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const options = listbox.querySelectorAll('[role="option"]');
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('Зевс');
    expect(options[0].textContent).toContain('Архитектура');
    expect(options[0].querySelector('lemon-actor-avatar')).toBeTruthy();

    (options[0] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(host.actorId()).toBe('actor-zeus');
    expect(trigger.textContent).toContain('Зевс');
  });
});
