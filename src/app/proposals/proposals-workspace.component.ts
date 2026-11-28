import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ArenaActorCard, ArenaTower } from '../core/models/flow.models';
import { NeuronArenaService } from '../core/services/neuron-arena.service';
import { ProposalCardComponent } from './proposal-card.component';
import { ProposalCurrency, ProposalStatus, SubmitProposalBidInput } from './proposals.models';
import { ProposalsService } from './proposals.service';

@Component({
  selector: 'app-proposals-workspace',
  standalone: true,
  imports: [FormsModule, RouterLink, ProposalCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proposals-workspace.component.html',
})
export class ProposalsWorkspaceComponent implements OnInit {
  protected readonly proposalsService = inject(ProposalsService);
  private readonly arena = inject(NeuronArenaService);

  readonly actors = signal<ArenaActorCard[]>([]);
  readonly activeActorId = signal<string>('actor-berkhoven');
  readonly selectedTower = signal<'ALL' | ArenaTower>('ALL');
  readonly selectedStatus = signal<'ALL' | ProposalStatus>('ALL');
  readonly composerOpen = signal<boolean>(false);
  searchQuery = '';

  draftTitle = '';
  draftSummary = '';
  draftProjectKey = '';
  draftImplicitResource = '';
  draftSeasonTag = '';
  draftBudget = 300;
  draftCurrency: ProposalCurrency = 'AP';
  draftConditionsText = '';
  draftTargetTowers: ArenaTower[] = ['AIR', 'EARTH'];

  readonly filteredProposals = computed(() => {
    const tower = this.selectedTower();
    const status = this.selectedStatus();
    const q = this.searchQuery.trim().toLowerCase();
    return this.proposalsService.proposals().filter((p) => {
      if (status !== 'ALL' && p.status !== status) return false;
      if (
        tower !== 'ALL' &&
        p.authorTower !== tower &&
        !p.targetTowers.includes(tower) &&
        !p.verdictAssignments.some((a) => a.tower === tower)
      ) {
        return false;
      }
      if (!q) return true;
      return `${p.title} ${p.summary} ${p.authorActorName} ${p.projectKey ?? ''}`.toLowerCase().includes(q);
    });
  });

  ngOnInit(): void {
    this.arena.actors$.subscribe((list) => {
      this.actors.set(list);
    });
    void this.proposalsService.loadAll();
  }

  toggleComposer(): void {
    this.composerOpen.update((v) => !v);
  }

  async createProposal(): Promise<void> {
    if (!this.draftTitle.trim() || !this.draftSummary.trim()) return;
    const conditions = this.draftConditionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await this.proposalsService.createProposal({
      title: this.draftTitle.trim(),
      summary: this.draftSummary.trim(),
      authorActorId: this.activeActorId(),
      projectKey: this.draftProjectKey.trim() || undefined,
      implicitResource: this.draftImplicitResource.trim() || undefined,
      seasonTag: this.draftSeasonTag.trim() || undefined,
      budgetAmount: Math.max(0, Math.floor(Number(this.draftBudget) || 0)),
      currency: this.draftCurrency,
      requiredConditions: conditions,
      targetTowers: this.draftTargetTowers,
    });

    this.draftTitle = '';
    this.draftSummary = '';
    this.draftProjectKey = '';
    this.draftImplicitResource = '';
    this.draftSeasonTag = '';
    this.draftConditionsText = '';
    this.composerOpen.set(false);
  }

  async handleInspire(payload: { proposalId: string; actorId: string }): Promise<void> {
    await this.proposalsService.boostInspiration(payload.proposalId, payload.actorId, 5);
  }

  async handleSubmitBid(payload: { proposalId: string; bid: SubmitProposalBidInput }): Promise<void> {
    await this.proposalsService.submitBid(payload.proposalId, payload.bid);
  }

  async handleSplitByZeus(proposalId: string): Promise<void> {
    await this.proposalsService.resolveVerdict(proposalId, {
      status: 'SPLIT_BY_ZEUS',
      verdictSummary: 'Зевс (клан Земли) разделил инициативу пополам; Посейдон выровнял связку команд.',
    });
  }

  async handleAccept(proposalId: string): Promise<void> {
    await this.proposalsService.resolveVerdict(proposalId, {
      status: 'ACCEPTED',
      verdictSummary: 'Вердикт совета подтверждён и принят к запуску.',
    });
  }
}
