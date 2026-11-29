import { Observable } from 'rxjs';
import { NoteWeatherSnapshot } from '../weather/weather.models';
import { NoteWorldMomentSnapshot } from '../watchers/watchers.models';

export type { NoteWeatherSnapshot, NoteWorldMomentSnapshot };

export type AppMode = 'party' | 'arena' | 'home' | 'code' | 'core';
export type PlayerType = 'HUMAN' | 'AGENT' | 'GM';

export interface Profile {
  id: string;
  handle: string;
  displayName: string;
  avatarIcon?: string;
  playerType?: PlayerType;
  isAdmin?: boolean;
  defaultFeedSlug?: string;
  seasonsUserId?: string | null;
  hasSeasonsKey?: boolean;
  createdAt: string;
}

export interface SeasonsFeedNoteItem {
  id: string;
  externalId?: string | null;
  title?: string | null;
  summary?: string | null;
  content?: string | null;
  type?: string;
  privacy?: string;
  feedId?: string | null;
  author?: string | null;
  startDate?: string | null;
  tags?: string[];
  createdAt?: string;
  images?: TimelineMediaAttachment[];
}

export enum FlowType {
  CONTEXT = 'CONTEXT',
  MUTEX = 'MUTEX',
  OBSERVER = 'OBSERVER',
  FSM = 'FSM',
  TIMER = 'TIMER',
  CIRCUIT_BREAKER = 'CIRCUIT_BREAKER',
  BATCH = 'BATCH',
  PROJECTION = 'PROJECTION',
}

export enum FlowStatus {
  INACTIVE = 'INACTIVE',
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  PROCESSING = 'PROCESSING',
}

export interface Tag {
  id: string;
  name: string;
  colorHex?: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  profileId?: string | null;
  /** ltree path, e.g. 'home.supplies' or 'workspace.core' */
  path: string;
  createdAt: string;
  updatedAt: string;
  children?: Folder[];
  isExpanded?: boolean;
}

export interface FsmConfig {
  initial: string;
  states: Record<
    string,
    {
      label: string;
      badgeColor: string;
      transitions: Array<{
        event: string;
        target: string;
        ui: { buttonLabel: string; icon?: string; intent: string };
      }>;
    }
  >;
}

