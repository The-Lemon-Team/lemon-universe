import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as http from 'node:http';
import { AuthContextMiddleware } from '../src/auth/auth-context.middleware';
import {
  extractProfileAuthToken,
  generateProfileToken,
  hashProfileToken,
  PROFILE_ADMIN_TOKEN_PREFIX,
  PROFILE_USER_TOKEN_PREFIX,
  verifyProfileToken,
} from '../src/auth/profile-token.utils';
import { McpService } from '../src/mcp/mcp.service';
import { createTimelinesMcpHttpServer } from '../src/mcp/timelines-mcp.http';
import {
  BoardPrivacySubject,
  canManageBoardMembers,
  canPostToBoard,
  canViewBoard,
  validateCrossLinkAccess,
} from '../src/timelines/timelines.privacy';

const HUMAN_ID = '1f3e6a64-721c-4d1d-8d52-6c3f4e30d30b';
const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

test('generateProfileToken produces prefixed admin/user tokens verified via SHA-256 hash', () => {
  const adm = generateProfileToken(true);
  assert.ok(adm.token.startsWith(PROFILE_ADMIN_TOKEN_PREFIX));
  assert.equal(adm.tokenHash, hashProfileToken(adm.token));
  assert.equal(verifyProfileToken(adm.token, adm.tokenHash), true);
  assert.equal(verifyProfileToken(`${adm.token}x`, adm.tokenHash), false);

  const usr = generateProfileToken(false);
  assert.ok(usr.token.startsWith(PROFILE_USER_TOKEN_PREFIX));
  assert.equal(verifyProfileToken(usr.token, usr.tokenHash), true);
});

test('extractProfileAuthToken reads Bearer, x-api-key, x-admin-token and ignores Projectarium lmt_ tokens', () => {
  assert.deepEqual(
    extractProfileAuthToken({ authorization: 'Bearer lu_adm_secret123' }),
    { token: 'lu_adm_secret123', source: 'authorization' },
  );
  assert.deepEqual(
    extractProfileAuthToken({ 'x-api-key': 'lu_adm_key456' }),
    { token: 'lu_adm_key456', source: 'x-api-key' },
  );
  assert.deepEqual(
    extractProfileAuthToken({ 'x-admin-token': 'lu_adm_hdr789' }),
    { token: 'lu_adm_hdr789', source: 'x-admin-token' },
  );
  assert.equal(
    extractProfileAuthToken({ authorization: 'Bearer lmt_projectarium_chronicle_token' }),
    null,
  );
  assert.equal(extractProfileAuthToken({}), null);
});

test('AuthContextMiddleware resolves valid admin token, pins non-admin tokens, rejects invalid tokens, and preserves tokenless requests', async () => {
  const tokens = new Map<string, any>([
    [
      'lu_adm_valid',
      {
        id: ADMIN_ID,
        handle: 'thinkpadhero_admin',
        displayName: 'ThinkPadHero_admin',
        avatarIcon: 'admin_panel_settings',
        playerType: 'GM',
        isAdmin: true,
        defaultFeedSlug: 'universe-thinkpadhero_admin-feed',
        tokenId: 'tok-1',
        tokenLabel: 'Remote',
        tokenPrefix: 'lu_adm_valid',
        scopes: ['timelines:read', 'timelines:write', 'mcp:access', 'admin'],
      },
    ],
    [
      'lu_tok_user',
      {
        id: USER_ID,
        handle: 'guest_user',
        displayName: 'Guest User',
        avatarIcon: 'person',
        playerType: 'HUMAN',
        isAdmin: false,
        defaultFeedSlug: 'universe-guest-feed',
        tokenId: 'tok-2',
        tokenLabel: 'User',
        tokenPrefix: 'lu_tok_user',
        scopes: ['timelines:read', 'timelines:write', 'mcp:access'],
      },
    ],
  ]);

  const mw = new AuthContextMiddleware({
    resolveToken: async (tok: string) => tokens.get(tok) ?? null,
  } as any);

  // 1. Valid admin token auto-populates x-profile-id and cannot be overridden via x-profile-id
  const reqAdmin: any = {
    headers: { authorization: 'Bearer lu_adm_valid', 'x-profile-id': HUMAN_ID },
  };
  let nextCalled = false;
  await mw.use(reqAdmin, {} as any, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqAdmin.authProfile.isAdmin, true);
  assert.equal(reqAdmin.headers['x-profile-id'], ADMIN_ID);

  // 2. Non-admin token overrides spoofed x-profile-id
  const reqUser: any = {
    headers: { 'x-api-key': 'lu_tok_user', 'x-profile-id': ADMIN_ID },
  };
  nextCalled = false;
  await mw.use(reqUser, {} as any, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqUser.headers['x-profile-id'], USER_ID);

  // 3. Invalid token returns 401 and does not call next
  const reqBad: any = { headers: { authorization: 'Bearer lu_adm_invalid' } };
  let statusCode = 0;
  let body: any = null;
  nextCalled = false;
  await mw.use(
    reqBad,
    {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: any) {
        body = payload;
        return this;
      },
    } as any,
    () => {
      nextCalled = true;
    },
  );
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.equal(body?.statusCode, 401);

  // 4. Tokenless local request passes through untouched
  const reqLocal: any = { headers: { 'x-profile-id': HUMAN_ID } };
  nextCalled = false;
  await mw.use(reqLocal, {} as any, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqLocal.headers['x-profile-id'], HUMAN_ID);
});

