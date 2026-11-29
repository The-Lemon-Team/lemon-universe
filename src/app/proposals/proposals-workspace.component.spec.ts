import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NeuronArenaService } from '../core/services/neuron-arena.service';
import { ProposalRecord } from './proposals.models';
import { ProposalsWorkspaceComponent } from './proposals-workspace.component';

const MOCK_PROPOSALS: ProposalRecord[] = [
  {
    id: 'prop-vibe-roomer',
    title: 'Vibe-Roomer: пространство постов с вайбами',
    summary: 'Идея Юноши с реактивной архитектурой',
    authorActorId: 'actor-yunosha',
    authorActorName: 'Юноша',
    authorTower: 'AIR',
    projectKey: 'vibe-roomer',
    implicitResource: 'vibe-rooms-inspiration',
    seasonTag: 'season-air-vibe-roomer',
    inspirationScore: 18,
    budgetAmount: 600,
    currency: 'AP',
    requiredConditions: ['реактивный стиль'],
    targetTowers: ['AIR', 'WATER', 'EARTH', 'FIRE'],
    status: 'OPEN_FOR_BIDS',
    verdictAssignments: [],
    bids: [],
    createdAt: '2026-11-29T00:00:00.000Z',
    updatedAt: '2026-11-29T00:00:00.000Z',
  },
];

describe('ProposalsWorkspaceComponent', () => {
  let fixture: ComponentFixture<ProposalsWorkspaceComponent>;
  let component: ProposalsWorkspaceComponent;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProposalsWorkspaceComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: NeuronArenaService,
          useValue: {
            actors$: of([
              { id: 'actor-berkhoven', name: 'Берховен' },
              { id: 'actor-yunosha', name: 'Юноша' },
              { id: 'actor-alisa', name: 'Алиса' },
            ]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProposalsWorkspaceComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const propReq = httpMock.expectOne((r) => r.url.endsWith('/proposals') && r.method === 'GET');
    propReq.flush(MOCK_PROPOSALS);
    const leadersReq = httpMock.expectOne((r) => r.url.endsWith('/proposals/seasons/leaders'));
    leadersReq.flush([
      {
        actorId: 'actor-yunosha',
        actorName: 'Юноша',
        tower: 'AIR',
        proposalsCount: 1,
        totalInspiration: 18,
        totalBudgetCommitted: 600,
        projectKeys: ['vibe-roomer'],
        seasonTags: ['season-air-vibe-roomer'],
      },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render loaded proposals and season leader strip', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Vibe-Roomer: пространство постов с вайбами');
    expect(el.textContent).toContain('Юноша');
  });

  it('should boost inspiration and split proposal by Zeus', async () => {
    const inspirePromise = component.handleInspire({
      proposalId: 'prop-vibe-roomer',
      actorId: 'actor-alisa',
    });
    const inspireReq = httpMock.expectOne((r) => r.url.endsWith('/proposals/prop-vibe-roomer/inspire'));
    expect(inspireReq.request.body).toEqual({ actorId: 'actor-alisa', delta: 5 });
    inspireReq.flush({ ...MOCK_PROPOSALS[0], inspirationScore: 23 });
    await Promise.resolve();
    const leadersRefresh = httpMock.expectOne((r) => r.url.endsWith('/proposals/seasons/leaders'));
    leadersRefresh.flush([]);
    await inspirePromise;

    const splitPromise = component.handleSplitByZeus('prop-vibe-roomer');
    const verdictReq = httpMock.expectOne((r) => r.url.endsWith('/proposals/prop-vibe-roomer/verdict'));
    expect(verdictReq.request.body.status).toBe('SPLIT_BY_ZEUS');
    verdictReq.flush({ ...MOCK_PROPOSALS[0], status: 'SPLIT_BY_ZEUS' });
    await Promise.resolve();
    const leadersRefresh2 = httpMock.expectOne((r) => r.url.endsWith('/proposals/seasons/leaders'));
    leadersRefresh2.flush([]);
    await splitPromise;

    expect(component.filteredProposals()[0].status).toBe('SPLIT_BY_ZEUS');
  });

  it('should load skill-based hero recommendations and appoint heroes to a proposal', async () => {
    const recPromise = component.handleRequestRecommendations('prop-vibe-roomer');
    const recReq = httpMock.expectOne((r) =>
      r.url.endsWith('/proposals/prop-vibe-roomer/recommended-heroes'),
    );
    recReq.flush([
      {
        actor: {
          id: 'actor-berkhoven',
          handle: 'berkhoven_friend',
          name: 'Берховен',
          title: 'Senior',
          avatarIcon: 'berkhoven',
          accentColor: 'indigo',
          tower: 'WATER',
        },
        score: 48,
        fitPercent: 80,
        matchedSkills: [],
        matchedKeywords: ['реактивный'],
        suggestedRole: 'Разделение реактивных потоков',
        reasons: ['Навык [5/5]: Разделение реактивных потоков'],
      },
    ]);
    await recPromise;
    expect(component.recommendedByProposal()['prop-vibe-roomer']?.length).toBe(1);

    const appointPromise = component.handleAppointHeroes({
      proposalId: 'prop-vibe-roomer',
      assignments: [
        { actorId: 'actor-berkhoven', role: 'Разделение реактивных потоков', shareBps: 10000 },
      ],
    });
    const verdictReq = httpMock.expectOne((r) => r.url.endsWith('/proposals/prop-vibe-roomer/verdict'));
    expect(verdictReq.request.body.status).toBe('IN_PROGRESS');
    expect(verdictReq.request.body.assignments.length).toBe(1);
    verdictReq.flush({ ...MOCK_PROPOSALS[0], status: 'IN_PROGRESS' });
    await Promise.resolve();
    const leadersRefresh = httpMock.expectOne((r) => r.url.endsWith('/proposals/seasons/leaders'));
    leadersRefresh.flush([]);
    await appointPromise;

    expect(component.filteredProposals()[0].status).toBe('IN_PROGRESS');
  });
});
