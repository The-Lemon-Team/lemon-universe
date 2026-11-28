import { ArenaTower } from '../core/models/flow.models';

export type ProposalStatus =
  | 'DRAFT'
  | 'OPEN_FOR_BIDS'
  | 'IN_PROGRESS'
  | 'UNDER_REVIEW'
  | 'SPLIT_BY_ZEUS'
  | 'ACCEPTED'
  | 'REJECTED';

export type ProposalBidStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';

export type ProposalCurrency = 'AP' | 'GAP' | 'FP' | 'CLAY' | 'DEW' | 'EMBER' | 'BREEZE';

export interface ProposalVerdictAssignment {
  actorId: string;
  actorName: string;
  tower?: ArenaTower;
  role: string;
  shareBps: number;
  note?: string;
}

export interface ProposalBidRecord {
  id: string;
  proposalId: string;
  bidderActorId: string;
  bidderActorName: string;
  bidderTower?: ArenaTower;
  bidAmount: number;
  shareBps: number;
  proposedRole: string;
  conditionNote?: string;
  status: ProposalBidStatus;
  createdAt: string;
}

export interface ProposalRecord {
  id: string;
  title: string;
  summary: string;
  authorActorId: string;
  authorActorName: string;
  authorTower?: ArenaTower;
  sourceBoardId?: string | null;
  sourceNoteId?: string | null;
  projectKey?: string | null;
  implicitResource?: string | null;
  seasonTag?: string | null;
  inspirationScore: number;
  budgetAmount: number;
  currency: ProposalCurrency;
  requiredConditions: string[];
  targetTowers: ArenaTower[];
  status: ProposalStatus;
  verdictSummary?: string | null;
  verdictAssignments: ProposalVerdictAssignment[];
  bids: ProposalBidRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface SeasonLeaderEntry {
  actorId: string;
  actorName: string;
  tower?: ArenaTower;
  proposalsCount: number;
  totalInspiration: number;
  totalBudgetCommitted: number;
  projectKeys: string[];
  seasonTags: string[];
}

export interface CreateProposalInput {
  title: string;
  summary: string;
  authorActorId: string;
  projectKey?: string;
  implicitResource?: string;
  seasonTag?: string;
  budgetAmount: number;
  currency: ProposalCurrency;
  requiredConditions: string[];
  targetTowers: ArenaTower[];
}

export interface SubmitProposalBidInput {
  bidderActorId: string;
  bidAmount: number;
  shareBps: number;
  proposedRole: string;
  conditionNote?: string;
}

export const PROPOSAL_STATUS_META: Record<ProposalStatus, { label: string; badgeClass: string }> = {
  DRAFT: { label: 'Черновик', badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30' },
  OPEN_FOR_BIDS: { label: 'Открыты торги', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  IN_PROGRESS: { label: 'В работе', badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30' },
  UNDER_REVIEW: { label: 'На ревью', badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  SPLIT_BY_ZEUS: { label: 'Разделено Зевсом', badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30' },
  ACCEPTED: { label: 'Принято', badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' },
  REJECTED: { label: 'Отклонено', badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
};

export const TOWER_BADGE_META: Record<ArenaTower, { label: string; symbol: string; badgeClass: string }> = {
  EARTH: { label: 'Земля', symbol: '🜃', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  WATER: { label: 'Вода', symbol: '🜄', badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30' },
  FIRE: { label: 'Огонь', symbol: '🜂', badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  AIR: { label: 'Воздух', symbol: '🜁', badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' },
};
