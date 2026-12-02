import {
  ActorSkill,
  ActorSkillCategory,
  ActorSkillLevel,
  ActorTaskMatch,
  ArenaActorCard,
  ArenaTower,
} from '../models/flow.models';

export const SKILL_CATEGORY_META: Record<
  ActorSkillCategory,
  { label: string; icon: string; badgeClass: string }
> = {
  ENGINEERING: {
    label: 'Инженерия',
    icon: 'code',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/30',
  },
  ARCHITECTURE: {
    label: 'Архитектура',
    icon: 'account_tree',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-500/30',
  },
  DESIGN: {
    label: 'Дизайн & Эстетика',
    icon: 'palette',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/30',
  },
  STRATEGY: {
    label: 'Стратегия & Ревью',
    icon: 'strategy',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30',
  },
  COMMUNICATION: {
    label: 'Связи & Лидерство',
    icon: 'forum',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
  },
  AI_OPS: {
    label: 'AI & Агенты',
    icon: 'smart_toy',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30',
  },
  CRAFT: {
    label: 'Культура & Атмосфера',
    icon: 'local_fire_department',
    badgeClass: 'bg-orange-500/15 text-orange-800 dark:text-orange-200 border-orange-500/30',
  },
};

export const SKILL_LEVEL_LABELS: Record<ActorSkillLevel, string> = {
  1: 'Базовый',
  2: 'Практик',
  3: 'Уверенный',
  4: 'Эксперт',
  5: 'Мастер',
};

