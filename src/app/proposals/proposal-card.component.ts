import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ArenaActorCard } from '../core/models/flow.models';
import {
  PROPOSAL_STATUS_META,
  ProposalRecord,
  SubmitProposalBidInput,
  TOWER_BADGE_META,
} from './proposals.models';

@Component({
  selector: 'app-proposal-card',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proposal-card.component.html',
})
export class ProposalCardComponent {
  readonly proposal = input.required<ProposalRecord>();
  readonly actors = input<ArenaActorCard[]>([]);
  readonly activeActorId = input<string>('actor-berkhoven');

  readonly inspire = output<{ proposalId: string; actorId: string }>();
  readonly submitBid = output<{ proposalId: string; bid: SubmitProposalBidInput }>();
  readonly splitByZeus = output<string>();
  readonly acceptProposal = output<string>();

  readonly bidFormOpen = signal(false);
  bidAmount = 150;
  bidShareBps = 2500;
  bidRole = '';
  bidCondition = '';

  readonly statusMeta = computed(() => PROPOSAL_STATUS_META[this.proposal().status]);
  readonly authorTowerMeta = computed(() => {
    const tower = this.proposal().authorTower;
    return tower ? TOWER_BADGE_META[tower] : null;
  });

  formatSharePercent(bps: number): string {
    return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`;
  }

  toggleBidForm(): void {
    this.bidFormOpen.update((open) => !open);
  }

  handleSubmitBid(): void {
    const role = this.bidRole.trim();
    if (!role) return;
    this.submitBid.emit({
      proposalId: this.proposal().id,
      bid: {
        bidderActorId: this.activeActorId(),
        bidAmount: Math.max(0, Math.floor(Number(this.bidAmount) || 0)),
        shareBps: Math.min(10000, Math.max(0, Math.floor(Number(this.bidShareBps) || 0))),
        proposedRole: role,
        ...(this.bidCondition.trim() ? { conditionNote: this.bidCondition.trim() } : {}),
      },
    });
    this.bidRole = '';
    this.bidCondition = '';
    this.bidFormOpen.set(false);
  }
}