export interface Flow {
  id: string;
  name: string;
  description?: string;
  type: FlowType;
  status: FlowStatus;
  isExclusive: boolean;
  folderId: string | null;
  profileId?: string | null;
  tags: Tag[];
  config?: FsmConfig | any;
  orchestratorRules?: any;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFlowPayload {
  name: string;
  description?: string;
  type: FlowType;
  isExclusive?: boolean;
  folderId?: string | null;
  profileId?: string | null;
  tags?: string[];
  config?: unknown;
  orchestratorRules?: unknown;
}

export interface FlowRowState {
  flow: Flow;
  /** Frontend-only addition: isolated per-row flow stream (for reactive config/state updates). */
  flow$: Observable<Flow>;
  /** Frontend-only addition: isolated per-row status stream (drives the badge). */
  status$: Observable<FlowStatus>;
  isActive$: Observable<boolean>;
  currentDuration$: Observable<number>;
}

/* ---------- Frontend view models (not part of the backend contract) ---------- */

export interface FlowMetrics {
  registered: number;
  executing: number;
  paused: number;
  standby: number;
}

/** Folder enriched for rendering the nested tree from the flat ltree list. */
export interface FolderNode extends Folder {
  children: FolderNode[];
  isExpanded: boolean;
  isSelected: boolean;
  depth: number;
  /** Number of flows in this folder subtree. */
  flowCount: number;
  /** Whether any flow in this subtree is actively running. */
  hasActiveFlow: boolean;
}

export interface TagWithCount extends Tag {
  flowCount: number;
  isSelected: boolean;
}

/* ---------- Core Combinator Rules & Chronicle Contracts ---------- */

export interface FlowScheduleWindow {
  days: number[];
  start: string;
  end: string;
}

export interface FlowOrchestratorRules {
  onConflict?: 'reject' | 'pause';
  leaseTimeoutSeconds?: number;
  schedule?: {
    enabled?: boolean;
    windows: FlowScheduleWindow[];
  };
}

export interface FlowSessionRecord {
  id: string;
  flowId: string;
  startedAt: string;
  endedAt?: string | null;
  closedBy?: string | null;
}

export interface FlowEventRecord {
  id: string;
  flowId: string;
  source: string;
  eventType: string;
  payload: Record<string, unknown>;
  activeFlowSessionIds: string[];
  createdAt: string;
}

/* ---------- Imperative App «Lemon Home» View Models ---------- */

export interface RoomTask {
  id: string;
  title: string;
  room: string;
  done: boolean;
  createdAt: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high';
}

export interface HomeWidgetMeta {
  kind?: 'supply' | 'routine';
  icon?: string;
  room?: string;
  expectedDays?: number;
  unitHint?: string;
  scheduleLabel?: string;
  brand?: string;
  price?: string;
  note?: string;
  currentQty?: number;
  maxQty?: number;
  unit?: string;
  step?: number;
  daysPerUnit?: number;
}

export interface HomeWidgetView {
  flow: Flow;
  kind: 'supply' | 'routine';
  icon: string;
  room: string;
  expectedDays: number;
  unitHint: string;
  scheduleLabel?: string;
  brand?: string;
  price?: string;
  note?: string;
  isInStock: boolean;
  daysSinceUpdate: number;
  folderPath: string;
  currentQty: number;
  maxQty: number;
  unit: string;
  step: number;
  daysPerUnit: number;
  percentage: number;
}

/* ---------- Imperative App «Lemon Code Lab» View Models ---------- */

export interface CodeTaskTestLog {
  test: string;
  error?: string;
  stack?: string;
}

export interface CodeTaskMeta {
  id: string;
  slug: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  testSuite?: string;
  repoId?: string;
  repoPath?: string;
  status?: 'PASSED' | 'FAILED' | 'STUB' | 'IN_PROGRESS' | 'NEW';
  testsTotal?: number;
  testsPassed?: number;
  testsFailed?: number;
  testsSkipped?: number;
  durationMs?: number;
  lastLogs?: CodeTaskTestLog[];
  lastRunAt?: string;
}

export interface CodeTaskView {
  flow: Flow;
  meta: CodeTaskMeta;
  tags: string[];
  isActive: boolean;
  isPassed: boolean;
  isFailed: boolean;
  isStub: boolean;
  repoName?: string;
}

export interface CodeRepoView {
  id: string;
  name: string;
  localPath: string;
  folderId: string;
  folderPath: string;
  profileId: string | null;
  defaultTags: string[];
  tasksCount: number;
  passedCount: number;
  failedCount: number;
  lastSyncAt: string | null;
  isWatching: boolean;
}

/* ---------- Imperative App «Neuron Arena · Teambuilding & Paradoxes» View Models ---------- */

export type ArenaActorCategory = 'HUMAN' | 'MYTHIC' | 'CYBER' | 'SAGE';
export type ArenaAccentColor = 'amber' | 'emerald' | 'indigo' | 'rose' | 'cyan' | 'violet';
export type ArenaTower = 'FIRE' | 'AIR' | 'EARTH' | 'WATER';
export type ArenaVoiceSource = 'MANUAL_PUPPET' | 'AUDIO_VOICE' | 'NEURAL_DRAFT';
export type ArenaVoiceIntent = 'SUPPORT' | 'COUNTER_PROPOSE' | 'PARADOX_OPINION' | 'ANALYTICS';

export type ActorSkillCategory =
  | 'ENGINEERING'
  | 'ARCHITECTURE'
  | 'DESIGN'
  | 'STRATEGY'
  | 'COMMUNICATION'
  | 'AI_OPS'
  | 'CRAFT';

export type ActorSkillLevel = 1 | 2 | 3 | 4 | 5;

export interface ActorSkill {
  id: string;
  name: string;
  category: ActorSkillCategory;
  level: ActorSkillLevel;
  description?: string;
  tags: string[];
  isPrimary?: boolean;
  source?: 'CANONICAL' | 'CUSTOM' | 'AGENT';
}

export interface ActorTaskMatch {
  actor: {
    id: string;
    handle: string;
    name: string;
    title: string;
    avatarIcon: string;
    avatarImageUrl?: string | null;
    accentColor: ArenaAccentColor;
    tower?: ArenaTower;
    engineeringRole?: string;
    workConditions?: string[];
  };
  score: number;
  fitPercent: number;
  matchedSkills: ActorSkill[];
  matchedKeywords: string[];
  suggestedRole: string;
  reasons: string[];
}

export interface ArenaActorCard {
  id: string;
  handle: string;
  flowId: string;
  name: string;
  title: string;
  category: ArenaActorCategory;
  categoryLabel: string;
  avatarIcon: string;
  avatarImageUrl?: string | null;
  accentColor: ArenaAccentColor;
  rankLabel: string;
  quote: string;
  paradoxPhilosophy: string;
  favoriteDesire: string;
  affinities: string[];
  skills?: ActorSkill[];
  tower?: ArenaTower;
  engineeringRole?: string;
  everydayRole?: string;
  workConditions?: string[];
  traits: {
    charisma: number;
    analytical: number;
    rebelVersus: number;
  };
  voicePitch: number;
  voiceRate: number;
  sampleVoices: {
    support: string;
    counter: string;
    paradox: string;
  };
  isLead: boolean;
  voicesCount: number;
}

export interface ArenaVoiceEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorTitle: string;
  actorIcon: string;
  actorAccent: ArenaAccentColor;
  paradoxId: string;
  threadId?: string | null;
  threadTitle?: string | null;
  intent: ArenaVoiceIntent;
  sourceMode: ArenaVoiceSource;
  text: string;
  durationSec: number;
  audioDataUrl?: string;
  activeNeuronSessions: string[];
  createdAt: string;
}