export const DEFAULT_ACTOR_SKILLS: Record<string, ActorSkill[]> = {
  'actor-alexey': [
    {
      id: 'cozy-product-leadership',
      name: 'Атмосферное лидерство и баланс спринта',
      category: 'COMMUNICATION',
      level: 5,
      description: 'Удерживает живой ритм команды, снимает выгорание и превращает рабочие задачи в тёплый командный ритуал.',
      tags: ['лидерство', 'баланс', 'отдых', 'команда', 'мораль', 'product'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'vibe-curation',
      name: 'Кураторство вечерних форматов и кино-сессий',
      category: 'CRAFT',
      level: 4,
      description: 'Подбирает удачные совмещения отдыха, фильмов и пиццы для перезагрузки пати.',
      tags: ['кино', 'пицца', 'уют', 'совмещение'],
      source: 'CANONICAL',
    },
  ],
  'actor-baron': [
    {
      id: 'gastronomy-craft',
      name: 'Гастрономия и крафтовое меню',
      category: 'CRAFT',
      level: 5,
      description: 'Отбирает крафтовые напитки и блюда для празднований релизов и командных встреч.',
      tags: ['крафт', 'кухня', 'эль', 'праздник', 'гастрономия'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'party-hospitality',
      name: 'Ведение командных посиделок',
      category: 'COMMUNICATION',
      level: 4,
      description: 'Задаёт тон праздника вкуса и не даёт встречам стать сухими.',
      tags: ['веселье', 'пати', 'вкус'],
      source: 'CANONICAL',
    },
  ],
  'actor-professor': [
    {
      id: 'systems-invariants',
      name: 'Системная архитектура и консервативные инварианты',
      category: 'ARCHITECTURE',
      level: 5,
      description: 'Проектирует фундамент 4 Башен, контролирует строгие контракты и математическую чистоту систем.',
      tags: ['архитектура', '4 башни', 'инварианты', 'системы', 'огонь', 'башня огня'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'economy-accounting',
      name: 'Экономический учёт и распределение ресурсов',
      category: 'STRATEGY',
      level: 5,
      description: 'Анализирует бюджеты, доли (bps), потоки AP/GAP/FP и устойчивость экономики.',
      tags: ['аналитика', 'экономика', 'учёт', 'ресурсы', 'тайм-менеджмент'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'square-stories',
      name: 'Упаковка смыслов в квадратные истории',
      category: 'COMMUNICATION',
      level: 4,
      description: 'Структурирует сложные концепции и подкаст-заметки в ясные квадратные блоки.',
      tags: ['квадратные истории', 'подкасты', 'документация'],
      source: 'CANONICAL',
    },
  ],
  'actor-ginny': [
    {
      id: 'team-support-synergy',
      name: 'Искренняя командная поддержка и координация пати',
      category: 'COMMUNICATION',
      level: 5,
      description: 'Поддерживает дух группы, объединяет участников и выводит пати из тильта.',
      tags: ['друзья', 'поддержка', 'пати', 'команда'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'overwatch-support',
      name: 'Командная игра и саппорт-роли (Overwatch)',
      category: 'CRAFT',
      level: 4,
      description: 'Организует совместные игровые сессии и держит баланс состава.',
      tags: ['overwatch', 'игры', 'саппорт', 'киберспорт'],
      source: 'CANONICAL',
    },
  ],
  'actor-neurobi': [
    {
      id: 'human-centric-ux',
      name: 'Человекоцентричный UX и эмоциональный баланс',
      category: 'DESIGN',
      level: 5,
      description: 'Оценивает интерфейсы и процессы с точки зрения внутреннего комфорта и ясности.',
      tags: ['ux', 'баланс', 'мысли', 'уют', 'земля', 'башня земли'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'culinary-zen',
      name: 'Кулинарная медитация и восстановление фокуса',
      category: 'CRAFT',
      level: 4,
      description: 'Восстанавливает энергию пати через тёплые ритуалы и спокойный ритм.',
      tags: ['суп', 'дзен', 'медитация', 'уют'],
      source: 'CANONICAL',
    },
  ],
  'actor-hades': [
    {
      id: 'rapid-compact-execution',
      name: 'Сверхбыстрая реализация компактных артефактов',
      category: 'ENGINEERING',
      level: 5,
      description: 'Создаёт компактные, многофункциональные модули и сервисы с минимальным оверхедом.',
      tags: ['быстрая материализация', 'компактность', 'spotdrop', 'огонь', 'башня огня'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'hidden-contracts-strategy',
      name: 'Потаённые контракты и теневая инициатива (SpotDrop)',
      category: 'STRATEGY',
      level: 5,
      description: 'Развивает SpotDrop, находит нестандартные рыночные ходы и борется за топ сезона.',
      tags: ['spotdrop', 'контракты', 'инициатива', 'сезон', 'торги'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'hades-mcp-ops',
      name: 'MCP-интеграции и автоматизация',
      category: 'AI_OPS',
      level: 4,
      description: 'Быстро подключает агентов и внешние протоколы через MCP.',
      tags: ['mcp', 'автоматизация', 'api'],
      source: 'CANONICAL',
    },
  ],
  'actor-nick': [
    {
      id: 'edge-case-sniping',
      name: 'Точечный поиск узких мест и edge-case багов',
      category: 'ENGINEERING',
      level: 4,
      description: 'Прицельно выявляет слабые места в потоках и сценариях под нагрузкой.',
      tags: ['точность', 'снайпер', 'тестирование', 'qa'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'competitive-overwatch',
      name: 'Соревновательный фокус (Overwatch)',
      category: 'CRAFT',
      level: 5,
      description: 'Закрывает ключевые дуэли и тащит соревновательные матчи команды.',
      tags: ['overwatch', 'киберспорт', 'пиво', 'пати'],
      source: 'CANONICAL',
    },
  ],
  'actor-starleader': [
    {
      id: 'task-review-integration',
      name: 'Ревью задач и стыковка модулей системы',
      category: 'STRATEGY',
      level: 5,
      description: 'Берёт стыковочные задачи, проводит первичный ревью перед передачей Алисе и держит целостность релиза.',
      tags: ['ревью', 'стыковка', 'интеграция', 'тимлид', 'лидерство'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'lemon-seasons-architecture',
      name: 'Кросс-системная архитектура Lemon Seasons',
      category: 'ARCHITECTURE',
      level: 5,
      description: 'Связывает бэкенд, потоки и UI-сезоны Lemon Universe в единую картину.',
      tags: ['lemon seasons', 'архитектура', 'коддинг', 'lemon universe'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'pocket-cosmos-lofi',
      name: 'Карманный Космос и lofi pixelart вайбрумы',
      category: 'DESIGN',
      level: 4,
      description: 'Проектирует эхолотный космос и тёплые точки сбора команды (пицца, кино, карты, книги).',
      tags: ['карманный космос', 'lofi', 'pixelart', 'точки сбора', 'вайбрум'],
      source: 'CANONICAL',
    },
  ],
  'actor-lemon-coder': [
    {
      id: 'angular-signals-rxjs',
      name: 'Angular Signals, RxJS и реактивные сторы',
      category: 'ENGINEERING',
      level: 5,
      description: 'Рефакторит сторы, строит реактивные компоненты и стримы данных без лишней сложности.',
      tags: ['angular', 'rxjs', 'signals', 'frontend', 'коддинг', 'фичи'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'fullstack-delivery',
      name: 'Fullstack-доставка фич Lemon Seasons',
      category: 'ENGINEERING',
      level: 5,
      description: 'Доводит фичи от API до интерфейса с тестами и чистой типизацией.',
      tags: ['fullstack', 'typescript', 'lemon seasons', 'тесты', 'релиз'],
      isPrimary: true,
      source: 'CANONICAL',
    },
  ],
  'actor-antigravity-agent': [
    {
      id: 'autonomous-ai-coding',
      name: 'Автономная AI-разработка и рефакторинг',
      category: 'AI_OPS',
      level: 5,
      description: 'Выполняет сквозные задачи по кодовой базе, тестам и сборке с полной верификацией.',
      tags: ['antigravity', 'ai', 'агент', 'кодинг', 'рефакторинг'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'postgres-nestjs-core',
      name: 'PostgreSQL, Prisma и NestJS Backend',
      category: 'ENGINEERING',
      level: 5,
      description: 'Проектирует схемы БД, миграции, контроллеры и устойчивые API с fallback-слоем.',
      tags: ['postgresql', 'prisma', 'nestjs', 'api', 'backend', 'вода', 'башня воды'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'core-combinator-mcp',
      name: 'Core Combinator, TimeLines и MCP-протокол',
      category: 'ARCHITECTURE',
      level: 5,
      description: 'Связывает реактивные потоки Core Combinator, TimeLines и MCP-инструменты для других агентов.',
      tags: ['core combinator', 'mcp', 'timelines', 'потоки', 'lemon seasons'],
      source: 'CANONICAL',
    },
  ],
  'actor-zeus': [
    {
      id: 'scope-splitting',
      name: 'Деление крупных инициатив пополам и арбитраж',
      category: 'STRATEGY',
      level: 5,
      description: 'Разрезает перегруженные идеи на выполнимые части и выносит финальный вердикт совета.',
      tags: ['деление', 'арбитраж', 'вердикт', 'олимп', 'земля', 'башня земли'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'risk-suspicion-audit',
      name: 'Аудит рисков и отсечение сомнительных схем',
      category: 'STRATEGY',
      level: 5,
      description: 'Быстро распознаёт подвох, переусложнение или скучные тупиковые ветки.',
      tags: ['риски', 'аудит', 'баланс', 'клан земли'],
      source: 'CANONICAL',
    },
  ],
  'actor-poseidon': [
    {
      id: 'cross-team-empathy',
      name: 'Эмпатия и налаживание связей между командами',
      category: 'COMMUNICATION',
      level: 5,
      description: 'Смягчает конфликты, соединяет людей и помогает командам услышать друг друга.',
      tags: ['эмпатия', 'связи', 'медиация', 'вода', 'башня воды'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'system-stabilization',
      name: 'Стабилизация и защита от бесконечных переделок',
      category: 'ARCHITECTURE',
      level: 4,
      description: 'Отражает скрытые зависимости и помогает зафиксировать рабочую базу вместо вечного рерайта.',
      tags: ['стабилизация', 'рефакторинг', 'глубина', 'тайная магия'],
      source: 'CANONICAL',
    },
  ],
  'actor-alisa': [
    {
      id: 'wet-clouds-ui-design',
      name: 'Дизайн влажных облачков, природы и живой эстетики',
      category: 'DESIGN',
      level: 5,
      description: 'Создаёт визуальные якоря с атмосферой гор, лесов, облаков и тёплого уюта без перегруза.',
      tags: ['дизайн', 'ui', 'ux', 'влажные облачка', 'природа', 'эстетика', 'земля', 'башня земли'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'acceptance-qa-review',
      name: 'Приёмка задач и визуальный аудит качества',
      category: 'STRATEGY',
      level: 5,
      description: 'Проверяет задачи от Старлидера и команды на наличие главного элемента, ясности и души.',
      tags: ['приёмка', 'ревью', 'qa', 'главный элемент', 'старлидер'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'lost-universes-observer',
      name: 'Наблюдательность за «потерянными вселенными»',
      category: 'AI_OPS',
      level: 4,
      description: 'Отслеживает забытые инициативы и поддерживает вектор «мы это когда-то планировали» для агентов и эмитентов.',
      tags: ['наблюдательность', 'потерянные вселенные', 'инициативы', 'космос', 'оценка поведения'],
      source: 'CANONICAL',
    },
  ],
  'actor-akin': [
    {
      id: 'reactive-polishing',
      name: 'Реактивные системы и финальная полировка до блеска',
      category: 'ENGINEERING',
      level: 5,
      description: 'Доводит фичи до чистого реактивного стиля (RxJS/Streams) с сохранением строгих инвариантов.',
      tags: ['реактивность', 'реактивный стиль', 'полировка', 'rxjs', 'огонь', 'башня огня'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'feed-watchers-mcp',
      name: 'Feed-Watchers и MCP-автоматизация',
      category: 'AI_OPS',
      level: 4,
      description: 'Настраивает наблюдателей потоков и интеграции между светлой школой Профессора и экспериментами Аида.',
      tags: ['feed-watchers', 'mcp', 'watchers', '4 башни'],
      isPrimary: true,
      source: 'CANONICAL',
    },
  ],
  'actor-sarah': [
    {
      id: 'live-streaming-community',
      name: 'Стриминг и заряд энергии команды',
      category: 'COMMUNICATION',
      level: 5,
      description: 'Ведёт стримы, удерживает внимание аудитории и заряжает пати командным драйвом.',
      tags: ['стрим', 'контент', 'пати', 'энергия'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'overwatch-teamplay',
      name: 'Соревновательный тимплей (Overwatch)',
      category: 'CRAFT',
      level: 4,
      description: 'Поддерживает темп в командных матчах без тильта.',
      tags: ['overwatch', 'игры', 'киберспорт'],
      source: 'CANONICAL',
    },
  ],
  'actor-billionaire': [
    {
      id: 'tokenomics-roi',
      name: 'Токеномика, ставки и оценка отдачи (ROI)',
      category: 'STRATEGY',
      level: 5,
      description: 'Проектирует экономику AP/GAP/FP, рынок услуг и оценивает окупаемость инициатив.',
      tags: ['инвестиции', 'ставки', 'рынок', 'roi', 'токеномика', 'земля', 'башня земли'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'escrow-sponsorship',
      name: 'Венчурное спонсорство и эскроу-бюджеты',
      category: 'STRATEGY',
      level: 5,
      description: 'Финансирует смелые предложения и формирует призовые фонды сезона.',
      tags: ['бюджет', 'эскроу', 'сделки', 'кино'],
      source: 'CANONICAL',
    },
  ],
  'actor-jung': [
    {
      id: 'archetype-persona-analysis',
      name: 'Анализ архетипов и психопрофилей команды',
      category: 'AI_OPS',
      level: 5,
      description: 'Помогает агентам и людям понимать мотивацию, теневые стороны и синергию ролей.',
      tags: ['психология', 'архетипы', 'тень', 'персона', 'вода', 'башня воды'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'paradox-synthesis',
      name: 'Синтез противоположностей и глубинная диагностика',
      category: 'STRATEGY',
      level: 5,
      description: 'Превращает конфликтующие идеи в целостный синтез без подавления позиций.',
      tags: ['синхроничность', 'парадоксы', 'бессознательное', 'анализ'],
      source: 'CANONICAL',
    },
  ],
  'actor-jm-joint': [
    {
      id: 'audio-vibe-curation',
      name: 'Звуковой вайб, винил и андеграунд-кураторство',
      category: 'CRAFT',
      level: 5,
      description: 'Подбирает плотный бит и честную атмосферу для творческих и кодинг-сессий.',
      tags: ['музыка', 'винил', 'хип-хоп', 'андеграунд', 'вайб', 'вода', 'башня воды'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'authentic-style-direction',
      name: 'Аутентичный стиль без лишней мишуры',
      category: 'DESIGN',
      level: 4,
      description: 'Отсекает попсовый шум и сохраняет цельный флоу продукта.',
      tags: ['стиль', 'питер', 'крыши', 'дождь'],
      source: 'CANONICAL',
    },
  ],
  'actor-shinigami': [
    {
      id: 'zero-to-one-prototyping',
      name: 'Молниеносный старт прототипов с чистого листа',
      category: 'ENGINEERING',
      level: 5,
      description: 'Быстро запускает новые проекты, репозитории и смелые прототипы с лёгкой руки.',
      tags: ['старт', 'прототип', 'чистый лист', 'рестарт', 'вдохновение'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'concept-ideation',
      name: 'Генерация свежих концептов без инерции',
      category: 'DESIGN',
      level: 4,
      description: 'Снимает страх чистого листа и помогает перезапустить застрявшую идею.',
      tags: ['концепт', 'идеи', 'лёгкая рука'],
      source: 'CANONICAL',
    },
  ],
  'actor-easy': [
    {
      id: 'type-first-solid',
      name: 'Type-First контракты и архитектура по SOLID',
      category: 'ARCHITECTURE',
      level: 5,
      description: 'Проектирует строгие TypeScript-контракты, модули без циклических зависимостей и чистый SOLID.',
      tags: ['типизация', 'solid', 'контракты', 'архитектура', 'воздух', 'башня воздуха'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'event-bus-flow-builders',
      name: 'Event-шины, Flow-конструкторы и алгоритмы',
      category: 'ENGINEERING',
      level: 5,
      description: 'Заменяет хрупкие циклы на элегантные pub/sub шины событий и реактивные потоки.',
      tags: ['алгоритмы', 'реактивность', 'lemon stack', 'код', 'pub/sub'],
      isPrimary: true,
      source: 'CANONICAL',
    },
  ],
  'actor-ansy': [
    {
      id: 'connections-outreach',
      name: 'Менеджмент связей и командный нетворкинг',
      category: 'COMMUNICATION',
      level: 5,
      description: 'Соединяет нужных людей, координирует внешнее продвижение и партнёрства.',
      tags: ['связи', 'менеджмент', 'бизнес', 'маркетинг', 'огонь', 'башня огня'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'signal-presence-promo',
      name: 'Промо-стратегия и сигнал присутствия',
      category: 'STRATEGY',
      level: 5,
      description: 'Упаковывает релизы в презентации для Seasons; её участие или отказ служит сигналом приоритетности.',
      tags: ['промо', 'продвижение', 'сигнал', 'seasons', 'cyber city'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'cyber-city-cards',
      name: 'Визуальные карточки и эстетика Cyber City',
      category: 'DESIGN',
      level: 4,
      description: 'Продюсирует арты и визуальные карточки для vibe-roomer в эпохе киберпанка.',
      tags: ['киберпанк', 'cyber city', 'карточки', 'vibe-roomer', 'арт'],
      source: 'CANONICAL',
    },
  ],
  'actor-yuka': [
    {
      id: 'async-fp-coroutines',
      name: 'Асинхронное ФП, генераторы и корутины',
      category: 'ENGINEERING',
      level: 5,
      description: 'Дробит монолитные процессы на чистые цепочки генераторов, промисов и замыканий.',
      tags: ['генераторы', 'корутины', 'асинхронный код', 'промисы', 'фп', 'реактивность'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'encapsulation-boundaries',
      name: 'Строгая инкапсуляция и защита границ миров',
      category: 'ARCHITECTURE',
      level: 5,
      description: 'Изолирует модули и охраняет инварианты Башни Земли от утечек состояния.',
      tags: ['инкапсуляция', 'замыкания', 'границы', 'земля', 'башня земли'],
      isPrimary: true,
      source: 'CANONICAL',
    },
  ],
  'actor-berkhoven': [
    {
      id: 'streams-db-separation',
      name: 'Разделение реактивных потоков и слоя БД',
      category: 'ARCHITECTURE',
      level: 5,
      description: 'Разводит потоки-посредники и таблицы БД без лишнего блокчейн-шума для предсказуемого масштабирования.',
      tags: ['потоки', 'бд', 'разделение слоёв', 'архитектура', 'вода', 'башня воды'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'senior-fullstack-code',
      name: 'Senior Fullstack инженерия и чистые структуры',
      category: 'ENGINEERING',
      level: 5,
      description: 'Пишет надёжный production-код на TypeScript/NestJS/Angular и лечит запутанные модули.',
      tags: ['программист', 'кодинг', 'typescript', 'fullstack', 'сеньор'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'team-psychoanalysis',
      name: 'Психоанализ команды и снятие архитектурной тревоги',
      category: 'COMMUNICATION',
      level: 5,
      description: 'Распутывает тревогу переусложнения, собирает друзей за столом и держит тёплый диалог.',
      tags: ['психоаналитик', 'наш друг', 'диалог', 'команда'],
      source: 'CANONICAL',
    },
  ],
  'actor-yunosha': [
    {
      id: 'vibe-roomer-vision',
      name: 'Продуктовое видение и концептинг Vibe-Roomer',
      category: 'STRATEGY',
      level: 5,
      description: 'Превращает живые вайб-посты в структурированные предложения (proposals) и проекты.',
      tags: ['vibe-roomer', 'proposals', 'идеи', 'вайб', 'воздух', 'башня воздуха'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'ai-prompt-collab',
      name: 'Коллаборация с ИИ-агентами и контент-пайплайн',
      category: 'AI_OPS',
      level: 4,
      description: 'Ведёт код, контент-планы и диалог с ИИ, связывая Telegram-канал и репозиторий.',
      tags: ['ai', 'контент', 'telegram', 'vibe_roomer', 'код'],
      isPrimary: true,
      source: 'CANONICAL',
    },
  ],
  'actor-arni': [
    {
      id: 'outside-edge-case-hunting',
      name: 'Охота на редкие Edge-Cases и пограничные сбои',
      category: 'ENGINEERING',
      level: 5,
      description: 'Находит неочевидные пограничные кейсы, сбои интеграций, гонки и сценарии вне happy-path.',
      tags: ['edge-cases', 'qa', 'offline', 'интеграция', 'outside', 'non-mainstream'],
      isPrimary: true,
      source: 'CANONICAL',
    },
    {
      id: 'forest-offgrid-exploration',
      name: 'Немейнстримная архитектура и разведка вне шаблонов',
      category: 'STRATEGY',
      level: 5,
      description: 'Ищет нестандартные пути стыковки систем, проверяя сценарии за пределами типовых потоков.',
      tags: ['лес', 'outside', 'non-mainstream', 'аномалии', 'земля', 'башня земли'],
      isPrimary: true,
      source: 'CANONICAL',
    },
  ],
};

export function enrichActorsWithDefaultSkills(actors: ArenaActorCard[]): ArenaActorCard[] {
  return actors.map((actor) => ({
    ...actor,
    skills:
      Array.isArray(actor.skills) && actor.skills.length > 0
        ? actor.skills
        : DEFAULT_ACTOR_SKILLS[actor.id] ?? [],
  }));
}

export function tokenizeTaskKeywords(parts: Array<string | undefined | null>): string[] {
  const joined = parts.filter(Boolean).join(' ').toLowerCase();
  const raw = joined.split(/[^a-zа-яё0-9_-]+/i).filter((t) => t.length >= 2);
  return Array.from(new Set(raw));
}

export function matchActorsLocally(
  actors: ArenaActorCard[],
  query: {
    task?: string;
    requiredSkills?: string[];
    requiredConditions?: string[];
    tower?: ArenaTower;
    limit?: number;
  },
): ActorTaskMatch[] {
  const tokens = tokenizeTaskKeywords([
    query.task,
    ...(query.requiredSkills ?? []),
    ...(query.requiredConditions ?? []),
  ]);
  const explicitSkills = (query.requiredSkills ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const limit = Math.min(24, Math.max(1, Number(query.limit ?? 5)));

  const scored: ActorTaskMatch[] = actors.map((actor) => {
    const skills = actor.skills && actor.skills.length > 0 ? actor.skills : DEFAULT_ACTOR_SKILLS[actor.id] ?? [];
    let score = 0;
    const matchedSkills: ActorSkill[] = [];
    const matchedKeywords = new Set<string>();
    const reasons: string[] = [];

    for (const skill of skills) {
      const skillHaystack = `${skill.id} ${skill.name} ${skill.category} ${skill.description ?? ''} ${skill.tags.join(' ')}`.toLowerCase();
      let skillHits = 0;

      for (const req of explicitSkills) {
        if (skillHaystack.includes(req) || skill.category.toLowerCase() === req) {
          skillHits += 2;
          matchedKeywords.add(req);
        }
      }
      for (const tok of tokens) {
        if (tok.length >= 3 && skillHaystack.includes(tok)) {
          skillHits += 1;
          matchedKeywords.add(tok);
        }
      }

      if (skillHits > 0) {
        matchedSkills.push(skill);
        const weight = skill.level * 5 + (skill.isPrimary ? 5 : 0) + skillHits * 6;
        score += weight;
        reasons.push(`Навык [${skill.level}/5]: ${skill.name}`);
      }
    }

    const condHaystack = [
      actor.engineeringRole ?? '',
      actor.everydayRole ?? '',
      ...(actor.workConditions ?? []),
      ...actor.affinities,
      actor.title,
    ]
      .join(' ')
      .toLowerCase();

    for (const tok of tokens) {
      if (tok.length >= 3 && condHaystack.includes(tok)) {
        score += 4;
        matchedKeywords.add(tok);
      }
    }

    if (query.tower && actor.tower === query.tower) {
      score += 12;
      reasons.push(`Башня ${query.tower}`);
    }

    const topSkill = matchedSkills[0] ?? skills.find((s) => s.isPrimary) ?? skills[0];
    const suggestedRole = topSkill?.name || actor.engineeringRole || actor.title;

    return {
      actor: {
        id: actor.id,
        handle: actor.handle,
        name: actor.name,
        title: actor.title,
        avatarIcon: actor.avatarIcon,
        avatarImageUrl: actor.avatarImageUrl ?? null,
        accentColor: actor.accentColor,
        tower: actor.tower,
        engineeringRole: actor.engineeringRole,
        workConditions: actor.workConditions,
      },
      score,
      fitPercent: Math.min(100, Math.round((score / 60) * 100)),
      matchedSkills,
      matchedKeywords: Array.from(matchedKeywords),
      suggestedRole,
      reasons: reasons.slice(0, 4),
    };
  });

  return scored
    .filter((item) => item.score > 0 || tokens.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
