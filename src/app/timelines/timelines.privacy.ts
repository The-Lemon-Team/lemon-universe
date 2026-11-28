import {
  BoardMemberRole,
  BoardPrivacy,
  TimelineBoard,
} from '../core/models/flow.models';

export interface BoardAccessContext {
  isAdmin?: boolean;
  isAgent?: boolean;
  isMcp?: boolean;
  isTokenAuth?: boolean;
}

function normalizeAccessContext(ctxOrAdmin: boolean | BoardAccessContext = false): BoardAccessContext {
  if (typeof ctxOrAdmin === 'boolean') {
    return { isAdmin: ctxOrAdmin };
  }
  return ctxOrAdmin ?? {};
}

export function getBoardPrivacy(board: Pick<TimelineBoard, 'privacy'>): BoardPrivacy {
  return board.privacy === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE';
}

export function isAgentAccessBlocked(
  board: Pick<TimelineBoard, 'allowAgents'>,
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  if (board.allowAgents !== false) return false;
  const ctx = normalizeAccessContext(ctxOrAdmin);
  return Boolean(ctx.isMcp || ctx.isAgent || ctx.isAdmin || ctx.isTokenAuth);
}

export function canViewBoard(
  board: TimelineBoard,
  profileId: string | null | undefined,
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(board, ctx)) return false;
  if (getBoardPrivacy(board) === 'PUBLIC') return true;
  if (!profileId) return false;
  if (board.ownerProfileId === profileId) return true;
  return (board.members ?? []).some(
    (m) => m.profileId === profileId && !(board.allowAgents === false && m.role === 'AGENT'),
  );
}

export function canPostToBoard(
  board: TimelineBoard,
  profileId: string | null | undefined,
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(board, ctx)) return false;
  if (!profileId) return false;
  if (board.ownerProfileId === profileId) return true;
  const member = (board.members ?? []).find((m) => m.profileId === profileId);
  if (member) {
    if (board.allowAgents === false && member.role === 'AGENT') return false;
    return member.role !== 'VIEWER' && member.canPost;
  }
  return getBoardPrivacy(board) === 'PUBLIC';
}

export function canManageBoardMembers(
  board: TimelineBoard,
  profileId: string | null | undefined,
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(board, ctx)) return false;
  if (ctx.isAdmin && getBoardPrivacy(board) === 'PUBLIC') return true;
  if (!profileId) return false;
  if (board.ownerProfileId === profileId) return true;
  const member = (board.members ?? []).find((m) => m.profileId === profileId);
  return Boolean(member && (member.role === 'OWNER' || member.role === 'EDITOR'));
}

export function validateCrossLinkAccess(
  sourceBoard: TimelineBoard,
  targetBoard: TimelineBoard,
  profileId: string | null | undefined,
  ctxOrAdmin: boolean | BoardAccessContext = false,
): { allowed: boolean; reason?: string } {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(sourceBoard, ctx) || isAgentAccessBlocked(targetBoard, ctx)) {
    return {
      allowed: false,
      reason: 'Доступ AI-агентов, MCP и токенов к этому приватному дневнику отключён.',
    };
  }

  if (sourceBoard.id === targetBoard.id) return { allowed: true };

  const srcPrivacy = getBoardPrivacy(sourceBoard);
  const tgtPrivacy = getBoardPrivacy(targetBoard);

  if (srcPrivacy !== tgtPrivacy) {
    return {
      allowed: false,
      reason: `Кросс-ссылка запрещена: разные уровни приватности (${srcPrivacy} → ${tgtPrivacy}). Разрешены ссылки только внутри одного поля видимости.`,
    };
  }

  if (ctx.isAdmin && srcPrivacy === 'PUBLIC' && tgtPrivacy === 'PUBLIC') {
    return { allowed: true };
  }

  if (!profileId) {
    return { allowed: false, reason: 'Не выбран активный профиль пользователя или агента.' };
  }

  const srcMember = (sourceBoard.members ?? []).find((m) => m.profileId === profileId);
  const canCrossLinkSource =
    sourceBoard.ownerProfileId === profileId ||
    (srcMember
      ? srcMember.canCrossLink &&
        srcMember.role !== 'VIEWER' &&
        !(sourceBoard.allowAgents === false && srcMember.role === 'AGENT')
      : canPostToBoard(sourceBoard, profileId, ctx));

  if (!canCrossLinkSource) {
    return {
      allowed: false,
      reason: 'У текущего профиля нет прав на отправку кросс-ссылок из этого TimeLine.',
    };
  }

  if (!canViewBoard(targetBoard, profileId, ctx)) {
    return {
      allowed: false,
      reason: 'Целевой приватный TimeLine недоступен: добавьте профиль в members целевого борда.',
    };
  }

  return { allowed: true };
}

export function roleLabel(role: BoardMemberRole): string {
  switch (role) {
    case 'OWNER':
      return 'Владелец';
    case 'EDITOR':
      return 'Редактор';
    case 'AGENT':
      return 'AI-Агент';
    case 'VIEWER':
      return 'Наблюдатель';
    default:
      return 'Участник';
  }
}