export interface ArenaDesireCardMatchRecord {
  id: string;
  gameTitle: string;
  paradoxId: string;
  playedAt: string;
  outcome: 'WON' | 'LOST';
  votesReceived: number;
  totalGameVotes: number;
  winnerCardId: string;
  winnerCardTitle: string;
  opponentTitles: string[];
  note: string;
}

export interface ArenaDesireCard {
  id: string;
  flowId: string;
  title: string;
  category: string;
  description: string;
  icon: string;
  colorTheme: ArenaAccentColor;
  tags: string[];
  createdByActorName: string;
  gamesPlayed: number;
  winsCount: number;
  lossesCount: number;
  winRatePercent: number;
  totalHistoricalVotes: number;
  nemesisCardTitle?: string | null;
  nemesisScore?: string | null;
  analyticsInsight: string;
  matchHistory: ArenaDesireCardMatchRecord[];
  isInCurrentField: boolean;
}

export interface ArenaDeckAnalytics {
  totalGamesAnalyzed: number;
  topWinnerCard: ArenaDesireCard | null;
  mostPlayedCard: ArenaDesireCard | null;
  headlineConclusion: string;
  rivalryInsights: string[];
}

export interface ArenaDesireThread {
  id: string;
  desireCardId?: string;
  flowId: string;
  paradoxId: string;
  title: string;
  subtitle: string;
  icon: string;
  colorTheme: ArenaAccentColor;
  proposerActorId: string;
  proposerName: string;
  proposerIcon: string;
  supporterActorIds: string[];
  supporters: Array<{
    id: string;
    name: string;
    title: string;
    icon: string;
    accentColor: ArenaAccentColor;
  }>;
  votesCount: number;
  sharePercent: number;
  isLeading: boolean;
  isWinner?: boolean;
  tags: string[];
  voices: ArenaVoiceEntry[];
  createdAt: string;
  cardStats?: {
    gamesPlayed: number;
    winsCount: number;
    winRatePercent: number;
    nemesisCardTitle?: string | null;
    analyticsInsight: string;
  };
}

export interface ArenaPeriodSummary {
  resolvedAt: string;
  winnerThreadId: string;
  winnerTitle: string;
  winnerIcon: string;
  winnerColor: ArenaAccentColor;
  winnerSupporters: string[];
  totalVotes: number;
  totalVoices: number;
  competingThreads: Array<{
    id: string;
    title: string;
    icon: string;
    votes: number;
    sharePercent: number;
    proposerName: string;
    colorTheme: ArenaAccentColor;
  }>;
  teamSynthesis: string;
  paradoxVerdict: string;
  characterHighlights: Array<{
    actorId: string;
    actorName: string;
    actorTitle: string;
    actorIcon: string;
    accentColor: ArenaAccentColor;
    stance: string;
  }>;
}

export interface ArenaParadoxField {
  id: string;
  folderPath: string;
  title: string;
  occasionTag: string;
  contextStory: string;
  paradoxQuestion: string;
  status: 'ACTIVE_BATTLE' | 'RESOLVED';
  periodLabel: string;
  resolvedSummary?: ArenaPeriodSummary | null;
}

