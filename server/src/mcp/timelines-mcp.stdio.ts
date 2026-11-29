#!/usr/bin/env node
/**
 * Lemon Universe — TimeLines Model Context Protocol (MCP) Stdio Server
 *
 * Bridges stdio JSON-RPC 2.0 (Antigravity, Cursor, Claude Desktop, MCP Inspector)
 * to the Lemon Universe TimeLines REST API (default: http://192.168.1.100:3010/api).
 */

import * as readline from 'node:readline';
import {
  SUPPORTED_MCP_PROTOCOL_VERSIONS,
} from './mcp.service';
import {
  TIMELINES_MCP_INSTRUCTIONS,
  TIMELINES_MCP_TOOLS,
} from './timelines-mcp.contract';
import { executeTimelinesMcpTool, McpExecutionOptions, TimelinesMcpBackend } from './timelines-mcp.executor';

const DEFAULT_API_URL = 'http://192.168.1.100:3010/api';
export const DEFAULT_MCP_AGENT_PROFILE_ID = 'a7e49c10-9100-4b22-a811-9000a6e17001';

function getApiBaseUrl(): string {
  const raw =
    process.env.TIMELINES_API_URL ||
    process.env.LEMON_UNIVERSE_API_URL ||
    DEFAULT_API_URL;
  return raw.replace(/\/+$/, '');
}

export interface McpHttpRequestAuth {
  authorization?: string;
  apiKey?: string;
  adminToken?: string;
  profileId?: string;
}

function getEnvApiToken(): string | undefined {
  const token =
    process.env.TIMELINES_API_TOKEN ||
    process.env.LEMON_UNIVERSE_API_TOKEN ||
    process.env.TIMELINES_API_KEY ||
    '';
  return token.trim() || undefined;
}

function buildAuthHeaders(
  requestAuth?: McpHttpRequestAuth,
  explicitProfileId?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-mcp-client': 'true',
  };

  let hasToken = false;
  if (requestAuth?.authorization?.trim()) {
    headers['Authorization'] = requestAuth.authorization.trim();
    hasToken = true;
  } else if (requestAuth?.apiKey?.trim()) {
    headers['x-api-key'] = requestAuth.apiKey.trim();
    hasToken = true;
  } else if (requestAuth?.adminToken?.trim()) {
    headers['x-admin-token'] = requestAuth.adminToken.trim();
    hasToken = true;
  } else {
    const envToken = getEnvApiToken();
    if (envToken) {
      headers['Authorization'] = /^Bearer\s+/i.test(envToken) ? envToken : `Bearer ${envToken}`;
      hasToken = true;
    }
  }

  if (hasToken) {
    const verifiedId = explicitProfileId?.trim();
    if (verifiedId) {
      headers['x-profile-id'] = verifiedId;
    }
  } else {
    // Unauthenticated MCP callers are always pinned to the AI agent profile (never human owner).
    headers['x-profile-id'] = DEFAULT_MCP_AGENT_PROFILE_ID;
  }

  return headers;
}

export async function verifyUpstreamMcpAuth(
  requestAuth: McpHttpRequestAuth,
): Promise<{ ok: boolean; status: number; profileId?: string; message?: string }> {
  const url = `${getApiBaseUrl()}/auth/me`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: buildAuthHeaders(requestAuth),
    });
    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: parsed?.message || text || `HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      status: res.status,
      profileId: parsed?.profile?.id,
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

async function callApi(
  path: string,
  method: string,
  opts: { body?: unknown; profileId?: string; requestAuth?: McpHttpRequestAuth } = {},
): Promise<any> {
  const url = `${getApiBaseUrl()}/${path.replace(/^\//, '')}`;
  const headers = buildAuthHeaders(opts.requestAuth, opts.profileId);

  const res = await fetch(url, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // Keep plain text when response is non-JSON
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed === 'object' && parsed?.message
        ? Array.isArray(parsed.message)
          ? parsed.message.join('; ')
          : String(parsed.message)
        : text || `HTTP ${res.status}`;
    throw new Error(`API ${method} ${path} failed (${res.status}): ${errMsg}`);
  }

  return parsed;
}

function buildQuery(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    sp.set(key, String(value));
  }
  const q = sp.toString();
  return q ? `?${q}` : '';
}

