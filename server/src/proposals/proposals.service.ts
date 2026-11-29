import crypto from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import type { ActorTaskMatchDto } from '../actors/actors-skills.dto';
import type { ArenaTower } from '../actors/actors.seed';
import { ActorsService } from '../actors/actors.service';
import { DatabaseService } from '../database/database.service';
import {
  CreateProposalDto,
  InspireProposalDto,
  ResolveProposalVerdictDto,
  SubmitProposalBidDto,
} from './proposals.dto';
import { INITIAL_PROPOSALS_SEED } from './proposals.seed';
import {
  ProposalBidRecord,
  ProposalCurrency,
  ProposalMediatorEvent,
  ProposalRecord,
  ProposalStatus,
  ProposalVerdictAssignment,
  SeasonLeaderEntry,
} from './proposals.types';

export interface ListProposalsQuery {
  status?: string;
  authorActorId?: string;
  tower?: string;
  projectKey?: string;
  search?: string;
}

const VALID_CURRENCIES = new Set<ProposalCurrency>([
  'AP',
  'GAP',
  'FP',
  'CLAY',
  'DEW',
  'EMBER',
  'BREEZE',
]);
const VALID_TOWERS = new Set<ArenaTower>(['FIRE', 'AIR', 'EARTH', 'WATER']);

@Injectable()
export class ProposalsService implements OnModuleInit {
  private readonly logger = new Logger(ProposalsService.name);
  private readonly eventsSubject = new Subject<ProposalMediatorEvent>();
  private readonly memoryProposals = new Map<string, ProposalRecord>();
  private schemaReady = false;
  private seededMemory = false;

  constructor(
    private readonly db: DatabaseService,
    private readonly actorsService: ActorsService,
  ) {
    this.ensureMemorySeed();
  }

  get events$(): Observable<ProposalMediatorEvent> {
    return this.eventsSubject.asObservable();
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureSchemaAndSeed();
    } catch (err) {
      this.logger.warn(
        `Proposals schema init skipped (PostgreSQL offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private ensureMemorySeed(): void {
    if (this.seededMemory) return;
    for (const item of INITIAL_PROPOSALS_SEED) {
      this.memoryProposals.set(item.id, structuredClone(item));
    }
    this.seededMemory = true;
  }

  private async ensureSchemaAndSeed(): Promise<boolean> {
    if (this.schemaReady) return true;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS proposals (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        author_actor_id TEXT NOT NULL,
        author_actor_name TEXT NOT NULL,
        author_tower TEXT,
        source_board_id TEXT,
        source_note_id TEXT,
        project_key TEXT,
        implicit_resource TEXT,
        season_tag TEXT,
        inspiration_score INTEGER NOT NULL DEFAULT 1,
        budget_amount INTEGER NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'AP',
        required_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
        target_towers JSONB NOT NULL DEFAULT '[]'::jsonb,
        status TEXT NOT NULL DEFAULT 'OPEN_FOR_BIDS',
        verdict_summary TEXT,
        verdict_assignments JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS proposal_bids (
        id TEXT PRIMARY KEY,
        proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
        bidder_actor_id TEXT NOT NULL,
        bidder_actor_name TEXT NOT NULL,
        bidder_tower TEXT,
        bid_amount INTEGER NOT NULL DEFAULT 0,
        share_bps INTEGER NOT NULL DEFAULT 0,
        proposed_role TEXT NOT NULL,
        condition_note TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_proposal_bids_proposal_id ON proposal_bids(proposal_id);
    `);

    const countRes = await this.db.query<{ total: string }>('SELECT COUNT(*)::text AS total FROM proposals');
    if (Number(countRes.rows[0]?.total ?? 0) === 0) {
      for (const seed of INITIAL_PROPOSALS_SEED) {
        await this.insertProposalRow(seed);
        for (const bid of seed.bids) {
          await this.insertBidRow(bid);
        }
      }
    }
    this.schemaReady = true;
    return true;
  }

