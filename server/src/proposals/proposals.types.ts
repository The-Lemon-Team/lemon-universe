import type { ArenaTower } from '../actors/actors.seed';

export type ProposalStatus =
  | 'DRAFT'
  | 'OPEN_FOR_BIDS'
  | 'IN_PROGRESS'
  | 'UNDER_REVIEW'
  | 'SPLIT_BY_ZEUS'
  | 'ACCEPTED'
  | 'REJECTED';

export type ProposalBidStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';

export type ProposalCurrency =
  | 'AP'
  | 'GAP'
  | 'FP'
  | 'CLAY'
  | 'DEW'
  | 'EMBER'
  | 'BREEZE';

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

export interface ProposalMediatorEvent {
  eventId: string;
  eventType:
    | 'PROPOSAL_CREATED'
    | 'PROPOSAL_BID_SUBMITTED'
    | 'PROPOSAL_VERDICT_RESOLVED'
    | 'PROPOSAL_INSPIRATION_BOOSTED';
  proposalId: string;
  projectKey?: string | null;
  seasonTag?: string | null;
  payload: Record<string, unknown>;
  timestamp: string;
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