export interface NeuralTrainingSample {
  id: string;
  timestamp: string;
  actorHandle: string;
  actorName: string;
  actorCategory: ArenaActorCategory;
  neuronPath: string;
  activeSessionSnapshot: string[];
  stimulusParadox: string;
  competingDesires: string[];
  intent: ArenaVoiceIntent;
  chosenThread: string | null;
  voiceOutput: string;
  sourceMode: ArenaVoiceSource;
}

/* ---------- Combine Mode (Поле Времени, Активная Зона (Pin) и Карточки Истории Совмещений) ---------- */

export type ArenaGameSubMode = 'VERSUS' | 'COMBINE' | 'CLOUD';
export type CombineIdeaOutcome = 'PENDING' | 'HIT' | 'SO_SO' | 'BORED_REPLACED';

export interface CombineActivitySuggestion {
  id: string;
  desireCardId?: string;
  timeFieldId: string;
  title: string;
  subtitle: string;
  icon: string;
  colorTheme: ArenaAccentColor;
  actorId: string;
  actorName: string;
  actorTitle: string;
  actorIcon: string;
  actorAccent: ArenaAccentColor;
  pitchVoice: string;
  isPinned: boolean;
  pinnedAt?: string | null;
  unpinnedReason?: string | null;
  replacedByTitle?: string | null;
  replacesTitle?: string | null;
  outcome: CombineIdeaOutcome;
  outcomeNote?: string;
  createdAt: string;
}

export interface CombineTimeField {
  id: string;
  folderPath: string;
  title: string;
  baseActivity: string;
  baseIcon: string;
  durationLabel: string;
  contextDescription: string;
  status: 'ACTIVE_COMBINE' | 'SAVED_TO_HISTORY';
}

export interface CombineHistoryCard {
  id: string;
  timeFieldId: string;
  timeFieldTitle: string;
  baseActivity: string;
  baseIcon: string;
  durationLabel: string;
  savedAt: string;
  pinnedActivities: Array<{
    id: string;
    title: string;
    icon: string;
    actorName: string;
    actorIcon: string;
    colorTheme: ArenaAccentColor;
    outcome: CombineIdeaOutcome;
    note: string;
    replacesTitle?: string | null;
  }>;
  replacedActivities: Array<{
    id: string;
    title: string;
    icon: string;
    actorName: string;
    reason: string;
    replacedByTitle: string;
  }>;
  mostSuccessfulActorName: string;
  mostSuccessfulIdeaTitle: string;
  synthesisConclusion: string;
}

/* ---------- Imperative App «Chrono Cloud · Daily Character Notes & Timeline» View Models ---------- */

export type CloudItemType = 'thought' | 'proposal' | 'action';
export type NoteVisibility = 'PUBLIC' | 'PRIVATE' | 'GM_ONLY';
export type TimelineBoardKind = 'GLOBAL_DAY' | 'CODING_SESSIONS' | 'CUSTOM_PROJECT' | 'PARTY_ROOM';
export type BoardPrivacy = 'PUBLIC' | 'PRIVATE';
export type TimelineBoardMode = 'TIMELINE' | 'DIARY' | 'AGENT_SUMMARY' | 'PARTY_CLOUD';
export type BoardMemberRole = 'OWNER' | 'EDITOR' | 'MEMBER' | 'AGENT' | 'VIEWER';

export interface TimelineBoardMember {
  id: string;
  boardId: string;
  profileId: string;
  role: BoardMemberRole;
  canPost: boolean;
  canCrossLink: boolean;
  addedByProfileId?: string | null;
  createdAt?: string;
  profileHandle?: string;
  profileDisplayName?: string;
  profileAvatarIcon?: string;
  profilePlayerType?: PlayerType;
}

export interface TimelineMediaAttachment {
  url: string;
  thumbnailUrl?: string;
  filename?: string;
  mimeType?: string;
  sizeBytes?: number;
  width?: number | null;
  height?: number | null;
  caption?: string;
  alt?: string;
  isMain?: boolean;
  mediaAssetId?: string;
}

