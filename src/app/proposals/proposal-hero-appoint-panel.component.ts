import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActorTaskMatch } from '../core/models/flow.models';
import { SKILL_CATEGORY_META } from '../core/services/actor-skills.defaults';
import { environment } from '../../environments/environment';

export interface HeroAppointmentDraft {
  actorId: string;
  actorName: string;
  selected: boolean;
  role: string;
  sharePercent: number;
  fitPercent: number;
}

@Component({
  selector: 'app-proposal-hero-appoint-panel',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proposal-hero-appoint-panel.component.html',
})
export class ProposalHeroAppointPanelComponent {
  readonly matches = input<ActorTaskMatch[]>([]);
  readonly loading = input<boolean>(false);

  readonly appointHeroes = output<
    Array<{ actorId: string; role: string; shareBps: number; note?: string }>
  >();
  readonly closePanel = output<void>();

  protected readonly skillCategoryMeta = SKILL_CATEGORY_META;
  protected readonly heroesWebUrl = environment.heroesWebUrl;
  readonly drafts = signal<Record<string, HeroAppointmentDraft>>({});

  constructor() {
    effect(
      () => {
        const list = this.matches();
        const next: Record<string, HeroAppointmentDraft> = {};
        const defaultCount = Math.min(2, list.length);
        const defaultShare = defaultCount > 0 ? Math.floor(100 / defaultCount) : 100;
        list.forEach((m, idx) => {
          next[m.actor.id] = {
            actorId: m.actor.id,
            actorName: m.actor.name,
            selected: idx < defaultCount,
            role: m.suggestedRole,
            sharePercent: idx < defaultCount ? defaultShare : 25,
            fitPercent: m.fitPercent,
          };
        });
        this.drafts.set(next);
      },
      { allowSignalWrites: true },
    );
  }

  toggleSelected(actorId: string): void {
    this.drafts.update((map) => {
      const current = map[actorId];
      if (!current) return map;
      return { ...map, [actorId]: { ...current, selected: !current.selected } };
    });
  }

  updateRole(actorId: string, role: string): void {
    this.drafts.update((map) => {
      const current = map[actorId];
      if (!current) return map;
      return { ...map, [actorId]: { ...current, role } };
    });
  }

  updateShare(actorId: string, sharePercent: number): void {
    this.drafts.update((map) => {
      const current = map[actorId];
      if (!current) return map;
      const safe = Math.min(100, Math.max(0, Number(sharePercent) || 0));
      return { ...map, [actorId]: { ...current, sharePercent: safe } };
    });
  }

  totalSelectedShare(): number {
    return Object.values(this.drafts())
      .filter((d) => d.selected)
      .reduce((acc, d) => acc + d.sharePercent, 0);
  }

  selectedCount(): number {
    return Object.values(this.drafts()).filter((d) => d.selected).length;
  }

  submitAppointment(): void {
    const chosen = Object.values(this.drafts()).filter((d) => d.selected && d.role.trim());
    if (chosen.length === 0) return;

    const total = chosen.reduce((acc, d) => acc + d.sharePercent, 0);
    const scale = total > 100 ? 100 / total : 1;

    const assignments = chosen.map((d) => ({
      actorId: d.actorId,
      role: d.role.trim(),
      shareBps: Math.min(10000, Math.max(0, Math.round(d.sharePercent * scale * 100))),
      note: `Назначено по скиллам (совпадение ${d.fitPercent}%)`,
    }));

    this.appointHeroes.emit(assignments);
  }
}