test('global admin does NOT bypass PRIVATE board membership checks while keeping cross-privacy invariant', () => {
  const privateBoardA: BoardPrivacySubject = {
    id: 'board-private-a',
    privacy: 'PRIVATE',
    ownerProfileId: HUMAN_ID,
  };
  const privateBoardB: BoardPrivacySubject = {
    id: 'board-private-b',
    privacy: 'PRIVATE',
    ownerProfileId: HUMAN_ID,
  };
  const publicBoard: BoardPrivacySubject = {
    id: 'board-public',
    privacy: 'PUBLIC',
    ownerProfileId: HUMAN_ID,
  };

  assert.equal(canViewBoard(privateBoardA, ADMIN_ID, [], true), false);
  assert.equal(canPostToBoard(privateBoardA, ADMIN_ID, [], true), false);
  assert.equal(canManageBoardMembers(privateBoardA, ADMIN_ID, [], true), false);
  assert.equal(canManageBoardMembers(publicBoard, ADMIN_ID, [], true), true);

  const privateLinkDenied = validateCrossLinkAccess(privateBoardA, privateBoardB, ADMIN_ID, [], [], true);
  assert.equal(privateLinkDenied.allowed, false);

  const crossPrivacy = validateCrossLinkAccess(privateBoardA, publicBoard, ADMIN_ID, [], [], true);
  assert.equal(crossPrivacy.allowed, false);
});

test('McpService propagates authenticated defaultProfileId and blocks profileId spoofing when locked', async () => {
  const captured: Array<{ op: string; profileId?: string; dto?: any }> = [];
  const mcp = new McpService(
    {
      createNote: async (dto: any, profileId?: string) => {
        captured.push({ op: 'createNote', profileId, dto });
        return { id: 'note-1', ...dto, authorProfileId: profileId };
      },
      pinNote: async (_noteId: string, _isPinned: boolean, profileId?: string) => {
        captured.push({ op: 'pinNote', profileId });
        return { id: 'note-1', isPinned: true };
      },
      postAgentSummary: async (dto: any) => {
        captured.push({ op: 'postAgentSummary', profileId: dto.agentProfileId, dto });
        return { summaryNote: { id: 'note-2' }, crossLink: null };
      },
    } as any,
    {} as any,
    {} as any,
  );

  await mcp.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'post_note', arguments: { boardId: 'personal-diary', text: 'Admin note' } },
    },
    ADMIN_ID,
    { lockProfileId: true, isMcp: true, isTokenAuth: true },
  );
  await mcp.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'pin_note', arguments: { noteId: 'note-1', isPinned: true } },
    },
    ADMIN_ID,
    { lockProfileId: true, isMcp: true, isTokenAuth: true },
  );
  await mcp.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'post_agent_summary', arguments: { text: 'Summary from remote admin' } },
    },
    ADMIN_ID,
    { lockProfileId: true, isMcp: true, isTokenAuth: true },
  );

  const spoofRes = await mcp.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'post_note',
        arguments: { boardId: 'personal-diary', text: 'Spoofed', profileId: HUMAN_ID },
      },
    },
    ADMIN_ID,
    { lockProfileId: true, isMcp: true, isTokenAuth: true },
  );
  assert.equal((spoofRes?.result as any)?.isError, true);

  assert.equal(captured.length, 3);
  assert.equal(captured[0].profileId, ADMIN_ID);
  assert.equal(captured[1].profileId, ADMIN_ID);
  assert.equal(captured[2].profileId, ADMIN_ID);
});

