import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ArenaTower } from '../actors/actors.seed';
import type { ProposalCurrency, ProposalStatus } from './proposals.types';

export class CreateProposalDto {
  @ApiProperty({ description: 'Proposal title', example: 'Vibe-Roomer: пространство постов с вайбами' })
  title!: string;

  @ApiProperty({ description: 'Proposal summary and intent' })
  summary!: string;

  @ApiProperty({ description: 'Author character ID or handle', example: 'actor-yunosha' })
  authorActorId!: string;

  @ApiPropertyOptional({ description: 'Source TimeLine board ID or slug', example: 'board-lemon-space' })
  sourceBoardId?: string;

  @ApiPropertyOptional({ description: 'Source TimeLine note ID' })
  sourceNoteId?: string;

  @ApiPropertyOptional({ description: 'Target project key', example: 'vibe-roomer' })
  projectKey?: string;

  @ApiPropertyOptional({ description: 'Implicit resource accumulated by fulfilling this proposal', example: 'lofi-vibe-interfaces' })
  implicitResource?: string;

  @ApiPropertyOptional({ description: 'Season or aura tag', example: 'season-vibe-air' })
  seasonTag?: string;

  @ApiPropertyOptional({ description: 'Budget amount locked for the proposal', default: 300, minimum: 0 })
  budgetAmount?: number;

  @ApiPropertyOptional({
    description: 'Currency for proposal budget',
    enum: ['AP', 'GAP', 'FP', 'CLAY', 'DEW', 'EMBER', 'BREEZE'],
    default: 'AP',
  })
  currency?: ProposalCurrency;

  @ApiPropertyOptional({ description: 'Required architectural or style conditions', type: [String] })
  requiredConditions?: string[];

  @ApiPropertyOptional({
    description: 'Target towers invited to participate',
    type: [String],
    enum: ['FIRE', 'AIR', 'EARTH', 'WATER'],
  })
  targetTowers?: ArenaTower[];
}

export class SubmitProposalBidDto {
  @ApiProperty({ description: 'Bidder character ID or handle', example: 'actor-akin' })
  bidderActorId!: string;

  @ApiProperty({ description: 'Requested reward amount', example: 150, minimum: 0 })
  bidAmount!: number;

  @ApiPropertyOptional({ description: 'Requested share in basis points (0..10000)', default: 2500, minimum: 0, maximum: 10000 })
  shareBps?: number;

  @ApiProperty({ description: 'Proposed role in execution', example: 'Реактивный проводник (свет/тень) и полировка' })
  proposedRole!: string;

  @ApiPropertyOptional({ description: 'Mandatory execution condition', example: 'Согласен работать только в реактивном стиле' })
  conditionNote?: string;
}

export class VerdictAssignmentDto {
  @ApiProperty({ description: 'Assigned character ID or handle', example: 'actor-berkhoven' })
  actorId!: string;

  @ApiProperty({ description: 'Assigned execution role', example: 'Архитектура потоков и разделение слоёв БД' })
  role!: string;

  @ApiProperty({ description: 'Reward share in basis points (0..10000)', example: 4000, minimum: 0, maximum: 10000 })
  shareBps!: number;

  @ApiPropertyOptional({ description: 'Optional verdict note' })
  note?: string;
}

export class ResolveProposalVerdictDto {
  @ApiProperty({
    description: 'Target proposal status after verdict',
    enum: ['IN_PROGRESS', 'UNDER_REVIEW', 'SPLIT_BY_ZEUS', 'ACCEPTED', 'REJECTED'],
    example: 'IN_PROGRESS',
  })
  status!: Extract<ProposalStatus, 'IN_PROGRESS' | 'UNDER_REVIEW' | 'SPLIT_BY_ZEUS' | 'ACCEPTED' | 'REJECTED'>;

  @ApiPropertyOptional({ description: 'Human-readable verdict summary' })
  verdictSummary?: string;

  @ApiPropertyOptional({ description: 'Assigned participants and share splits', type: [VerdictAssignmentDto] })
  assignments?: VerdictAssignmentDto[];

  @ApiPropertyOptional({ description: 'Bid IDs accepted as part of this verdict', type: [String] })
  acceptedBidIds?: string[];
}

export class InspireProposalDto {
  @ApiProperty({ description: 'Supporter character ID or handle', example: 'actor-alisa' })
  actorId!: string;

  @ApiPropertyOptional({ description: 'Inspiration delta (1..50)', default: 5, minimum: 1, maximum: 50 })
  delta?: number;

  @ApiPropertyOptional({ description: 'Optional implicit resource boost tag' })
  implicitResource?: string;
}