export function createHttpTimelinesMcpBackend(
  requestAuth?: McpHttpRequestAuth,
): TimelinesMcpBackend {
  return {
    listBoards: ({ profileId, includeArchived }) =>
      callApi(
        `timelines/boards${buildQuery({ includeArchived: includeArchived ? 'true' : undefined })}`,
        'GET',
        { profileId, requestAuth },
      ),
    getBoard: (board, profileId) =>
      callApi(`timelines/boards/${encodeURIComponent(board)}`, 'GET', { profileId, requestAuth }),
    createBoard: (dto, profileId) =>
      callApi('timelines/boards', 'POST', { body: dto, profileId, requestAuth }),
    updateBoard: (board, dto, profileId) =>
      callApi(`timelines/boards/${encodeURIComponent(board)}`, 'PATCH', {
        body: dto,
        profileId,
        requestAuth,
      }),
    getBoardMembers: (board, profileId) =>
      callApi(`timelines/boards/${encodeURIComponent(board)}/members`, 'GET', {
        profileId,
        requestAuth,
      }),
    upsertBoardMember: (board, dto, profileId) =>
      callApi(`timelines/boards/${encodeURIComponent(board)}/members`, 'POST', {
        body: dto,
        profileId,
        requestAuth,
      }),
    removeBoardMember: (board, targetProfileId, profileId) =>
      callApi(
        `timelines/boards/${encodeURIComponent(board)}/members/${encodeURIComponent(targetProfileId)}`,
        'DELETE',
        { profileId, requestAuth },
      ),
    getNotes: (opts) => {
      const { boardId, profileId, ...rest } = opts;
      const query = buildQuery(rest);
      if (boardId) {
        return callApi(
          `timelines/boards/${encodeURIComponent(String(boardId))}/notes${query}`,
          'GET',
          { profileId, requestAuth },
        );
      }
      return callApi(`timelines/notes${query}`, 'GET', { profileId, requestAuth });
    },
    getNoteById: (noteId, profileId) =>
      callApi(`timelines/notes/${encodeURIComponent(noteId)}`, 'GET', { profileId, requestAuth }),
    createNote: (dto, profileId) =>
      callApi('timelines/notes', 'POST', { body: dto, profileId, requestAuth }),
    updateNote: (noteId, dto, profileId) =>
      callApi(`timelines/notes/${encodeURIComponent(noteId)}`, 'PATCH', {
        body: dto,
        profileId,
        requestAuth,
      }),
    pinNote: (noteId, isPinned, profileId) =>
      callApi(`timelines/notes/${encodeURIComponent(noteId)}/pin`, 'PATCH', {
        body: { isPinned },
        profileId,
        requestAuth,
      }),
    deleteNote: (noteId, profileId) =>
      callApi(`timelines/notes/${encodeURIComponent(noteId)}`, 'DELETE', {
        profileId,
        requestAuth,
      }),
    createCrossLink: (dto, profileId) =>
      callApi('timelines/cross-links', 'POST', { body: dto, profileId, requestAuth }),
    postAgentSummary: (dto) =>
      callApi('timelines/agent/summary', 'POST', {
        body: dto,
        profileId: dto.agentProfileId,
        requestAuth,
      }),
    listActors: (query) => callApi(`actors${buildQuery(query)}`, 'GET', { requestAuth }),
    getActor: (actor) =>
      callApi(`actors/${encodeURIComponent(actor)}`, 'GET', { requestAuth }),
    matchActorsForTask: (dto) =>
      callApi('actors/match', 'POST', { body: dto, requestAuth }),
    upsertActorSkill: (actor, dto) =>
      callApi(`actors/${encodeURIComponent(actor)}/skills`, 'POST', {
        body: dto,
        requestAuth,
      }),
    deleteActorSkill: (actor, skillId) =>
      callApi(
        `actors/${encodeURIComponent(actor)}/skills/${encodeURIComponent(skillId)}`,
        'DELETE',
        { requestAuth },
      ),
    getCharacterShowcase: (actor, query = {}) => {
      const { profileId, ...rest } = query;
      return callApi(
        `actors/${encodeURIComponent(actor)}/showcase${buildQuery(rest)}`,
        'GET',
        { profileId, requestAuth },
      );
    },
    setCharacterAvatar: (actor, dto) =>
      callApi(`actors/${encodeURIComponent(actor)}/avatar`, 'POST', {
        body: dto,
        requestAuth,
      }),
    deleteCharacterAvatar: (actor) =>
      callApi(`actors/${encodeURIComponent(actor)}/avatar`, 'DELETE', { requestAuth }),
    addShowcaseAsset: (actor, dto) =>
      callApi(`actors/${encodeURIComponent(actor)}/showcase/assets`, 'POST', {
        body: dto,
        requestAuth,
      }),
    addShowcaseAssetsBatch: (actor, dto) =>
      callApi(`actors/${encodeURIComponent(actor)}/showcase/assets/batch`, 'POST', {
        body: dto,
        requestAuth,
      }),
    updateShowcaseAsset: (actor, assetId, dto) =>
      callApi(
        `actors/${encodeURIComponent(actor)}/showcase/assets/${encodeURIComponent(assetId)}`,
        'PATCH',
        { body: dto, requestAuth },
      ),
    deleteShowcaseAsset: (actor, assetId) =>
      callApi(
        `actors/${encodeURIComponent(actor)}/showcase/assets/${encodeURIComponent(assetId)}`,
        'DELETE',
        { requestAuth },
      ),
    postCharacterView: (actor, dto, profileId) =>
      callApi(`actors/${encodeURIComponent(actor)}/views`, 'POST', {
        body: dto,
        profileId,
        requestAuth,
      }),
    getActorStats: ({ boardId, profileId }) =>
      callApi(`timelines/actors/stats${buildQuery({ boardId })}`, 'GET', {
        profileId,
        requestAuth,
      }),
    listProfiles: () => callApi('profiles', 'GET', { requestAuth }),
    upsertProfile: (dto) => callApi('profiles', 'POST', { body: dto, requestAuth }),
  };
}

