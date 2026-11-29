import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ActorTaskMatch } from '../core/models/flow.models';
import {
  CreateProposalInput,
  ProposalRecord,
  ProposalStatus,
  SeasonLeaderEntry,
  SubmitProposalBidInput,
} from './proposals.models';

@Injectable({ providedIn: 'root' })
export class ProposalsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/proposals`;

  readonly proposals = signal<ProposalRecord[]>([]);
  readonly leaders = signal<SeasonLeaderEntry[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  async loadAll(filters?: { status?: string; tower?: string; search?: string }): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      let params = new HttpParams();
      if (filters?.status && filters.status !== 'ALL') params = params.set('status', filters.status);
      if (filters?.tower && filters.tower !== 'ALL') params = params.set('tower', filters.tower);
      if (filters?.search?.trim()) params = params.set('search', filters.search.trim());

      const [items, leaders] = await Promise.all([
        firstValueFrom(this.http.get<ProposalRecord[]>(this.baseUrl, { params })),
        firstValueFrom(this.http.get<SeasonLeaderEntry[]>(`${this.baseUrl}/seasons/leaders`)),
      ]);
      this.proposals.set(items);
      this.leaders.set(leaders);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Не удалось загрузить предложения.');
    } finally {
      this.loading.set(false);
    }
  }

  async createProposal(input: CreateProposalInput): Promise<ProposalRecord> {
    const created = await firstValueFrom(this.http.post<ProposalRecord>(this.baseUrl, input));
    this.proposals.update((list) => [created, ...list]);
    await this.refreshLeaders();
    return created;
  }

  async submitBid(proposalId: string, input: SubmitProposalBidInput): Promise<ProposalRecord> {
    const updated = await firstValueFrom(
      this.http.post<ProposalRecord>(`${this.baseUrl}/${encodeURIComponent(proposalId)}/bids`, input),
    );
    this.replaceProposal(updated);
    return updated;
  }

  async resolveVerdict(
    proposalId: string,
    payload: {
      status: Extract<ProposalStatus, 'IN_PROGRESS' | 'UNDER_REVIEW' | 'SPLIT_BY_ZEUS' | 'ACCEPTED' | 'REJECTED'>;
      verdictSummary?: string;
      assignments?: Array<{ actorId: string; role: string; shareBps: number; note?: string }>;
    },
  ): Promise<ProposalRecord> {
    const updated = await firstValueFrom(
      this.http.post<ProposalRecord>(`${this.baseUrl}/${encodeURIComponent(proposalId)}/verdict`, payload),
    );
    this.replaceProposal(updated);
    await this.refreshLeaders();
    return updated;
  }

  async boostInspiration(proposalId: string, actorId: string, delta = 5): Promise<ProposalRecord> {
    const updated = await firstValueFrom(
      this.http.post<ProposalRecord>(`${this.baseUrl}/${encodeURIComponent(proposalId)}/inspire`, {
        actorId,
        delta,
      }),
    );
    this.replaceProposal(updated);
    await this.refreshLeaders();
    return updated;
  }

  async recommendHeroesForProposal(proposalId: string, limit = 6): Promise<ActorTaskMatch[]> {
    const params = new HttpParams().set('limit', String(limit));
    return firstValueFrom(
      this.http.get<ActorTaskMatch[]>(
        `${this.baseUrl}/${encodeURIComponent(proposalId)}/recommended-heroes`,
        { params },
      ),
    );
  }

  private replaceProposal(updated: ProposalRecord): void {
    this.proposals.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
  }

  private async refreshLeaders(): Promise<void> {
    try {
      const leaders = await firstValueFrom(
        this.http.get<SeasonLeaderEntry[]>(`${this.baseUrl}/seasons/leaders`),
      );
      this.leaders.set(leaders);
    } catch {
      // Keep existing leaderboard snapshot on transient failure
    }
  }
}
