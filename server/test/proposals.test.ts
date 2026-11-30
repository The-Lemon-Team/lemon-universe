import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { HeroesBridgeService } from '../src/heroes/heroes-bridge.service';
import { ProposalsService } from '../src/proposals/proposals.service';

function createOfflineDb() {
  return {
    query: async () => {
      throw new Error('DB offline');
    },
  } as any;
}

function createService() {
  const db = createOfflineDb();
  const heroes = new HeroesBridgeService();
  return new ProposalsService(db, heroes);
}

test('ProposalsService seeds initial vibe-roomer proposal and filters by tower/projectKey', async () => {
  const service = createService();
  const all = await service.listProposals();
  assert.ok(all.length >= 3);

  const vibe = await service.getProposal('prop-vibe-roomer');
  assert.equal(vibe.authorActorId, 'actor-yunosha');
  assert.equal(vibe.authorTower, 'AIR');
  assert.equal(vibe.verdictAssignments.length, 4);

  const earthOnly = await service.listProposals({ tower: 'EARTH' });
  assert.ok(earthOnly.some((p) => p.id === 'prop-wet-clouds-nature'));
});

test('ProposalsService creates proposal, accepts conditioned bids, emits mediator events, and resolves verdict', async () => {
  const service = createService();
  const capturedEvents: string[] = [];
  const sub = service.events$.subscribe((e) => capturedEvents.push(e.eventType));

  const created = await service.createProposal({
    title: 'SpotDrop: компактные контракты',
    summary: 'Аид готовит компактный функциональный релиз',
    authorActorId: 'actor-hades',
    projectKey: 'spotdrop',
    implicitResource: 'compact-artifacts',
    seasonTag: 'season-hades-push',
    budgetAmount: 500,
    currency: 'AP',
    requiredConditions: ['компактная архитектура'],
    targetTowers: ['FIRE', 'WATER'],
  });
  assert.equal(created.authorActorName, 'Аид');
  assert.equal(created.authorTower, 'FIRE');
  assert.equal(created.status, 'OPEN_FOR_BIDS');

  const withBid = await service.submitBid(created.id, {
    bidderActorId: 'actor-akin',
    bidAmount: 200,
    shareBps: 4000,
    proposedRole: 'Реактивный проводник',
    conditionNote: 'Согласен работать только в реактивном стиле',
  });
  assert.equal(withBid.bids.length, 1);
  assert.equal(withBid.bids[0].bidderTower, 'FIRE');

  const splitByZeus = await service.resolveVerdict(created.id, {
    status: 'SPLIT_BY_ZEUS',
    verdictSummary: 'Зевс разделил идею пополам, Посейдон сбалансировал исполнение',
    assignments: [
      { actorId: 'actor-berkhoven', role: 'Чистые потоки', shareBps: 5000 },
      { actorId: 'actor-akin', role: 'Реактивная полировка', shareBps: 5000 },
    ],
  });
  assert.equal(splitByZeus.status, 'SPLIT_BY_ZEUS');
  assert.equal(splitByZeus.bids[0].status, 'ACCEPTED');

  const boosted = await service.boostInspiration(created.id, {
    actorId: 'actor-poseidon',
    delta: 10,
  });
  assert.equal(boosted.inspirationScore, 11);

  assert.deepEqual(capturedEvents, [
    'PROPOSAL_CREATED',
    'PROPOSAL_BID_SUBMITTED',
    'PROPOSAL_VERDICT_RESOLVED',
    'PROPOSAL_INSPIRATION_BOOSTED',
  ]);
  sub.unsubscribe();
});

test('ProposalsService validates shareBps sum <= 10000 and handles missing proposal', async () => {
  const service = createService();
  await assert.rejects(() => service.getProposal('missing-id'), NotFoundException);

  await assert.rejects(
    () =>
      service.resolveVerdict('prop-pocket-cosmos', {
        status: 'IN_PROGRESS',
        assignments: [
          { actorId: 'actor-berkhoven', role: 'Lead', shareBps: 7000 },
          { actorId: 'actor-alisa', role: 'Design', shareBps: 4000 },
        ],
      }),
    BadRequestException,
  );
});

test('ProposalsService aggregates Season leadership by inspiration and budget', async () => {
  const service = createService();
  const leaders = await service.getSeasonLeaderboard();
  assert.ok(leaders.length >= 3);
  assert.equal(leaders[0].actorId, 'actor-yunosha');
  assert.ok(leaders[0].totalInspiration >= 18);
});

test('ProposalsService recommends heroes for a proposal based on character skills and conditions', async () => {
  const service = createService();
  const recommendations = await service.recommendHeroesForProposal('prop-vibe-roomer', 5);
  assert.ok(recommendations.length > 0);
  const topIds = recommendations.map((r) => r.actor.id);
  assert.ok(
    topIds.includes('actor-berkhoven') || topIds.includes('actor-alisa') || topIds.includes('actor-akin'),
    `Expected core vibe-roomer specialists in top matches, got: ${topIds.join(', ')}`,
  );
  assert.ok(recommendations[0].fitPercent > 0);
  assert.ok(Boolean(recommendations[0].suggestedRole));
});