  private async resolveActorSummary(actorIdOrHandle: string): Promise<{
    id: string;
    name: string;
    tower?: ArenaTower;
  }> {
    const clean = (actorIdOrHandle || '').trim();
    if (!clean) {
      throw new BadRequestException('Идентификатор персонажа обязателен.');
    }
    const actor = await this.actorsService.findOne(clean);
    return {
      id: actor.id,
      name: actor.name,
      tower: actor.tower,
    };
  }

  async listProposals(query: ListProposalsQuery = {}): Promise<ProposalRecord[]> {
    const items = await this.loadAllProposals();
    const status = query.status?.trim().toUpperCase();
    const author = query.authorActorId?.trim().toLowerCase();
    const tower = query.tower?.trim().toUpperCase();
    const projectKey = query.projectKey?.trim().toLowerCase();
    const search = query.search?.trim().toLowerCase();

    return items.filter((item) => {
      if (status && status !== 'ALL' && item.status.toUpperCase() !== status) return false;
      if (author && item.authorActorId.toLowerCase() !== author) return false;
      if (projectKey && (item.projectKey ?? '').toLowerCase() !== projectKey) return false;
      if (
        tower &&
        item.authorTower !== tower &&
        !item.targetTowers.includes(tower as ArenaTower) &&
        !item.verdictAssignments.some((a) => a.tower === tower)
      ) {
        return false;
      }
      if (search) {
        const hay = [
          item.title,
          item.summary,
          item.authorActorName,
          item.projectKey ?? '',
          item.implicitResource ?? '',
          item.seasonTag ?? '',
          ...item.requiredConditions,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  async getProposal(id: string): Promise<ProposalRecord> {
    const clean = (id || '').trim();
    if (!clean) {
      throw new BadRequestException('ID предложения обязателен.');
    }
    const items = await this.loadAllProposals();
    const found = items.find((p) => p.id === clean);
    if (!found) {
      throw new NotFoundException(`Предложение '${clean}' не найдено.`);
    }
    return found;
  }

  async createProposal(dto: CreateProposalDto): Promise<ProposalRecord> {
    const title = (dto.title || '').trim();
    const summary = (dto.summary || '').trim();
    if (!title || !summary) {
      throw new BadRequestException('Название и описание предложения обязательны.');
    }
    const budgetAmount = Number(dto.budgetAmount ?? 0);
    if (!Number.isFinite(budgetAmount) || budgetAmount < 0) {
      throw new BadRequestException('Бюджет предложения должен быть неотрицательным числом.');
    }
    const currency: ProposalCurrency = dto.currency && VALID_CURRENCIES.has(dto.currency) ? dto.currency : 'AP';
    const author = await this.resolveActorSummary(dto.authorActorId);

    const targetTowers = Array.isArray(dto.targetTowers)
      ? Array.from(new Set(dto.targetTowers.filter((t): t is ArenaTower => VALID_TOWERS.has(t))))
      : author.tower
        ? [author.tower]
        : [];
    const requiredConditions = Array.isArray(dto.requiredConditions)
      ? dto.requiredConditions.map((c) => String(c).trim()).filter(Boolean)
      : [];

    const now = new Date().toISOString();
    const record: ProposalRecord = {
      id: `prop-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      title,
      summary,
      authorActorId: author.id,
      authorActorName: author.name,
      authorTower: author.tower,
      sourceBoardId: dto.sourceBoardId?.trim() || null,
      sourceNoteId: dto.sourceNoteId?.trim() || null,
      projectKey: dto.projectKey?.trim() || null,
      implicitResource: dto.implicitResource?.trim() || null,
      seasonTag: dto.seasonTag?.trim() || null,
      inspirationScore: 1,
      budgetAmount: Math.floor(budgetAmount),
      currency,
      requiredConditions,
      targetTowers,
      status: 'OPEN_FOR_BIDS',
      verdictSummary: null,
      verdictAssignments: [],
      bids: [],
      createdAt: now,
      updatedAt: now,
    };

    if (await this.canUseDb()) {
      await this.insertProposalRow(record);
    } else {
      this.memoryProposals.set(record.id, structuredClone(record));
    }

    this.emitMediatorEvent('PROPOSAL_CREATED', record, {
      authorActorId: record.authorActorId,
      budgetAmount: record.budgetAmount,
      currency: record.currency,
    });
    return record;
  }

  async submitBid(proposalId: string, dto: SubmitProposalBidDto): Promise<ProposalRecord> {
    const proposal = await this.getProposal(proposalId);
    if (proposal.status === 'ACCEPTED' || proposal.status === 'REJECTED') {
      throw new BadRequestException(`Нельзя подать ставку: предложение в статусе ${proposal.status}.`);
    }

    const bidAmount = Number(dto.bidAmount);
    if (!Number.isFinite(bidAmount) || bidAmount < 0) {
      throw new BadRequestException('Сумма ставки (bidAmount) должна быть >= 0.');
    }
    const shareBps = Number(dto.shareBps ?? 2500);
    if (!Number.isFinite(shareBps) || shareBps < 0 || shareBps > 10000) {
      throw new BadRequestException('Доля (shareBps) должна быть в диапазоне 0..10000.');
    }
    const proposedRole = (dto.proposedRole || '').trim();
    if (!proposedRole) {
      throw new BadRequestException('Укажите предлагаемую роль в заявке (proposedRole).');
    }

    const bidder = await this.resolveActorSummary(dto.bidderActorId);
    const now = new Date().toISOString();
    const bid: ProposalBidRecord = {
      id: `bid-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      proposalId: proposal.id,
      bidderActorId: bidder.id,
      bidderActorName: bidder.name,
      bidderTower: bidder.tower,
      bidAmount: Math.floor(bidAmount),
      shareBps: Math.floor(shareBps),
      proposedRole,
      ...(dto.conditionNote?.trim() ? { conditionNote: dto.conditionNote.trim() } : {}),
      status: 'PENDING',
      createdAt: now,
    };

    const nextBids = [...proposal.bids, bid];
    const nextProposal: ProposalRecord = {
      ...proposal,
      bids: nextBids,
      updatedAt: now,
    };

    if (await this.canUseDb()) {
      await this.insertBidRow(bid);
      await this.db.query('UPDATE proposals SET updated_at = $2::timestamptz WHERE id = $1', [
        proposal.id,
        now,
      ]);
    } else {
      this.memoryProposals.set(proposal.id, structuredClone(nextProposal));
    }

    this.emitMediatorEvent('PROPOSAL_BID_SUBMITTED', nextProposal, {
      bidId: bid.id,
      bidderActorId: bid.bidderActorId,
      bidAmount: bid.bidAmount,
      shareBps: bid.shareBps,
      conditionNote: bid.conditionNote ?? null,
    });
    return nextProposal;
  }

  async resolveVerdict(proposalId: string, dto: ResolveProposalVerdictDto): Promise<ProposalRecord> {
    const proposal = await this.getProposal(proposalId);
    const assignmentsInput = Array.isArray(dto.assignments) ? dto.assignments : [];

    const totalShare = assignmentsInput.reduce((acc, item) => acc + Number(item.shareBps || 0), 0);
    if (totalShare > 10000) {
      throw new BadRequestException(`Сумма долей shareBps (${totalShare}) превышает 10000 (100%).`);
    }

    const resolvedAssignments: ProposalVerdictAssignment[] = [];
    for (const item of assignmentsInput) {
      const share = Number(item.shareBps);
      if (!Number.isFinite(share) || share < 0 || share > 10000) {
        throw new BadRequestException('Каждая доля shareBps должна быть в диапазоне 0..10000.');
      }
      const actor = await this.resolveActorSummary(item.actorId);
      resolvedAssignments.push({
        actorId: actor.id,
        actorName: actor.name,
        tower: actor.tower,
        role: (item.role || '').trim() || 'Участник',
        shareBps: Math.floor(share),
        ...(item.note?.trim() ? { note: item.note.trim() } : {}),
      });
    }

    const acceptedIds = new Set(dto.acceptedBidIds ?? []);
    const assignedActorIds = new Set(resolvedAssignments.map((a) => a.actorId));
    const nextBids: ProposalBidRecord[] = proposal.bids.map((b) => {
      if (acceptedIds.has(b.id) || (acceptedIds.size === 0 && assignedActorIds.has(b.bidderActorId))) {
        return { ...b, status: 'ACCEPTED' as const };
      }
      if (b.status === 'PENDING' && dto.status !== 'UNDER_REVIEW') {
        return { ...b, status: dto.status === 'REJECTED' ? ('DECLINED' as const) : b.status };
      }
      return b;
    });

    const now = new Date().toISOString();
    const nextProposal: ProposalRecord = {
      ...proposal,
      status: dto.status as ProposalStatus,
      verdictSummary: dto.verdictSummary?.trim() || proposal.verdictSummary || null,
      verdictAssignments:
        resolvedAssignments.length > 0 ? resolvedAssignments : proposal.verdictAssignments,
      bids: nextBids,
      updatedAt: now,
    };

    if (await this.canUseDb()) {
      await this.db.query(
        `
          UPDATE proposals
          SET status = $2, verdict_summary = $3, verdict_assignments = $4::jsonb, updated_at = $5::timestamptz
          WHERE id = $1
        `,
        [
          proposal.id,
          nextProposal.status,
          nextProposal.verdictSummary,
          JSON.stringify(nextProposal.verdictAssignments),
          now,
        ],
      );
      for (const bid of nextBids) {
        await this.db.query('UPDATE proposal_bids SET status = $2 WHERE id = $1', [bid.id, bid.status]);
      }
    } else {
      this.memoryProposals.set(proposal.id, structuredClone(nextProposal));
    }

    this.emitMediatorEvent('PROPOSAL_VERDICT_RESOLVED', nextProposal, {
      status: nextProposal.status,
      assignmentsCount: nextProposal.verdictAssignments.length,
    });
    return nextProposal;
  }

  async boostInspiration(proposalId: string, dto: InspireProposalDto): Promise<ProposalRecord> {
    const proposal = await this.getProposal(proposalId);
    const supporter = await this.resolveActorSummary(dto.actorId);
    const deltaRaw = Number(dto.delta ?? 5);
    if (!Number.isFinite(deltaRaw) || deltaRaw < 1 || deltaRaw > 50) {
      throw new BadRequestException('Прирост вдохновения (delta) должен быть от 1 до 50.');
    }
    const delta = Math.floor(deltaRaw);
    const now = new Date().toISOString();
    const nextProposal: ProposalRecord = {
      ...proposal,
      inspirationScore: proposal.inspirationScore + delta,
      implicitResource: dto.implicitResource?.trim() || proposal.implicitResource || null,
      updatedAt: now,
    };

    if (await this.canUseDb()) {
      await this.db.query(
        `
          UPDATE proposals
          SET inspiration_score = $2, implicit_resource = $3, updated_at = $4::timestamptz
          WHERE id = $1
        `,
        [proposal.id, nextProposal.inspirationScore, nextProposal.implicitResource, now],
      );
    } else {
      this.memoryProposals.set(proposal.id, structuredClone(nextProposal));
    }

    this.emitMediatorEvent('PROPOSAL_INSPIRATION_BOOSTED', nextProposal, {
      supporterActorId: supporter.id,
      delta,
      inspirationScore: nextProposal.inspirationScore,
    });
    return nextProposal;
  }

  async getSeasonLeaderboard(): Promise<SeasonLeaderEntry[]> {
    const items = await this.loadAllProposals();
    const map = new Map<string, SeasonLeaderEntry>();

    for (const p of items) {
      if (p.status === 'REJECTED') continue;
      const existing = map.get(p.authorActorId) ?? {
        actorId: p.authorActorId,
        actorName: p.authorActorName,
        tower: p.authorTower,
        proposalsCount: 0,
        totalInspiration: 0,
        totalBudgetCommitted: 0,
        projectKeys: [],
        seasonTags: [],
      };
      existing.proposalsCount += 1;
      existing.totalInspiration += p.inspirationScore;
      existing.totalBudgetCommitted += p.budgetAmount;
      if (p.projectKey && !existing.projectKeys.includes(p.projectKey)) {
        existing.projectKeys.push(p.projectKey);
      }
      if (p.seasonTag && !existing.seasonTags.includes(p.seasonTag)) {
        existing.seasonTags.push(p.seasonTag);
      }
      map.set(p.authorActorId, existing);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalInspiration - a.totalInspiration || b.totalBudgetCommitted - a.totalBudgetCommitted,
    );
  }

  async recommendHeroesForProposal(id: string, limit = 6): Promise<ActorTaskMatchDto[]> {
    const proposal = await this.getProposal(id);
    const taskText = [
      proposal.title,
      proposal.summary,
      proposal.projectKey ?? '',
      proposal.implicitResource ?? '',
    ]
      .filter(Boolean)
      .join(' ');
    const matches = await this.actorsService.matchForTask({
      task: taskText,
      requiredConditions: proposal.requiredConditions,
      tower: proposal.targetTowers[0],
      limit: 24,
    });

    if (proposal.targetTowers.length > 1) {
      const targetSet = new Set(proposal.targetTowers);
      return matches
        .map((m) => {
          const bonus = m.actor.tower && targetSet.has(m.actor.tower) ? 8 : 0;
          const nextScore = m.score + bonus;
          const nextReasons =
            bonus > 0 && !m.reasons.some((r) => r.includes('Башня'))
              ? [...m.reasons, `Целевая башня: ${m.actor.tower}`].slice(0, 4)
              : m.reasons;
          return {
            ...m,
            score: nextScore,
            fitPercent: Math.min(100, Math.round((nextScore / 60) * 100)),
            reasons: nextReasons,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.min(24, Math.max(1, limit)));
    }

    return matches.slice(0, Math.min(24, Math.max(1, limit)));
  }

  private emitMediatorEvent(
    eventType: ProposalMediatorEvent['eventType'],
    proposal: ProposalRecord,
    payload: Record<string, unknown>,
  ): void {
    this.eventsSubject.next({
      eventId: crypto.randomUUID(),
      eventType,
      proposalId: proposal.id,
      projectKey: proposal.projectKey,
      seasonTag: proposal.seasonTag,
      payload,
      timestamp: new Date().toISOString(),
    });
  }

  private async canUseDb(): Promise<boolean> {
    if (this.schemaReady) return true;
    try {
      await this.ensureSchemaAndSeed();
      return true;
    } catch {
      return false;
    }
  }

  private async loadAllProposals(): Promise<ProposalRecord[]> {
    if (await this.canUseDb()) {
      const [propRes, bidsRes] = await Promise.all([
        this.db.query<any>(
          `
            SELECT
              id, title, summary,
              author_actor_id AS "authorActorId",
              author_actor_name AS "authorActorName",
              author_tower AS "authorTower",
              source_board_id AS "sourceBoardId",
              source_note_id AS "sourceNoteId",
              project_key AS "projectKey",
              implicit_resource AS "implicitResource",
              season_tag AS "seasonTag",
              inspiration_score AS "inspirationScore",
              budget_amount AS "budgetAmount",
              currency,
              required_conditions AS "requiredConditions",
              target_towers AS "targetTowers",
              status,
              verdict_summary AS "verdictSummary",
              verdict_assignments AS "verdictAssignments",
              created_at AS "createdAt",
              updated_at AS "updatedAt"
            FROM proposals
            ORDER BY updated_at DESC, created_at DESC
          `,
        ),
        this.db.query<any>(
          `
            SELECT
              id,
              proposal_id AS "proposalId",
              bidder_actor_id AS "bidderActorId",
              bidder_actor_name AS "bidderActorName",
              bidder_tower AS "bidderTower",
              bid_amount AS "bidAmount",
              share_bps AS "shareBps",
              proposed_role AS "proposedRole",
              condition_note AS "conditionNote",
              status,
              created_at AS "createdAt"
            FROM proposal_bids
            ORDER BY created_at ASC
          `,
        ),
      ]);

      const bidsByProposal = new Map<string, ProposalBidRecord[]>();
      for (const row of bidsRes.rows) {
        const list = bidsByProposal.get(row.proposalId) ?? [];
        list.push({
          ...row,
          bidAmount: Number(row.bidAmount),
          shareBps: Number(row.shareBps),
          createdAt: new Date(row.createdAt).toISOString(),
        });
        bidsByProposal.set(row.proposalId, list);
      }

      return propRes.rows.map((row) => ({
        ...row,
        inspirationScore: Number(row.inspirationScore),
        budgetAmount: Number(row.budgetAmount),
        requiredConditions: Array.isArray(row.requiredConditions) ? row.requiredConditions : [],
        targetTowers: Array.isArray(row.targetTowers) ? row.targetTowers : [],
        verdictAssignments: Array.isArray(row.verdictAssignments) ? row.verdictAssignments : [],
        bids: bidsByProposal.get(row.id) ?? [],
        createdAt: new Date(row.createdAt).toISOString(),
        updatedAt: new Date(row.updatedAt).toISOString(),
      }));
    }

    return Array.from(this.memoryProposals.values())
      .map((item) => structuredClone(item))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  private async insertProposalRow(p: ProposalRecord): Promise<void> {
    await this.db.query(
      `
        INSERT INTO proposals (
          id, title, summary, author_actor_id, author_actor_name, author_tower,
          source_board_id, source_note_id, project_key, implicit_resource, season_tag,
          inspiration_score, budget_amount, currency, required_conditions, target_towers,
          status, verdict_summary, verdict_assignments, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11,
          $12, $13, $14, $15::jsonb, $16::jsonb,
          $17, $18, $19::jsonb, $20::timestamptz, $21::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `,
      [
        p.id,
        p.title,
        p.summary,
        p.authorActorId,
        p.authorActorName,
        p.authorTower ?? null,
        p.sourceBoardId ?? null,
        p.sourceNoteId ?? null,
        p.projectKey ?? null,
        p.implicitResource ?? null,
        p.seasonTag ?? null,
        p.inspirationScore,
        p.budgetAmount,
        p.currency,
        JSON.stringify(p.requiredConditions),
        JSON.stringify(p.targetTowers),
        p.status,
        p.verdictSummary ?? null,
        JSON.stringify(p.verdictAssignments),
        p.createdAt,
        p.updatedAt,
      ],
    );
  }

  private async insertBidRow(b: ProposalBidRecord): Promise<void> {
    await this.db.query(
      `
        INSERT INTO proposal_bids (
          id, proposal_id, bidder_actor_id, bidder_actor_name, bidder_tower,
          bid_amount, share_bps, proposed_role, condition_note, status, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::timestamptz)
        ON CONFLICT (id) DO NOTHING
      `,
      [
        b.id,
        b.proposalId,
        b.bidderActorId,
        b.bidderActorName,
        b.bidderTower ?? null,
        b.bidAmount,
        b.shareBps,
        b.proposedRole,
        b.conditionNote ?? null,
        b.status,
        b.createdAt,
      ],
    );
  }
}