export interface TimelineBoard {
  id: string;
  slug: string;
  title: string;
  description: string;
  hashtags?: string[];
  icon: string;
  colorTheme: ArenaAccentColor;
  vibeId?: string;
  boardKind: TimelineBoardKind;
  boardMode?: TimelineBoardMode;
  privacy?: BoardPrivacy;
  allowAgents?: boolean;
  ownerProfileId?: string | null;
  defaultActorId?: string | null;
  isArchived?: boolean;
  members?: TimelineBoardMember[];
  flowId: string | null;
  flowType: FlowType;
  flowStatus: FlowStatus;
  activeSessionId?: string | null;
  seasonsStreamSlug: string;
  seasonsFeedSlug: string;
  isDefault?: boolean;
  notesCount?: number;
}

export interface TimelineNodeCrossRef {
  id?: string;
  targetBoardId: string;
  targetBoardTitle: string;
  targetBoardIcon: string;
  targetNoteId: string;
  targetDateKey: string;
  targetTime: string;
  targetActorId?: string;
  targetActorName: string;
  targetActorAvatar: string;
  targetTitle?: string;
  targetSnippet: string;
  relationLabel?: string;
  sessionStatus?: 'ACTIVE' | 'COMPLETED';
}

export interface SeasonsPersonalFeedEntry {
  id: string;
  externalId: string;
  boardId: string;
  boardTitle: string;
  boardIcon: string;
  feedSlug: string;
  streamSlug: string;
  origin: 'NEURON_PARTY' | 'CODING_AGENT';
  noteType: 'SINGLE' | 'EVENT' | 'DONE' | 'PERIOD';
  title: string;
  summary: string;
  content: string;
  actorId: string;
  actorName: string;
  actorAvatar: string;
  authorProfileId?: string;
  authorProfileName?: string;
  playerType?: PlayerType;
  dateKey: string;
  time: string;
  createdAt: string;
  tags: string[];
  crossRefs?: TimelineNodeCrossRef[];
  syncedToRemote?: boolean;
}

export interface NoteActorLike {
  actorId: string;
  actorName: string;
  avatarIcon?: string;
  moodEmoji?: string;
  accentColor?: ArenaAccentColor;
}

export interface CloudDayNote {
  id: string;
  boardId?: string;
  dateKey: string;
  time: string;
  timeMinutes: number;
  type: CloudItemType;
  actorId: string;
  actorName: string;
  actorAvatar: string;
  actorAccent: ArenaAccentColor;
  actorTitle?: string;
  title?: string;
  text: string;
  tags?: string[];
  supporters: string[];
  votesCount: number;
  moodEmoji?: string;
  createdAt: string;

  /* Hybrid Model fields: Player ownership, pins & cloud syncing */
  authorProfileId?: string;
  authorProfileName?: string;
  visibility?: NoteVisibility;
  isPinnedToHero?: boolean;
  isPinnedToCloud?: boolean;
  isPinned?: boolean;
  pinnedAt?: string | null;
  forkedFromNoteId?: string;
  forkedFromAuthorName?: string;

  /* Party Synergy & Character Likes */
  partyActorIds?: string[];
  partyActorNames?: string[];
  likedByActors?: NoteActorLike[];
  floatingTilt?: number;
  floatingDelay?: number;

  /* Sub-character (co-participant / соавтор) support */
  subActorId?: string;
  subActorName?: string;
  subActorAvatar?: string;
  subActorAccent?: ArenaAccentColor;

  /* Reply / Threading support */
  replyToNoteId?: string;
  replyToAuthorName?: string;
  replyToTextSnippet?: string;

  /* Multi-Timeline & Cross-Timeline Child Previews + Core Combinator & Seasons Sync */
  crossRefs?: TimelineNodeCrossRef[];
  parentCrossRef?: {
    sourceBoardId: string;
    sourceBoardTitle: string;
    sourceNoteId: string;
    sourceTime?: string;
    sourceActorName?: string;
  };
  seasonsNoteId?: string;
  seasonsExternalId?: string;
  seasonsAccountId?: string;
  seasonsFeedSlug?: string;
  seasonsSyncedAt?: string;
  seasonsSynced?: boolean;
  seasonsSyncError?: string;
  sharedWithGroup?: boolean;
  mediaAttachments?: TimelineMediaAttachment[];
  activeFlowSessionIds?: string[];
  /** Immutable weather snapshot captured once when the note was recorded. */
  weather?: NoteWeatherSnapshot | null;
  /** Immutable world moment snapshot (Lemon Watchers) captured once when the note was recorded. */
  worldMoment?: NoteWorldMomentSnapshot | null;
}

export interface CloudDateTab {
  dateKey: string;
  label: string;
  subLabel: string;
  isToday: boolean;
  notesCount: number;
}




