export interface UniverseInternalAppManifestItem {
  id: string;
  name: string;
  route: string;
  category: 'game' | 'productivity' | 'governance' | 'hub';
  description: string;
  icon: string;
  accentColor: string;
  dependsOn: string[];
}

export const UNIVERSE_INTERNAL_APPS: readonly UniverseInternalAppManifestItem[] = [
  {
    id: 'universe:party-hub',
    name: 'Party Suite Hub',
    route: '/party',
    category: 'hub',
    description: 'Игровое лобби, выбор режимов и мультикомнатный SSE-оркестратор',
    icon: 'celebration',
    accentColor: '#8b5cf6',
    dependsOn: ['lemon-universe', 'lemon-heroes', 'lemon-themes'],
  },
  {
    id: 'universe:arena',
    name: 'Neuron Arena',
    route: '/party/field',
    category: 'game',
    description: 'Игровое поле, Combine & Versus баттлы с живым голосованием',
    icon: 'swords',
    accentColor: '#a855f7',
    dependsOn: ['lemon-universe', 'lemon-heroes', 'universe:party-hub'],
  },
  {
    id: 'universe:chrono-cloud',
    name: 'Chrono-Cloud',
    route: '/party/cloud',
    category: 'game',
    description: 'Хроно-облако левитации: дневной таймлайн и реплики 30 персонажей',
    icon: 'cloud',
    accentColor: '#f59e0b',
    dependsOn: ['lemon-universe', 'lemon-heroes', 'lemon-seasons', 'universe:timelines'],
  },
  {
    id: 'universe:desire-cards',
    name: 'Desire Cards Deck',
    route: '/party/cards',
    category: 'game',
    description: 'Колода карточек досуга и конструктор активностей компании',
    icon: 'style',
    accentColor: '#d97706',
    dependsOn: ['lemon-universe', 'universe:arena'],
  },
  {
    id: 'universe:voice-studio',
    name: 'Voice Studio & AI Dataset',
    route: '/party/chronicle',
    category: 'game',
    description: 'Запись живых аудио-реплик, хроника споров и AI-датасет',
    icon: 'spatial_audio_off',
    accentColor: '#10b981',
    dependsOn: ['lemon-universe', 'lemon-media-hub', 'lemon-ai-service'],
  },
  {
    id: 'universe:roulette',
    name: 'Fortune Roulette',
    route: '/party/roulette',
    category: 'game',
    description: 'Колесо Фортуны: случайные сюжеты и быстрый старт спора на Арене',
    icon: 'casino',
    accentColor: '#f43f5e',
    dependsOn: ['lemon-universe', 'universe:arena', 'universe:desire-cards'],
  },
  {
    id: 'universe:timelines',
    name: 'TimeLines App',
    route: '/timelines',
    category: 'productivity',
    description: 'Дневники, PostgreSQL ltree ветки, сводки агентов, Seasons sync и MCP',
    icon: 'view_timeline',
    accentColor: '#0ea5e9',
    dependsOn: ['lemon-universe', 'lemon-seasons', 'lemon-media-hub', 'actions'],
  },
  {
    id: 'universe:proposals',
    name: 'Proposals Exchange',
    route: '/proposals',
    category: 'governance',
    description: 'Биржа предложений, ставки башен (Air/Earth/Water/Fire) и вердикты',
    icon: 'lightbulb',
    accentColor: '#eab308',
    dependsOn: ['lemon-universe', 'lemon-heroes', 'lemon-economy'],
  },
];
