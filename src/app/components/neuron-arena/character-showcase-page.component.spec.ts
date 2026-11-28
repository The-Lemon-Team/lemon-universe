import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { CharacterShowcasePageComponent } from './character-showcase-page.component';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { NeuronArenaService } from '../../core/services/neuron-arena.service';

describe('CharacterShowcasePageComponent', () => {
  let fixture: ComponentFixture<CharacterShowcasePageComponent>;

  const mockShowcaseData = {
    actor: {
      id: 'actor-alisa',
      handle: 'alisa_quantum',
      flowId: 'flow-actor-alisa',
      name: 'Алиса',
      title: 'Дизайнер Влажных Облачков',
      category: 'HUMAN' as const,
      categoryLabel: 'Земля (EARTH)',
      avatarIcon: 'alisa',
      accentColor: 'violet' as const,
      rankLabel: 'Хранитель Элемента',
      quote: 'Добавим влажных облачков!',
      paradoxPhilosophy: 'Природа и уют',
      favoriteDesire: 'Прогулка с фото',
      affinities: ['земля', 'дизайн'],
      tower: 'EARTH' as const,
      traits: { charisma: 89, analytical: 99, rebelVersus: 65 },
      voicePitch: 1.1,
      voiceRate: 1.05,
      sampleVoices: { support: 'Да', counter: 'Нет', paradox: 'Баланс' },
      isLead: false,
      voicesCount: 8,
    },
    folderPath: 'universe/characters/actor-alisa',
    seasonsFeedSlug: 'character-actor-alisa',
    assets: [
      {
        id: 'asset-1',
        actorId: 'actor-alisa',
        mediaAssetId: 'hub-1',
        slot: 'HERO_BANNER' as const,
        intent: 'showcase' as const,
        vectorTag: 'wet-clouds-ui',
        title: 'Облачка на закате',
        caption: 'Главный визуальный якорь',
        url: 'https://example.test/clouds.png',
        thumbnailUrl: 'https://example.test/clouds.png',
        filename: 'clouds.png',
        mimeType: 'image/png',
        sourceAssetId: null,
        style: null,
        prompt: null,
        tags: ['character:actor-alisa'],
        visibility: 'PUBLIC' as const,
        isFeatured: true,
        sortOrder: 0,
        usageCount: 2,
        source: 'SHOWCASE_DB' as const,
        createdAt: '2026-11-29T01:00:00.000Z',
      },
    ],
    views: [
      {
        id: 'view-1',
        boardId: 'board-tower-earth',
        dateKey: '2026-11-29',
        time: '01:30',
        type: 'proposal',
        actorId: 'actor-alisa',
        actorName: 'Алиса',
        title: 'Взгляд на влажные облачка',
        text: 'Эстетика природы для агентов',
        moodEmoji: '🌧️',
        tags: ['vector:wet-clouds-ui'],
        mediaAttachments: [],
        isPinnedToHero: true,
        votesCount: 5,
        seasonsNoteId: null,
        seasonsSyncedAt: null,
        createdAt: '2026-11-29T01:30:00.000Z',
      },
    ],
    developmentVectors: [
      {
        tag: 'wet-clouds-ui',
        label: 'wet-clouds-ui',
        source: 'NOTE' as const,
        notesCount: 1,
        assetsCount: 1,
      },
    ],
    seasonsFeed: { connected: true, total: 1, items: [] },
    agentBrief: {
      recommendedAssetIds: ['hub-1'],
      exampleDecisionsCount: 1,
      summaryPromptHint: 'Алиса (EARTH): Природа и уют',
    },
  };

  beforeEach(async () => {
    const mockShowcaseService = {
      showcase: () => mockShowcaseData,
      loading: () => false,
      error: () => null,
      submitting: () => false,
      loadShowcase: jasmine.createSpy('loadShowcase').and.resolveTo(),
      addAsset: jasmine.createSpy('addAsset').and.resolveTo(mockShowcaseData.assets[0]),
      toggleFeatured: jasmine.createSpy('toggleFeatured').and.resolveTo(),
      deleteAsset: jasmine.createSpy('deleteAsset').and.resolveTo(),
      publishViewNote: jasmine.createSpy('publishViewNote').and.resolveTo({}),
    };

    await TestBed.configureTestingModule({
      imports: [CharacterShowcasePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ actorId: 'actor-alisa' })) },
        },
        { provide: CharacterShowcaseService, useValue: mockShowcaseService },
        { provide: NeuronArenaService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CharacterShowcasePageComponent);
    fixture.detectChanges();
  });

  it('renders Alisa Character Showcase with assets, views, and agent brief', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Алиса · Character Showcase');
    expect(el.textContent).toContain('Облачка на закате');
    expect(el.textContent).toContain('Взгляд на влажные облачка');
    expect(el.textContent).toContain('character-actor-alisa');
  });
});