test('Standalone Streamable HTTP MCP server verifies Bearer token, locks caller identity, and pins unauthenticated callers to AI agent', async () => {
  const seenHeaders: Array<{ url: string; auth?: string; profileId?: string; mcpClient?: string }> = [];

  const mockApi = http.createServer((req, res) => {
    const auth = typeof req.headers['authorization'] === 'string' ? req.headers['authorization'] : undefined;
    const profileId = typeof req.headers['x-profile-id'] === 'string' ? req.headers['x-profile-id'] : undefined;
    const mcpClient = typeof req.headers['x-mcp-client'] === 'string' ? req.headers['x-mcp-client'] : undefined;
    seenHeaders.push({ url: req.url || '', auth, profileId, mcpClient });

    if (req.url === '/api/auth/me') {
      if (auth !== 'Bearer lu_adm_remote_ok') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ statusCode: 401, message: 'Unauthorized' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ authenticated: true, profile: { id: ADMIN_ID, isAdmin: true } }));
      return;
    }

    if (req.url?.startsWith('/api/timelines/notes') && req.method === 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'note-remote-1', authorProfileId: profileId || ADMIN_ID }));
      return;
    }

    if (req.url?.startsWith('/api/timelines/boards') && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([]));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => mockApi.listen(0, '127.0.0.1', resolve));
  const apiAddr = mockApi.address() as any;
  const prevUrl = process.env.TIMELINES_API_URL;
  process.env.TIMELINES_API_URL = `http://127.0.0.1:${apiAddr.port}/api`;

  const mcpServer = createTimelinesMcpHttpServer();
  await new Promise<void>((resolve) => mcpServer.listen(0, '127.0.0.1', resolve));

  try {
    const mcpAddr = mcpServer.address() as any;
    const mcpUrl = `http://127.0.0.1:${mcpAddr.port}/mcp`;

    // Invalid token -> 401 fast fail
    const badRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer lu_adm_wrong',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    });
    assert.equal(badRes.status, 401);

    // Valid token -> forwards Authorization + resolved admin x-profile-id + x-mcp-client to upstream API
    const okRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer lu_adm_remote_ok',
        'x-profile-id': HUMAN_ID,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'post_note',
          arguments: { boardId: 'coding-sessions', text: 'Remote MCP admin note' },
        },
      }),
    });
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as any;
    assert.equal(okJson.result?.isError, undefined);

    const postCall = seenHeaders.find((h) => h.url === '/api/timelines/notes');
    assert.ok(postCall);
    assert.equal(postCall.auth, 'Bearer lu_adm_remote_ok');
    assert.equal(postCall.profileId, ADMIN_ID);
    assert.equal(postCall.mcpClient, 'true');

    // Unauthenticated call with spoofed x-profile-id header -> pinned to AI agent profile, never HUMAN_ID
    const anonRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-profile-id': HUMAN_ID,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'list_boards', arguments: {} },
      }),
    });
    assert.equal(anonRes.status, 200);
    const boardsCall = seenHeaders.find((h) => h.url.startsWith('/api/timelines/boards'));
    assert.ok(boardsCall);
    assert.equal(boardsCall.profileId, 'a7e49c10-9100-4b22-a811-9000a6e17001');
    assert.equal(boardsCall.mcpClient, 'true');
  } finally {
    process.env.TIMELINES_API_URL = prevUrl;
    await new Promise<void>((resolve, reject) => mcpServer.close((e) => (e ? reject(e) : resolve())));
    await new Promise<void>((resolve, reject) => mockApi.close((e) => (e ? reject(e) : resolve())));
  }
});