export async function handleStdioRequest(
  backend: TimelinesMcpBackend,
  request: any,
  defaultProfileId?: string,
  options?: McpExecutionOptions,
): Promise<Record<string, unknown> | null> {
  if (!request || typeof request !== 'object' || typeof request.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC request' },
    };
  }

  const isNotification = request.id === undefined;
  const id = request.id ?? null;

  if (request.method === 'notifications/initialized' || request.method === 'notifications/cancelled') {
    return null;
  }

  if (request.method === 'initialize') {
    const requestedVersion = String(request.params?.protocolVersion || '');
    const protocolVersion = SUPPORTED_MCP_PROTOCOL_VERSIONS.includes(requestedVersion as any)
      ? requestedVersion
      : SUPPORTED_MCP_PROTOCOL_VERSIONS[0];

    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: 'lemon-universe-timelines-mcp',
          version: '1.0.0',
        },
        instructions: TIMELINES_MCP_INSTRUCTIONS,
      },
    };
  }

  if (request.method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (request.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: TIMELINES_MCP_TOOLS.map(({ name, description, inputSchema }) => ({
          name,
          description,
          inputSchema,
        })),
      },
    };
  }

  if (request.method === 'tools/call') {
    const toolName = request.params?.name;
    const toolArgs = (request.params?.arguments ?? {}) as Record<string, any>;
    if (!toolName || typeof toolName !== 'string') {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: 'Missing params.name for tools/call' },
      };
    }

    try {
      const result = await executeTimelinesMcpTool(
        backend,
        toolName,
        toolArgs,
        defaultProfileId,
        options,
      );
      if (isNotification) return null;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(result) }],
        },
      };
    } catch (err: any) {
      if (isNotification) return null;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [
            { type: 'text', text: JSON.stringify({ error: err?.message || 'MCP error' }) },
          ],
        },
      };
    }
  }

  if (isNotification) return null;
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${request.method}` },
  };
}

export function startTimelinesStdioServer(): void {
  const backend = createHttpTimelinesMcpBackend();
  const hasEnvToken = Boolean(getEnvApiToken());
  let lockedProfileIdPromise: Promise<string> | null = hasEnvToken
    ? verifyUpstreamMcpAuth({}).then((res) =>
        res.ok && res.profileId ? res.profileId : DEFAULT_MCP_AGENT_PROFILE_ID,
      )
    : null;
  const fallbackProfileId =
    process.env.TIMELINES_DEFAULT_PROFILE_ID?.trim() || DEFAULT_MCP_AGENT_PROFILE_ID;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  let pending = Promise.resolve();
  let closed = false;

  const maybeExit = () => {
    if (closed) {
      pending.finally(() => process.exit(0));
    }
  };

  rl.on('line', (line) => {
    if (!line.trim()) return;
    pending = pending.then(async () => {
      try {
        const request = JSON.parse(line);
        const lockedProfileId = lockedProfileIdPromise
          ? await lockedProfileIdPromise
          : fallbackProfileId;
        const response = await handleStdioRequest(backend, request, lockedProfileId, {
          lockProfileId: true,
        });
        if (response !== null) {
          process.stdout.write(JSON.stringify(response) + '\n');
        }
      } catch {
        process.stdout.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error' },
          }) + '\n',
        );
      }
    });
  });

  rl.on('close', () => {
    closed = true;
    maybeExit();
  });
}

if (require.main === module) {
  startTimelinesStdioServer();
}
