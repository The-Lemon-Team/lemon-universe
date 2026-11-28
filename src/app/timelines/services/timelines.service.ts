import { Injectable, inject } from '@angular/core';
import {
  BehaviorSubject,
  Observable,
  combineLatest,
  distinctUntilChanged,
  map,
  shareReplay,
  tap,
} from 'rxjs';
import {
  ArenaAccentColor,
  ArenaActorCard,
  BoardMemberRole,
  BoardPrivacy,
  CloudDayNote,
  CloudItemType,
  FlowStatus,
  FlowType,
  NoteWeatherSnapshot,
  NoteWorldMomentSnapshot,
  TimelineBoard,
  TimelineBoardKind,
  TimelineBoardMember,
  TimelineBoardMode,
  TimelineMediaAttachment,
  TimelineNodeCrossRef,
} from '../../core/models/flow.models';
import { ApiService } from '../../core/services/api.service';
import { NeuronArenaService } from '../../core/services/neuron-arena.service';
import { ProfileService } from '../../core/services/profile.service';
import { SeasonsTimelineBridgeService } from '../../core/services/seasons-timeline-bridge.service';
import { mergeNoteTags, syncTagsOnTextEdit } from '../../core/utils/hashtag.utils';

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
  з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu',
  я: 'ya',
};

