import crypto from 'node:crypto';
import { Injectable, Logger, Optional } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { ActorsShowcaseService } from '../actors/actors-showcase.service';
import { ActorsService } from '../actors/actors.service';
import { ProfilesService } from '../profiles/profiles.service';
import { TimelinesService } from '../timelines/timelines.service';
import {
  McpToolDefinition,
  SwaggerMcpSyncReport,
  syncToolsWithOpenApi,
  TIMELINES_MCP_INSTRUCTIONS,
  TIMELINES_MCP_TOOLS,
} from './timelines-mcp.contract';
import { executeTimelinesMcpTool, McpExecutionOptions, TimelinesMcpBackend } from './timelines-mcp.executor';
import type { TimelinesAccessOptions } from '../timelines/timelines.service';

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export const SUPPORTED_MCP_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'] as const;

@Injectable()
export class McpService {
  private readonly logger = new Logger(McpService.name);
  private tools: McpToolDefinition[] = TIMELINES_MCP_TOOLS;
  private syncReport: SwaggerMcpSyncReport | null = null;

  constructor(
    private readonly timelinesService: TimelinesService,
    private readonly actorsService: ActorsService,
    private readonly profilesService: ProfilesService,
    @Optional() private readonly actorsShowcaseService?: ActorsShowcaseService,
  ) {}

  private buildBackend(accessOpts?: TimelinesAccessOptions): TimelinesMcpBackend {
    return {
      listBoards: ({ profileId, includeArchived }) =>
        this.timelinesService.getBoards(profileId, includeArchived, accessOpts),
      getBoard: (board, profileId) => this.timelinesService.getBoard(board, profileId, accessOpts),
      createBoard: (dto, profileId) =>
        this.timelinesService.createBoard(dto as any, profileId, accessOpts),
      updateBoard: (board, dto, profileId) =>
        this.timelinesService.updateBoard(board, dto as any, profileId, accessOpts),
      getBoardMembers: (board, profileId) =>
        this.timelinesService.getBoardMembers(board, profileId, accessOpts),
      upsertBoardMember: (board, dto, profileId) =>
        this.timelinesService.addOrUpdateBoardMember(board, dto as any, profileId, accessOpts),
      removeBoardMember: (board, targetProfileId, profileId) =>
        this.timelinesService.removeBoardMember(board, targetProfileId, profileId, accessOpts),
      getNotes: (opts) => this.timelinesService.getNotes(opts, accessOpts),
      getNoteById: (noteId, profileId) =>
        this.timelinesService.getNoteById(noteId, profileId, accessOpts),
      createNote: (dto, profileId) => this.timelinesService.createNote(dto, profileId, accessOpts),
      updateNote: (noteId, dto, profileId) =>
        this.timelinesService.updateNote(noteId, dto as any, profileId, accessOpts),
      pinNote: (noteId, isPinned, profileId) =>
        this.timelinesService.pinNote(noteId, isPinned, profileId, accessOpts),
      deleteNote: (noteId, profileId) =>
        this.timelinesService.deleteNote(noteId, profileId, accessOpts),
      createCrossLink: (dto, profileId) =>
        this.timelinesService.createCrossLink(dto as any, profileId, accessOpts),
      postAgentSummary: (dto) =>
        this.timelinesService.postAgentSummary(dto as any, dto.agentProfileId, accessOpts),
      listActors: (query) => this.actorsService.findAll(query),
      getActor: (actor) => this.actorsService.findOne(actor),
      matchActorsForTask: (dto) => this.actorsService.matchForTask(dto),
      upsertActorSkill: (actor, dto) => this.actorsService.upsertSkill(actor, dto as any),
      deleteActorSkill: (actor, skillId) => this.actorsService.deleteSkill(actor, skillId),
      getCharacterShowcase: (actor, query) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.getShowcase(actor, {
          slot: query?.slot,
          intent: query?.intent,
          vectorTag: query?.vectorTag,
          includeSeasons: query?.includeSeasons === 'true',
          profileId: query?.profileId,
        });
      },
      setCharacterAvatar: (actor, dto) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.setCharacterAvatar(actor, dto as any);
      },
      deleteCharacterAvatar: (actor) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.deleteCharacterAvatar(actor);
      },
      addShowcaseAsset: (actor, dto) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.addAsset(actor, dto as any);
      },
      addShowcaseAssetsBatch: (actor, dto) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.addAssetsBatch(actor, dto as any);
      },
      updateShowcaseAsset: (actor, assetId, dto) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.updateAsset(actor, assetId, dto as any);
      },
      deleteShowcaseAsset: (actor, assetId) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.deleteAsset(actor, assetId);
      },
      postCharacterView: (actor, dto, profileId) => {
        if (!this.actorsShowcaseService) {
          throw new Error('ActorsShowcaseService is unavailable.');
        }
        return this.actorsShowcaseService.createViewNote(actor, dto as any, profileId);
      },
      getActorStats: (opts) => this.timelinesService.getActorStats(opts, accessOpts),
      listProfiles: () => this.profilesService.findAll(),
      upsertProfile: (dto) => this.profilesService.create(dto as any),
    };
  }

  /** Synchronizes MCP tool input schemas against the live NestJS OpenAPI/Swagger document. */
  syncWithOpenApi(openApiDoc: OpenAPIObject): SwaggerMcpSyncReport {
    const { tools, report } = syncToolsWithOpenApi(TIMELINES_MCP_TOOLS, openApiDoc);
    this.tools = tools;
    this.syncReport = report;
    if (report.missingSchemas.length > 0) {
      this.logger.warn(
        `Swagger-MCP sync missing schemas: ${report.missingSchemas.join(', ')}`,
      );
    } else {
      this.logger.log(
        `Synchronized ${report.syncedTools.length} MCP tools with OpenAPI Swagger schemas (${this.tools.length} total tools).`,
      );
    }
    return report;
  }

  getTools(): McpToolDefinition[] {
    return this.tools;
  }

  getSyncStatus() {
    return {
      serverName: 'lemon-universe-timelines-mcp',
      version: '1.0.0',
      transport: 'streamable-http',
      toolsCount: this.tools.length,
      swaggerSync: this.syncReport,
    };
  }

  createSessionId(): string {
    return crypto.randomUUID();
  }

  async handleJsonRpc(
    request: JsonRpcRequest,
    defaultProfileId?: string,
    options?: McpExecutionOptions & TimelinesAccessOptions,
  ): Promise<JsonRpcResponse | null> {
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
          capabilities: {
            tools: { listChanged: false },
          },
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
          tools: this.tools.map(({ name, description, inputSchema }) => ({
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
        const backend = this.buildBackend(
          options?.isMcp || options?.isTokenAuth !== undefined
            ? { isMcp: options?.isMcp ?? true, isTokenAuth: options?.isTokenAuth }
            : undefined,
        );
        const result = await executeTimelinesMcpTool(
          backend,
          toolName,
          toolArgs,
          defaultProfileId,
          options?.lockProfileId ? { lockProfileId: true } : undefined,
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
        const message = err?.message || 'MCP tool execution failed';
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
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
}
