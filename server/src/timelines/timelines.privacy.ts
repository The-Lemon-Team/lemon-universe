export type BoardPrivacy = 'PUBLIC' | 'PRIVATE';
export type TimelineBoardMode = 'TIMELINE' | 'DIARY' | 'AGENT_SUMMARY' | 'PARTY_CLOUD';
export type BoardMemberRole = 'OWNER' | 'EDITOR' | 'MEMBER' | 'AGENT' | 'VIEWER';

export interface BoardPrivacySubject {
  id: string;
  privacy: BoardPrivacy;
  allowAgents?: boolean;
  ownerProfileId?: string | null;
}

export interface BoardMemberPermission {
  boardId: string;
  profileId: string;
  role: BoardMemberRole;
  canPost: boolean;
  canCrossLink: boolean;
}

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

export function isAgentAccessBlocked(
  board: Pick<BoardPrivacySubject, 'allowAgents'>,
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  if (board.allowAgents !== false) return false;
  const ctx = normalizeAccessContext(ctxOrAdmin);
  return Boolean(ctx.isMcp || ctx.isAgent || ctx.isAdmin || ctx.isTokenAuth);
}

export function canViewBoard(
  board: BoardPrivacySubject,
  profileId: string | null | undefined,
  members: BoardMemberPermission[],
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(board, ctx)) return false;
  if (board.privacy === 'PUBLIC') return true;
  if (!profileId) return false;
  if (board.ownerProfileId === profileId) return true;
  return members.some(
    (m) =>
      m.boardId === board.id &&
      m.profileId === profileId &&
      !(board.allowAgents === false && m.role === 'AGENT'),
  );
}

export function canPostToBoard(
  board: BoardPrivacySubject,
  profileId: string | null | undefined,
  members: BoardMemberPermission[],
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(board, ctx)) return false;
  if (!profileId) return false;
  if (board.ownerProfileId === profileId) return true;
  const member = members.find((m) => m.boardId === board.id && m.profileId === profileId);
  if (member) {
    if (board.allowAgents === false && member.role === 'AGENT') return false;
    return member.role !== 'VIEWER' && member.canPost;
  }
  return board.privacy === 'PUBLIC';
}

export function canManageBoardMembers(
  board: BoardPrivacySubject,
  profileId: string | null | undefined,
  members: BoardMemberPermission[],
  ctxOrAdmin: boolean | BoardAccessContext = false,
): boolean {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(board, ctx)) return false;
  if (ctx.isAdmin && board.privacy === 'PUBLIC') return true;
  if (!profileId) return false;
  if (board.ownerProfileId === profileId) return true;
  const member = members.find((m) => m.boardId === board.id && m.profileId === profileId);
  return Boolean(member && (member.role === 'OWNER' || member.role === 'EDITOR'));
}

export interface CrossLinkValidationResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Enforces the strict TimeLines cross-link privacy invariant:
 * 1. Source and target boards must be in the exact same privacy field (PUBLIC <-> PUBLIC or PRIVATE <-> PRIVATE).
 * 2. Boards with `allowAgents === false` are strictly closed to AI agents, MCP callers, and admin/API tokens.
 * 3. On PRIVATE boards, global admins do NOT bypass membership — the acting profile must be owner or explicit member.
 */
export function validateCrossLinkAccess(
  sourceBoard: BoardPrivacySubject,
  targetBoard: BoardPrivacySubject,
  profileId: string | null | undefined,
  sourceMembers: BoardMemberPermission[],
  targetMembers: BoardMemberPermission[],
  ctxOrAdmin: boolean | BoardAccessContext = false,
): CrossLinkValidationResult {
  const ctx = normalizeAccessContext(ctxOrAdmin);
  if (isAgentAccessBlocked(sourceBoard, ctx) || isAgentAccessBlocked(targetBoard, ctx)) {
    return {
      allowed: false,
      reason: 'Доступ AI-агентов, MCP и токенов к этому приватному дневнику отключён.',
    };
  }

  if (sourceBoard.id === targetBoard.id) {
    return { allowed: true };
  }

  if (sourceBoard.privacy !== targetBoard.privacy) {
    return {
      allowed: false,
      reason: `Кросс-ссылка запрещена: доски находятся в разных контурах приватности (${sourceBoard.privacy} → ${targetBoard.privacy}). Ссылки разрешены только в одном поле видимости.`,
    };
  }

  if (ctx.isAdmin && sourceBoard.privacy === 'PUBLIC' && targetBoard.privacy === 'PUBLIC') {
    return { allowed: true };
  }

  if (!profileId) {
    return { allowed: false, reason: 'Не указан активный профиль пользователя или агента.' };
  }

  const canActOnSource = canPostToBoard(sourceBoard, profileId, sourceMembers, ctx);
  const sourceMember = sourceMembers.find((m) => m.boardId === sourceBoard.id && m.profileId === profileId);
  const sourceLinkAllowed =
    sourceBoard.ownerProfileId === profileId ||
    (sourceMember
      ? sourceMember.canCrossLink &&
        sourceMember.role !== 'VIEWER' &&
        !(sourceBoard.allowAgents === false && sourceMember.role === 'AGENT')
      : canActOnSource);

  if (!sourceLinkAllowed) {
    return {
      allowed: false,
      reason: 'У текущего профиля нет прав на создание кросс-ссылок в исходном TimeLine.',
    };
  }

  const canSeeTarget = canViewBoard(targetBoard, profileId, targetMembers, ctx);
  if (!canSeeTarget) {
    return {
      allowed: false,
      reason: 'Целевой приватный TimeLine недоступен текущему профилю (добавьте профиль в members целевого борда).',
    };
  }

  return { allowed: true };
}