/** Transliterates Cyrillic to Latin and strips non-ASCII characters for URL-safe slugs. */
function toAsciiSlug(value: string, fallback: string): string {
  const transliterated = value
    .toLowerCase()
    .split('')
    .map((ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .join('');
  return (
    transliterated
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}
import {
  canManageBoardMembers,
  canPostToBoard,
  canViewBoard,
  getBoardPrivacy,
  validateCrossLinkAccess,
} from '../timelines.privacy';

const AGENT_DEFAULT_ID = 'a7e49c10-9100-4b22-a811-9000a6e17001';

@Injectable({ providedIn: 'root' })
export class TimelinesService {
  private readonly api = inject(ApiService);
  private readonly profileService = inject(ProfileService);
  private readonly arena = inject(NeuronArenaService);
  private readonly seasonsBridge = inject(SeasonsTimelineBridgeService);

  private readonly boardsSubject = new BehaviorSubject<TimelineBoard[]>([]);
  private readonly notesSubject = new BehaviorSubject<CloudDayNote[]>([]);
  private readonly boardsLoadedSubject = new BehaviorSubject<boolean>(false);
  private readonly notesLoadedSubject = new BehaviorSubject<boolean>(false);
  private readonly activeBoardIdSubject = new BehaviorSubject<string>('board-global-day');
  private readonly statusMessageSubject = new BehaviorSubject<string | null>(null);
  private pendingBoardIdOrSlug: string | null = null;

  readonly allBoards$: Observable<TimelineBoard[]> = this.boardsSubject.asObservable();
  readonly allNotes$: Observable<CloudDayNote[]> = this.notesSubject.asObservable();
  readonly boardsLoaded$: Observable<boolean> = this.boardsLoadedSubject.asObservable();
  readonly notesLoaded$: Observable<boolean> = this.notesLoadedSubject.asObservable();
  readonly activeBoardId$: Observable<string> = this.activeBoardIdSubject.asObservable();
  readonly statusMessage$: Observable<string | null> = this.statusMessageSubject.asObservable();
  readonly actors$: Observable<ArenaActorCard[]> = this.arena.actors$;

  readonly visibleBoards$: Observable<TimelineBoard[]> = combineLatest([
    this.allBoards$,
    this.profileService.activeProfile$,
  ]).pipe(
    map(([boards, profile]) =>
      boards.filter(
        (b) =>
          !b.isArchived &&
          canViewBoard(b, profile.id, {
            isAdmin: Boolean(profile.isAdmin),
            isAgent: profile.playerType === 'AGENT',
          }),
      ),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly activeBoard$: Observable<TimelineBoard | null> = combineLatest([
    this.visibleBoards$,
    this.activeBoardId$,
  ]).pipe(
    map(([boards, id]) => boards.find((b) => b.id === id) ?? boards[0] ?? null),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  constructor() {
    this.profileService.activeProfileId$
      .pipe(distinctUntilChanged())
      .subscribe((profileId) => {
        this.refreshFromBackend(profileId);
      });
  }

  private getAccessCtx() {
    const profile = this.profileService.currentProfile;
    return {
      isAdmin: Boolean(profile?.isAdmin),
      isAgent: profile?.playerType === 'AGENT',
    };
  }

  clearStatus(): void {
    this.statusMessageSubject.next(null);
  }

  setStatus(msg: string): void {
    this.statusMessageSubject.next(msg);
  }

  private formatApiError(err: unknown, fallback: string): string {
    const anyErr = err as { error?: { message?: string | string[] }; message?: string } | null;
    const msg = anyErr?.error?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join('; ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof anyErr?.message === 'string' && anyErr.message.trim()) return anyErr.message;
    return fallback;
  }

  refreshFromBackend(profileId = this.profileService.currentProfileId): void {
    this.boardsLoadedSubject.next(false);
    this.notesLoadedSubject.next(false);

    this.api.getTimelineBoards(profileId).subscribe({
      next: (remoteBoards) => {
        const boards = Array.isArray(remoteBoards) ? remoteBoards : [];
        this.boardsSubject.next(boards);
        this.boardsLoadedSubject.next(true);

        const accessCtx = this.getAccessCtx();
        const visible = boards.filter((b) => !b.isArchived && canViewBoard(b, profileId, accessCtx));
        if (this.pendingBoardIdOrSlug) {
          const pending = visible.find(
            (b) => b.id === this.pendingBoardIdOrSlug || b.slug === this.pendingBoardIdOrSlug,
          );
          if (pending) {
            this.activeBoardIdSubject.next(pending.id);
            return;
          }
        }

        const active = this.activeBoardIdSubject.value;
        if (visible.length > 0 && !visible.some((b) => b.id === active)) {
          this.activeBoardIdSubject.next(visible[0].id);
        }
      },
      error: (err) => {
        this.boardsLoadedSubject.next(true);
        this.setStatus(this.formatApiError(err, 'Не удалось загрузить доски TimeLines с сервера.'));
      },
    });

    this.api.getTimelineNotes({ profileId }).subscribe({
      next: (remoteNotes) => {
        this.notesSubject.next(Array.isArray(remoteNotes) ? remoteNotes : []);
        this.notesLoadedSubject.next(true);
      },
      error: (err) => {
        this.notesLoadedSubject.next(true);
        this.setStatus(this.formatApiError(err, 'Не удалось загрузить заметки TimeLines с сервера.'));
      },
    });
  }

  fetchNoteById(noteId: string): Observable<CloudDayNote & { boardSlug?: string }> {
    return this.api.getTimelineNoteById(noteId, this.profileService.currentProfileId).pipe(
      tap((note) => this.upsertLoadedNote(note)),
    );
  }

  upsertLoadedNote(note: CloudDayNote): void {
    const existing = this.notesSubject.value;
    const idx = existing.findIndex((n) => n.id === note.id);
    if (idx >= 0) {
      this.notesSubject.next([
        ...existing.slice(0, idx),
        { ...existing[idx], ...note },
        ...existing.slice(idx + 1),
      ]);
      return;
    }
    this.notesSubject.next([note, ...existing]);
  }

  selectBoard(boardIdOrSlug: string): void {
    const raw = (boardIdOrSlug || '').trim();
    if (!raw) return;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }

    this.pendingBoardIdOrSlug = decoded;
    const boards = this.boardsSubject.value;
    const found =
      boards.find((b) => b.id === raw || b.id === decoded) ??
      boards.find((b) => b.slug === raw || b.slug === decoded);

    const accessCtx = this.getAccessCtx();
    if (found && canViewBoard(found, this.profileService.currentProfileId, accessCtx)) {
      if (this.activeBoardIdSubject.value !== found.id) {
        this.activeBoardIdSubject.next(found.id);
      }
    }
  }

  canPost(board: TimelineBoard): boolean {
    return canPostToBoard(
      board,
      this.profileService.currentProfileId,
      this.getAccessCtx(),
    );
  }

  canManageMembers(board: TimelineBoard): boolean {
    return canManageBoardMembers(
      board,
      this.profileService.currentProfileId,
      this.getAccessCtx(),
    );
  }

  createBoard(input: {
    title: string;
    description?: string;
    hashtags?: string[];
    icon?: string;
    colorTheme?: ArenaAccentColor;
    boardKind?: TimelineBoardKind;
    boardMode?: TimelineBoardMode;
    privacy?: BoardPrivacy;
    allowAgents?: boolean;
    defaultActorId?: string;
    seasonsFeedSlug?: string;
    memberProfileIds?: string[];
  }): TimelineBoard {
    const ownerProfileId = this.profileService.currentProfileId;
    const cleanTitle = input.title.trim() || 'Новый TimeLine';
    const slugBase = toAsciiSlug(cleanTitle, `timeline-${Date.now()}`);
    const id = `board-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const slug = `${slugBase}-${Math.random().toString(36).slice(2, 5)}`;
    const mode: TimelineBoardMode = input.boardMode || 'DIARY';
    const privacy: BoardPrivacy = input.privacy || 'PRIVATE';
    const allowAgents = input.allowAgents !== false;

    const members: TimelineBoardMember[] = [
      {
        id: `m-${Date.now()}-owner`,
        boardId: id,
        profileId: ownerProfileId,
        role: 'OWNER',
        canPost: true,
        canCrossLink: true,
      },
      ...(input.memberProfileIds || [])
        .filter((pid) => pid && pid !== ownerProfileId)
        .map((pid, idx) => ({
          id: `m-${Date.now()}-${idx}`,
          boardId: id,
          profileId: pid,
          role: (pid === AGENT_DEFAULT_ID ? 'AGENT' : 'MEMBER') as BoardMemberRole,
          canPost: true,
          canCrossLink: true,
        })),
    ];

    const cleanDescription = input.description?.trim() || '';
    const mergedHashtags = mergeNoteTags(cleanDescription, input.hashtags);

    const newBoard: TimelineBoard = {
      id,
      slug,
      title: cleanTitle,
      description: cleanDescription,
      hashtags: mergedHashtags,
      icon: input.icon || (mode === 'DIARY' ? 'menu_book' : mode === 'AGENT_SUMMARY' ? 'smart_toy' : 'timeline'),
      colorTheme: input.colorTheme || (mode === 'DIARY' ? 'emerald' : mode === 'AGENT_SUMMARY' ? 'violet' : 'amber'),
      vibeId: mode === 'AGENT_SUMMARY' ? 'SYNTHWAVE' : mode === 'DIARY' ? 'NATURE_ZEN' : 'CHRONO_DAYFLOW',
      boardKind: input.boardKind || (mode === 'AGENT_SUMMARY' ? 'CODING_SESSIONS' : 'CUSTOM_PROJECT'),
      boardMode: mode,
      privacy,
      allowAgents,
      ownerProfileId,
      defaultActorId: input.defaultActorId || undefined,
      members,
      flowId: `flow-${id}`,
      flowType: FlowType.CONTEXT,
      flowStatus: FlowStatus.ACTIVE,
      seasonsStreamSlug: 'lemon-universe',
      seasonsFeedSlug: input.seasonsFeedSlug?.trim() || `universe-${slugBase}`,
      isDefault: false,
    };

    const prevBoards = this.boardsSubject.value;
    const prevActiveId = this.activeBoardIdSubject.value;
    const next = [...prevBoards, newBoard];
    this.boardsSubject.next(next);
    this.pendingBoardIdOrSlug = newBoard.id;
    this.activeBoardIdSubject.next(newBoard.id);

    this.api
      .createTimelineBoard(
        { ...newBoard, memberProfileIds: input.memberProfileIds },
        ownerProfileId,
      )
      .subscribe({
        next: (saved) => {
          const updated = this.boardsSubject.value.map((b) => (b.id === newBoard.id ? saved : b));
          this.boardsSubject.next(updated);
          if (this.activeBoardIdSubject.value === newBoard.id) {
            this.pendingBoardIdOrSlug = saved.id;
            this.activeBoardIdSubject.next(saved.id);
          }
        },
        error: (err) => {
          this.boardsSubject.next(this.boardsSubject.value.filter((b) => b.id !== newBoard.id));
          if (this.activeBoardIdSubject.value === newBoard.id) {
            this.activeBoardIdSubject.next(prevActiveId);
          }
          this.setStatus(this.formatApiError(err, 'Не удалось создать доску на сервере.'));
        },
      });

    return newBoard;
  }

  updateBoard(
    boardId: string,
    patch: {
      title?: string;
      description?: string;
      hashtags?: string[];
      boardMode?: TimelineBoardMode;
      privacy?: BoardPrivacy;
      allowAgents?: boolean;
      defaultActorId?: string | null;
      seasonsFeedSlug?: string;
      isArchived?: boolean;
    },
  ): void {
    const profileId = this.profileService.currentProfileId;
    const prevBoards = this.boardsSubject.value;
    const next = prevBoards.map((b) => {
      if (b.id !== boardId) return b;
      const nextDescription = patch.description !== undefined ? patch.description : b.description;
      const nextHashtags =
        patch.hashtags !== undefined
          ? mergeNoteTags(nextDescription || '', patch.hashtags)
          : patch.description !== undefined
            ? syncTagsOnTextEdit(b.description || '', patch.description || '', b.hashtags || [])
            : b.hashtags;
      return {
        ...b,
        ...patch,
        hashtags: nextHashtags,
        defaultActorId: patch.defaultActorId ?? b.defaultActorId,
      };
    });
    this.boardsSubject.next(next);

    this.api.updateTimelineBoard(boardId, patch, profileId).subscribe({
      next: (saved) => {
        const synced = this.boardsSubject.value.map((b) => (b.id === boardId ? saved : b));
        this.boardsSubject.next(synced);
      },
      error: (err) => {
        this.boardsSubject.next(prevBoards);
        this.setStatus(this.formatApiError(err, 'Не удалось обновить настройки доски на сервере.'));
      },
    });
  }

  upsertMember(
    boardId: string,
    dto: { profileId: string; role: BoardMemberRole; canPost: boolean; canCrossLink: boolean },
  ): void {
    const callerId = this.profileService.currentProfileId;
    const prevBoards = this.boardsSubject.value;
    const next = prevBoards.map((b) => {
      if (b.id !== boardId) return b;
      const existing = b.members || [];
      const idx = existing.findIndex((m) => m.profileId === dto.profileId);
      const updatedMember: TimelineBoardMember = {
        id: idx >= 0 ? existing[idx].id : `m-${Date.now()}`,
        boardId,
        profileId: dto.profileId,
        role: dto.role,
        canPost: dto.role === 'VIEWER' ? false : dto.canPost,
        canCrossLink: dto.role === 'VIEWER' ? false : dto.canCrossLink,
      };
      const members =
        idx >= 0
          ? [...existing.slice(0, idx), { ...existing[idx], ...updatedMember }, ...existing.slice(idx + 1)]
          : [...existing, updatedMember];
      return { ...b, members };
    });
    this.boardsSubject.next(next);

    this.api.upsertBoardMember(boardId, dto, callerId).subscribe({
      next: (members) => {
        const synced = this.boardsSubject.value.map((b) =>
          b.id === boardId ? { ...b, members } : b,
        );
        this.boardsSubject.next(synced);
      },
      error: (err) => {
        this.boardsSubject.next(prevBoards);
        this.setStatus(this.formatApiError(err, 'Не удалось обновить участника доски на сервере.'));
      },
    });
  }

  removeMember(boardId: string, targetProfileId: string): void {
    const callerId = this.profileService.currentProfileId;
    const prevBoards = this.boardsSubject.value;
    const next = prevBoards.map((b) =>
      b.id === boardId
        ? { ...b, members: (b.members || []).filter((m) => m.profileId !== targetProfileId) }
        : b,
    );
    this.boardsSubject.next(next);

    this.api.removeBoardMember(boardId, targetProfileId, callerId).subscribe({
      next: (members) => {
        const synced = this.boardsSubject.value.map((b) =>
          b.id === boardId ? { ...b, members } : b,
        );
        this.boardsSubject.next(synced);
      },
      error: (err) => {
        this.boardsSubject.next(prevBoards);
        this.setStatus(this.formatApiError(err, 'Не удалось удалить участника доски на сервере.'));
      },
    });
  }

  addNote(input: {
    board: TimelineBoard;
    actor: ArenaActorCard;
    dateKey: string;
    time: string;
    type: CloudItemType;
    title?: string;
    text: string;
    tags?: string[];
    mediaAttachments?: TimelineMediaAttachment[];
    replyToNote?: CloudDayNote | null;
    sharedWithGroup?: boolean;
    weather?: NoteWeatherSnapshot | null;
    worldMoment?: NoteWorldMomentSnapshot | null;
  }): CloudDayNote | null {
    const profileId = this.profileService.currentProfileId;
    if (!canPostToBoard(input.board, profileId, this.getAccessCtx())) {
      this.setStatus('Нет прав на добавление записей в этот приватный TimeLine.');
      return null;
    }

    const [hh, mm] = (input.time || '12:00').split(':').map(Number);
    const timeMinutes = (hh || 0) * 60 + (mm || 0);
    const profileName = this.profileService.currentProfile?.displayName || 'Пользователь';

    const privacy = getBoardPrivacy(input.board);
    const mergedTags = mergeNoteTags(input.text, input.tags);
    const newNote: CloudDayNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      boardId: input.board.id,
      dateKey: input.dateKey,
      time: input.time,
      timeMinutes,
      type: input.type,
      actorId: input.actor.id,
      actorName: input.actor.name,
      actorAvatar: input.actor.avatarIcon,
      actorAccent: input.actor.accentColor,
      actorTitle: input.actor.title,
      authorProfileId: profileId,
      authorProfileName: profileName,
      title: input.title?.trim() || undefined,
      text: input.text.trim(),
      tags: mergedTags,
      mediaAttachments: input.mediaAttachments || [],
      supporters: [input.actor.id],
      votesCount: 1,
      moodEmoji: input.type === 'thought' ? '💭' : input.type === 'proposal' ? '💡' : '⚡',
      createdAt: new Date().toISOString(),
      visibility: privacy,
      replyToNoteId: input.replyToNote?.id,
      replyToAuthorName: input.replyToNote?.actorName,
      replyToTextSnippet: input.replyToNote?.text.slice(0, 60),
      seasonsFeedSlug: input.board.seasonsFeedSlug,
      sharedWithGroup: Boolean(input.sharedWithGroup),
      ...(input.weather ? { weather: input.weather } : {}),
      ...(input.worldMoment ? { worldMoment: input.worldMoment } : {}),
    };

    const prevNotes = this.notesSubject.value;
    const next = [newNote, ...prevNotes];
    this.notesSubject.next(next);

    // Записываем в UI-ленту сразу без дублирующего remote ingest — backend `POST /timelines/notes` сам вызовет `SeasonsBridgeService`.
    this.seasonsBridge.recordTimelineNoteToFeed(newNote, input.board, { skipRemoteIngest: true });

    this.api.createTimelineNote(newNote, profileId).subscribe({
      next: (saved) => {
        const synced = this.notesSubject.value.map((n) =>
          n.id === newNote.id ? { ...n, ...saved } : n,
        );
        this.notesSubject.next(synced);
        this.seasonsBridge.markNoteSynced(
          newNote.id,
          Boolean(saved.seasonsSynced ?? saved.seasonsNoteId),
        );
      },
      error: (err) => {
        this.notesSubject.next(this.notesSubject.value.filter((n) => n.id !== newNote.id));
        this.setStatus(this.formatApiError(err, 'Не удалось сохранить запись на сервере.'));
      },
    });

    return newNote;
  }

  updateNote(
    noteId: string,
    dto: {
      title?: string;
      text?: string;
      type?: CloudItemType;
      moodEmoji?: string;
      tags?: string[];
      mediaAttachments?: TimelineMediaAttachment[];
      weather?: NoteWeatherSnapshot | null;
      worldMoment?: NoteWorldMomentSnapshot | null;
    },
  ): void {
    const profileId = this.profileService.currentProfileId;
    const prevNotes = this.notesSubject.value;
    const optimistic = prevNotes.map((n) => {
      if (n.id !== noteId) return n;
      const nextText = dto.text !== undefined ? dto.text : n.text;
      const nextTags =
        dto.tags !== undefined
          ? mergeNoteTags(nextText, dto.tags)
          : dto.text !== undefined
            ? syncTagsOnTextEdit(n.text || '', nextText, n.tags || [])
            : n.tags;
      return {
        ...n,
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.text !== undefined ? { text: dto.text } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.moodEmoji !== undefined ? { moodEmoji: dto.moodEmoji } : {}),
        ...(nextTags !== undefined ? { tags: nextTags } : {}),
        ...(dto.mediaAttachments !== undefined ? { mediaAttachments: dto.mediaAttachments } : {}),
        ...(dto.weather !== undefined ? { weather: dto.weather } : {}),
        ...(dto.worldMoment !== undefined ? { worldMoment: dto.worldMoment } : {}),
      };
    });
    this.notesSubject.next(optimistic);

    this.api.updateTimelineNote(noteId, dto, profileId).subscribe({
      next: (saved) => {
        const synced = this.notesSubject.value.map((n) =>
          n.id === noteId ? { ...n, ...saved } : n,
        );
        this.notesSubject.next(synced);
        const board = this.boardsSubject.value.find((b) => b.id === saved.boardId);
        if (board) {
          this.seasonsBridge.recordTimelineNoteToFeed(saved, board, {
            skipRemoteIngest: true,
            syncedToRemote: Boolean(saved.seasonsSynced ?? saved.seasonsNoteId),
          });
        }
      },
      error: (err) => {
        this.notesSubject.next(prevNotes);
        this.setStatus(this.formatApiError(err, 'Не удалось обновить запись на сервере.'));
      },
    });
  }

  togglePinNote(noteId: string, isPinned: boolean): void {
    const profileId = this.profileService.currentProfileId;
    const prevNotes = this.notesSubject.value;
    const optimisticPinnedAt = isPinned ? new Date().toISOString() : null;
    this.notesSubject.next(
      prevNotes.map((n) =>
        n.id === noteId ? { ...n, isPinned, pinnedAt: optimisticPinnedAt } : n,
      ),
    );

    this.api.pinTimelineNote(noteId, isPinned, profileId).subscribe({
      next: (saved) => {
        this.notesSubject.next(
          this.notesSubject.value.map((n) => (n.id === noteId ? { ...n, ...saved } : n)),
        );
      },
      error: (err) => {
        this.notesSubject.next(prevNotes);
        this.setStatus(this.formatApiError(err, 'Не удалось изменить закрепление сообщения.'));
      },
    });
  }

  retrySyncSeasons(noteId: string): void {
    const profileId = this.profileService.currentProfileId;
    this.api.syncNoteToSeasons(noteId, profileId).subscribe({
      next: (res) => {
        const updated = this.notesSubject.value.map((n) =>
          n.id === noteId
            ? {
                ...n,
                seasonsNoteId: res.seasonsNoteId || n.seasonsNoteId,
                seasonsExternalId: res.seasonsExternalId || n.seasonsExternalId,
                seasonsAccountId: res.seasonsAccountId || n.seasonsAccountId,
                seasonsSyncedAt: res.seasonsSyncedAt || n.seasonsSyncedAt,
                seasonsSynced: res.synced,
                seasonsSyncError: res.error,
              }
            : n,
        );
        this.notesSubject.next(updated);
        this.seasonsBridge.markNoteSynced(noteId, res.synced);
        if (res.synced) {
          this.setStatus('Запись успешно синхронизирована с Lemon Seasons.');
        } else if (res.error) {
          this.setStatus(`Seasons sync error: ${res.error}`);
        }
      },
      error: (err) => {
        this.setStatus(
          this.formatApiError(err, 'Не удалось связаться с backend для синхронизации Seasons.'),
        );
      },
    });
  }

  shareNoteWithGroup(noteId: string, shared: boolean): void {
    const profileId = this.profileService.currentProfileId;
    const prevNotes = this.notesSubject.value;
    const optimistic = prevNotes.map((n) =>
      n.id === noteId ? { ...n, sharedWithGroup: shared } : n,
    );
    this.notesSubject.next(optimistic);

    this.api.shareNoteWithBoardGroup(noteId, { shared }, profileId).subscribe({
      next: (res) => {
        const updated = this.notesSubject.value.map((n) =>
          n.id === noteId
            ? {
                ...n,
                sharedWithGroup: res.sharedWithGroup,
                seasonsNoteId: res.seasonsNoteId || n.seasonsNoteId,
              }
            : n,
        );
        this.notesSubject.next(updated);
        this.setStatus(
          res.sharedWithGroup
            ? `NoteShare включён для участников группы (${res.sharedCount} расшарено).`
            : 'Доступ NoteShare для группы отозван.',
        );
      },
      error: (err) => {
        this.notesSubject.next(prevNotes);
        this.setStatus(this.formatApiError(err, 'Не удалось изменить доступ NoteShare на сервере.'));
      },
    });
  }

  deleteNote(noteId: string): void {
    const profileId = this.profileService.currentProfileId;
    const prevNotes = this.notesSubject.value;
    const next = prevNotes.filter((n) => n.id !== noteId);
    this.notesSubject.next(next);

    this.api.deleteTimelineNote(noteId, profileId).subscribe({
      error: (err) => {
        this.notesSubject.next(prevNotes);
        this.setStatus(this.formatApiError(err, 'Не удалось удалить запись на сервере.'));
      },
    });
  }

  getCompatibleCrossLinkCandidates(sourceBoard: TimelineBoard): CloudDayNote[] {
    const profileId = this.profileService.currentProfileId;
    const accessCtx = this.getAccessCtx();
    const srcPrivacy = getBoardPrivacy(sourceBoard);
    const compatibleBoards = new Set(
      this.boardsSubject.value
        .filter(
          (b) =>
            !b.isArchived &&
            b.id !== sourceBoard.id &&
            getBoardPrivacy(b) === srcPrivacy &&
            canViewBoard(b, profileId, accessCtx),
        )
        .map((b) => b.id),
    );

    return this.notesSubject.value
      .filter((n) => compatibleBoards.has(n.boardId || 'board-global-day'))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  attachCrossLink(
    sourceBoard: TimelineBoard,
    sourceNote: CloudDayNote,
    targetBoard: TimelineBoard,
    targetNote: CloudDayNote,
    relationLabel?: string,
  ): { ok: boolean; reason?: string } {
    const profileId = this.profileService.currentProfileId;
    const check = validateCrossLinkAccess(sourceBoard, targetBoard, profileId, this.getAccessCtx());
    if (!check.allowed) {
      this.setStatus(check.reason || 'Кросс-ссылка запрещена правилами приватности.');
      return { ok: false, reason: check.reason };
    }

    const crossRef: TimelineNodeCrossRef = {
      id: `crosslink-${sourceNote.id}-${targetNote.id}`,
      targetBoardId: targetBoard.id,
      targetBoardTitle: targetBoard.title,
      targetBoardIcon: targetBoard.icon,
      targetNoteId: targetNote.id,
      targetDateKey: targetNote.dateKey,
      targetTime: targetNote.time,
      targetActorId: targetNote.actorId,
      targetActorName: targetNote.actorName,
      targetActorAvatar: targetNote.actorAvatar,
      targetTitle: targetNote.title,
      targetSnippet: targetNote.text.slice(0, 140),
      relationLabel: relationLabel || `Ссылка · ${targetBoard.title}`,
      sessionStatus: targetBoard.flowStatus === 'ACTIVE' ? 'ACTIVE' : 'COMPLETED',
    };

    const prevNotes = this.notesSubject.value;
    const next = prevNotes.map((n) => {
      if (n.id !== sourceNote.id) return n;
      const existing = n.crossRefs || [];
      return {
        ...n,
        crossRefs: [...existing.filter((r) => r.targetNoteId !== targetNote.id), crossRef],
      };
    });
    this.notesSubject.next(next);

    this.api
      .createCrossLink(
        {
          sourceBoardId: sourceBoard.id,
          sourceNoteId: sourceNote.id,
          targetBoardId: targetBoard.id,
          targetNoteId: targetNote.id,
          relationLabel: crossRef.relationLabel,
          previewCache: crossRef,
        },
        profileId,
      )
      .subscribe({
        error: (err) => {
          this.notesSubject.next(prevNotes);
          this.setStatus(this.formatApiError(err, 'Не удалось сохранить кросс-ссылку на сервере.'));
        },
      });

    return { ok: true };
  }

  async uploadMediaFile(
    file: File,
    boardPrivacy: BoardPrivacy,
    caption?: string,
  ): Promise<TimelineMediaAttachment> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    return new Promise((resolve, reject) => {
      this.api
        .uploadSeasonsMedia({
          filename: file.name,
          mimeType: file.type || 'image/png',
          dataBase64: dataUrl,
          caption: caption || file.name,
          boardPrivacy,
          authorProfileId: this.profileService.currentProfileId,
          folderPath: 'universe/timelines',
        })
        .subscribe({
          next: (res) => {
            resolve(res.attachment);
          },
          error: (err) => {
            const msg = this.formatApiError(err, 'Не удалось загрузить медиафайл на сервер.');
            this.setStatus(msg);
            reject(new Error(msg));
          },
        });
    });
  }

  runAgentSummaryFlow(input: {
    agentProfileId: string;
    sourceBoard: TimelineBoard;
    targetBoard?: TimelineBoard | null;
    actor: ArenaActorCard;
    title: string;
    text: string;
    tags?: string[];
  }): { ok: boolean; reason?: string } {
    if (input.targetBoard) {
      const check = validateCrossLinkAccess(
        input.targetBoard,
        input.sourceBoard,
        input.agentProfileId,
        { ...this.getAccessCtx(), isAgent: true },
      );
      if (!check.allowed) {
        return { ok: false, reason: check.reason };
      }
    }

    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const timeMinutes = now.getHours() * 60 + now.getMinutes();

    const summaryNote: CloudDayNote = {
      id: `note-agent-${Date.now()}`,
      boardId: input.sourceBoard.id,
      dateKey,
      time,
      timeMinutes,
      type: 'action',
      actorId: input.actor.id,
      actorName: input.actor.name,
      actorAvatar: input.actor.avatarIcon,
      actorAccent: input.actor.accentColor,
      actorTitle: input.actor.title,
      authorProfileId: input.agentProfileId,
      authorProfileName: '🤖 Игрок-Агент (AI Guild)',
      title: input.title.trim() || 'Сводка Агента',
      text: input.text.trim(),
      tags: Array.from(new Set(['agent-summary', ...(input.tags || [])])),
      supporters: [input.actor.id],
      votesCount: 1,
      moodEmoji: '🤖',
      createdAt: now.toISOString(),
      visibility: getBoardPrivacy(input.sourceBoard),
      seasonsFeedSlug: input.sourceBoard.seasonsFeedSlug,
    };

    const prevNotes = this.notesSubject.value;
    const nextNotes = [summaryNote, ...prevNotes];

    if (input.targetBoard) {
      const anchorNote: CloudDayNote = {
        ...summaryNote,
        id: `note-anchor-${Date.now()}`,
        boardId: input.targetBoard.id,
        visibility: getBoardPrivacy(input.targetBoard),
        seasonsFeedSlug: input.targetBoard.seasonsFeedSlug,
        moodEmoji: '🔗',
        text: input.text.trim().slice(0, 220),
        crossRefs: [
          {
            id: `crosslink-agent-${Date.now()}`,
            targetBoardId: input.sourceBoard.id,
            targetBoardTitle: input.sourceBoard.title,
            targetBoardIcon: input.sourceBoard.icon,
            targetNoteId: summaryNote.id,
            targetDateKey: dateKey,
            targetTime: time,
            targetActorId: summaryNote.actorId,
            targetActorName: summaryNote.actorName,
            targetActorAvatar: summaryNote.actorAvatar,
            targetTitle: summaryNote.title,
            targetSnippet: summaryNote.text.slice(0, 140),
            relationLabel: `Сводка агента · ${input.sourceBoard.title}`,
            sessionStatus: 'ACTIVE',
          },
        ],
      };
      nextNotes.unshift(anchorNote);
      this.seasonsBridge.recordTimelineNoteToFeed(anchorNote, input.targetBoard, {
        skipRemoteIngest: true,
      });
    }

    this.notesSubject.next(nextNotes);
    this.seasonsBridge.recordTimelineNoteToFeed(summaryNote, input.sourceBoard, {
      skipRemoteIngest: true,
    });

    this.api
      .postAgentSummary({
        agentProfileId: input.agentProfileId,
        sourceBoardId: input.sourceBoard.id,
        targetBoardId: input.targetBoard?.id,
        actorId: input.actor.id,
        title: input.title,
        text: input.text,
        dateKey,
        time,
        tags: input.tags,
      })
      .subscribe({
        next: () => {
          this.seasonsBridge.markNoteSynced(summaryNote.id, true);
        },
        error: (err) => {
          this.notesSubject.next(prevNotes);
          this.setStatus(this.formatApiError(err, 'Не удалось сохранить сводку агента на сервере.'));
        },
      });

    return { ok: true };
  }
}
