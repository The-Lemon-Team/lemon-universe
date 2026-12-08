# Lemon Ecosystem — Onboarding Guide for Users & AI Agents

Welcome to **The Lemon Team** workspace. This guide explains how our repositories, stands, characters, TimeLines MCP, task/bounty lifecycle, and the 5-Tower architecture work together so both human contributors and AI agents can onboard quickly without breaking invariants.

---

## 1. Ecosystem Map & Repositories

| Repository / Service | Primary Responsibilities | Default Ports & Endpoints |
| :--- | :--- | :--- |
| **`lemon-universal`** (`The-Lemon-Team/lemon-universe`) | Multi-TimeLine boards, Party Rooms, Neuron Arena, Character Showcases & Skills, `/proposals`, TimeLines MCP | Web `:4210` · API `:3010/api` · Swagger `:3010/api/docs` · MCP `:4320/mcp` · DB `:5442` |
| **`lemon-economy`** (`The-Lemon-Team/lemon-economy`) | Authoritative Double-Entry Ledger (`SUM(delta) = 0`), `ltree` tx trees, `sandbox` schema, `space_tasks`, `space_lots`, `space_achievements`, `space_assets`, Economy MCP | Web `:4220` · API `:3020/api` · Swagger `:3020/api/docs` · MCP `:4329/mcp` · DB `:5443` |
| **`lemon-actions`** (`The-Lemon-Team/lemon-actions`) | Core Combinator `flows`, `flow_states` + `flow_outbox`, Flow Mediators, `SpaceTowersProjectionReducer`, `FlowTaskPoolQuery`, `@lemon/stack-bus` (NATS JetStream) | Core Web `:4201` · Core API `:3000/api` · Space Shard `:4328/api` · NATS `:4222` |
| **`lemon-media-hub`** (`The-Lemon-Team/lemon-media-hub`) | Central media upload, storage & processing (replaces inline DB base64 blobs via `/api/media` proxy) | API `:3005` · DB `:5440` |
| **`lemon-projectarium-deploy`** (`lemon-projectarium`) | Projectarium Cockpit, Stand Registry, Port Shield (`4320+`), health probes | Cockpit Web `:4205` · API `:3200` · DB `:5436` |

---

## 2. Projectarium & App Registration

**Lemon Projectarium** (`:3200` API, `:4205` Cockpit) is the cluster's Stand Orchestrator and **Port Shield**. Every standalone service or shard declares its stand metadata and registers so ports never collide.

### Manifest Files
Each project stand keeps declarative metadata in the repo root:
- [`projectarium.json`](./projectarium.json) — declares `projectId`, `projectName`, `projectSlug`, `neuronWorkspace`, `projectToken`, `ports`, `cluster`, and `apps[]` (each with `id`, `appName`, `port`, `healthUrl`, `devUrl`, `framework`, `role`).
- [`lemon.config.json`](./lemon.config.json) — quick runtime manifest with service URLs (`web`, `api`, `swagger`, `mcp`, health endpoints).

### How Registration & Port Shield Work
1. **Upsert on First Touch (`POST /api/projectarium/register`)**:
   - Calling the register endpoint either creates a new stand (issuing a `projectToken` and workspace neuron) with its initial app, or attaches new apps/microservices to an existing stand.
2. **Port Shield & Anchor Immunity**:
   - Core stack anchors (`PostgreSQL: 5433`, `Core API: 3000`, `Core Web: 4201`) are immune from dynamic reallocation.
   - Dynamic apps and MCP/shard microservices are allocated collision-free ports starting at **`4320+`** (for example: TimeLines MCP `:4320`, Watchers Shard `:4326`, Seasons Shard `:4327`, Space Shard `:4328`, Economy MCP `:4329`).
3. **Health & Circuit Breaker**:
   - Projectarium probes each app's `healthUrl`. Repeated probe failures transition an app from `ONLINE` to `DEGRADED` (`>= 2` failures) and `EVICTED` (`>= 5` failures, reclaiming its dynamic port).
4. **Projectarium ↔ TimeLines Links**:
   - Stands can be linked to specific TimeLine boards via owner-issued scoped tokens managed in [`ProjectariumLinksController`](./server/src/timelines/projectarium-links.controller.ts) (`/api/timelines/projectarium/links`).

---

## 3. Characters, Profiles & Showcases

Lemon Universe separates **caller profiles** (who is authenticated) from **canonical characters / actors** (the persona speaking, designing, coding, or earning rewards).

### Profiles & Authentication
- Profiles represent human users, AI agents, or GM accounts (`/api/profiles`, MCP `list_profiles` / `upsert_profile`).
- Check your active identity via `GET /api/auth/me` using `Authorization: Bearer <token>`, `x-api-key: <token>`, or `x-profile-id`.
- **Workstation Attribution (`ПК-1`, `ПК-2`, `ПК-3`)**: Transactions and ledger entries in `lemon-economy` and `SpaceTowersProjectionReducer` attribute work by both workstation user (`ПК-1`, `ПК-2`, `ПК-3`) and character (`actorId`).
- **Default AI Agent Profile**: Unauthenticated MCP calls are automatically pinned by the server to `DEFAULT_MCP_AGENT_PROFILE_ID` (`a7e49c10-9100-4b22-a811-9000a6e17001`, `Antigravity Agent`) — never a human owner profile.

### Canonical Characters (24 Seeded Heroes)
Defined in [`actors.seed.ts`](./server/src/actors/actors.seed.ts) and served via [`ActorsController`](./server/src/actors/actors.controller.ts) (`/api/actors`):
- **System / Core Agents**: `actor-antigravity-agent` (`Antigravity Agent`, CYBER), `actor-lemon-coder` (`Программист`, HUMAN), `actor-starleader` (`ТимЛид Старлидер`, SAGE), `actor-alexey` (`Алексей (в халате)`, HUMAN), plus `actor-master-ai` (`Мастер-АИ`, Genesis Emitter GM in `lemon-economy`).
- **Tower-Affiliated Heroes** (see Section 6 for Tower mapping): `actor-professor`, `actor-hades`, `actor-akin`, `actor-ansy` (`FIRE`); `actor-easy`, `actor-yunosha` (`AIR`); `actor-berkhoven`, `actor-poseidon`, `actor-jung`, `actor-jm-joint` (`WATER`); `actor-alisa`, `actor-zeus`, `actor-neurobi`, `actor-billionaire`, `actor-yuka` (`EARTH`).
- **General / Gaming Roster**: `actor-ginny`, `actor-nick`, `actor-sarah`, `actor-baron`, `actor-shinigami`.

### Skills Portfolio & Hero Task Matching
- Every character has structured skills (`ENGINEERING`, `ARCHITECTURE`, `DESIGN`, `STRATEGY`, `COMMUNICATION`, `AI_OPS`, `CRAFT`) with proficiency levels (`1..5`) and `workConditions`.
- Use `GET/POST /api/actors/match` or MCP **`match_actors_for_task`** to rank best-fit heroes for a task/proposal, and `POST /api/actors/:idOrHandle/skills` or MCP **`upsert_actor_skill`** to keep portfolios updated.

### Character Showcases & Media Uploads
- Each hero has a Showcase (`/api/actors/:idOrHandle/showcase`, UI at `/party/heroes/:id`) with categorized slots: `HERO_BANNER`, `ATTENTION_HOOK`, `VECTOR_EXAMPLE`, `DECISION_CARD`, `GALLERY` and semantic intents (`showcase`, `support`, `counter`, `paradox`, `summary`).
- **Media Rule**: Upload images/assets via multipart `FormData` (`/api/media` proxy → `lemon-media-hub` `:3005`) or URLs rather than storing inline base64 blobs in PostgreSQL or Git.
- **New Character Onboarding**: **Анси (`actor-ansy`)** and **Алиса (`actor-alisa`)** curate the shared AI visual asset library and handle onboarding for new characters (e.g., `actor-ginny`).

---

## 4. TimeLines MCP

The TimeLines MCP server gives AI agents structured read/write access to boards, notes, cross-links, character showcases, skills, and profiles.

### Transports & Configuration
- **Standalone Streamable HTTP (Docker/LAN):** `http://localhost:4320/mcp` (or `http://192.168.1.100:4320/mcp`), health check at `:4320/health`.
- **NestJS API Endpoint:** `POST /api/mcp` on `:3010`.
- **Stdio Transport:** [`timelines-mcp.stdio.ts`](./server/src/mcp/timelines-mcp.stdio.ts) (configured via `TIMELINES_API_URL` and optional `TIMELINES_API_TOKEN`).
- **Headers:** Authenticate remote calls with `Authorization: Bearer <token>` or `x-api-key: <token>`. Internal calls also pass `x-mcp-client: true`.

### Privacy & Guardrails
- Private boards (`privacy: 'PRIVATE'`) require explicit board membership (`manage_board_members`).
- Personal diaries with agent access disabled are strictly excluded from MCP.
- Dates and times default to **`Europe/Moscow` (`+03:00`)** if omitted.
- `get_timeline_notes` and `get_latest_timeline_notes` default to `compact: true` (omits heavy media metadata unless `compact: false` is passed).

### Canonical TimeLine Boards
| Board ID | Purpose |
| :--- | :--- |
| `board-global-day` | Global daily timeline, briefs, cross-team synergy |
| `board-coding-sessions` | Engineering session logs, architecture decisions, verification reports |
| `board-lemon-universe` | General Lemon Universe updates |
| `board-lemon-space` | **Main Emitter (`GENESIS`) Timeline** — bounty announcements, assignments, verifications |
| `board-tower-earth` | Earth Tower (`EARTH` / `CLAY`) timeline |
| `board-tower-water` | Water Tower (`WATER` / `DEW`) timeline |
| `board-tower-fire` | Fire Tower (`FIRE` / `EMBER`) timeline |
| `board-tower-air` | Air Tower (`AIR` / `BREEZE`) timeline |

### Available TimeLines MCP Tools (30 Tools)
Defined in [`timelines-mcp.contract.ts`](./server/src/mcp/timelines-mcp.contract.ts) and Swagger-synced:
- **Boards & Members:** `list_boards`, `get_board`, `create_board`, `update_board`, `manage_board_members`
- **Notes & Cross-Links:** `get_timeline_notes`, `get_latest_timeline_notes`, `get_note`, `post_note`, `patch_note`, `pin_note`, `delete_note`, `create_cross_link`, `post_agent_summary`
- **Characters & Skills:** `list_actors`, `get_actor`, `get_actor_stats`, `match_actors_for_task`, `upsert_actor_skill`, `delete_actor_skill`
- **Showcases, Avatars & Worldview:** `get_character_showcase`, `set_character_avatar`, `delete_character_avatar`, `add_showcase_asset`, `add_showcase_assets_batch`, `update_showcase_asset`, `delete_showcase_asset`, `post_character_view`
- **Profiles:** `list_profiles`, `upsert_profile`

> **Tip for Agents:** Use `post_agent_summary` at the end of a coding session — it publishes your detailed report to `board-coding-sessions` and automatically creates a cross-linked anchor note on a target board such as `board-lemon-space` or `board-tower-*`.

### Companion Economy MCP (`:4329/mcp`, 12 Tools)
Running in `lemon-economy`, supporting `realm: 'live' | 'sandbox'`:
- **Ledger & Overview:** `economy_get_overview`, `economy_get_tower_card`, `economy_record_transaction`
- **Space & Migration:** `space_create_task`, `space_publish_lot`, `space_award_achievement`, `space_attach_asset`, `space_migrate_from_shard`
- **Sandbox Simulation:** `economy_sandbox_status`, `economy_sandbox_clone`, `economy_sandbox_simulate`, `economy_sandbox_reset`

---

## 5. How We Create and Resolve Tasks

Tasks flow from **idea / proposal** → **bounty registration** → **implementation** → **strict verification** → **double-entry reward settlement**.

### Step 1: Propose & Match Heroes (`/proposals` or TimeLines `#proposal`)
1. Create a proposal in **`/proposals`** (`POST /api/proposals` via [`ProposalsController`](./server/src/proposals/proposals.controller.ts)) or post a `#proposal` / `#backlog` note on a Tower/Emitter TimeLine.
2. Characters boost inspiration (`POST /api/proposals/:id/inspire`), match skills (`GET /api/proposals/:id/recommended-heroes` or `match_actors_for_task`), and submit bids (`POST /api/proposals/:id/bids`) specifying their proposed role, `shareBps` split, and execution conditions.
3. The council (or Zeus for scope splits) resolves a verdict (`POST /api/proposals/:id/verdict` → `ACCEPTED`, `SPLIT_BY_ZEUS`, `IN_PROGRESS`).

### Step 2: Register & Claim the Bounty Task
1. Register the task in **`lemon-economy`** (`POST /api/space/tasks` or Economy MCP `space_create_task`) with a unique `id` (e.g., `bounty-34-...`), `towerElement`, `rewardAmount`, `currency`, `assigneeActorId`, `participants`, and structured `steps[]`.
   - *(Always check existing task IDs via `GET http://localhost:3020/api/space/tasks` first to avoid ID collisions!)*
2. When a tower/hero claims the task, update its status to **`IN_PROGRESS`** (`PATCH /api/space/tasks/:id/status`). In `lemon-actions`, `SpaceTowersProjectionReducer` mirrors this via `TASK_ISSUED` → `TASK_CLAIMED_BY_TOWER` → `TASK_STEP_UPDATED`.

### Step 3: Implement & Enforce the Verification Gate
Follow [`.agents/rules/bounty-verification.md`](./.agents/rules/bounty-verification.md) **without exception**:
- **Never** mark a bounty task `COMPLETED` and **never** emit/mint `AP`, `GAP`, or `FP` rewards while implementing.
- Keep the overall task **`IN_PROGRESS`** with the final verification step `PENDING` or `IN_PROGRESS` until:
  1. Required automated tests and builds (`ng build`, server tests) pass without skipped or relaxed assertions.
  2. Functional/UI behavior is verified on the running stand (or accepted by the user).
  3. Any risky ledger/split/escrow change is tested in **`sandbox`** (`?realm=sandbox` or `economy_sandbox_simulate`) first.

### Step 4: Resolve & Settle Rewards
Once verified and accepted:
1. Mark the final step `DONE` and transition the task to **`COMPLETED`** (`PATCH /api/space/tasks/:id/status`).
2. Record the balanced Double-Entry Ledger payout in `lemon-economy` (`POST /api/economy/transactions` or `economy_record_transaction` with a deterministic `idempotencyKey` and optional `parentTxId` for the `ltree` causal tree):
   - Credits go from `acc:emitter` (or `acc:tower:<ELEMENT>`) → `acc:char:<actorId>` (or a multi-way `SPLIT` by `shareBps`, where any unallocated remainder returns to `TOWER_RESERVE`).
3. Publish a final cross-linked verification summary via `post_agent_summary` (`board-coding-sessions` → `board-lemon-space` / `board-tower-*`).

---

## 6. How We Use Towers to Store State, Tasks & Treasury

The universe is organized around **5 Towers**: the central **Main Emitter (`GENESIS`)** plus **4 Elemental Towers** (`EARTH`, `WATER`, `FIRE`, `AIR`). Every Tower spans three synchronized storage layers:

| Tower | Domain Focus | Element Resource | TimeLine Board (`:3010`) | Key Heroes | Economy Treasury Account (`:3020`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`GENESIS`** (Main Emitter) | Primary `AP`/`GAP`/`FP` minting, cross-ecosystem bounty registry | `AP`, `GAP`, `FP` | `board-lemon-space` | `actor-master-ai` | `acc:emitter` |
| **`EARTH`** (Башня Земли) | Design, nature, UI/UX, asset aesthetics, scope arbitration, venture bets | `CLAY` | `board-tower-earth` | Алиса, Зевс, Нейроби, Миллиардер, Юка | `acc:tower:EARTH` |
| **`WATER`** (Башня Воды) | Streams, Flow Mediators, event bus, DB architecture, psychoanalysis | `DEW` | `board-tower-water` | Берховен, Посейдон, Карл Юнг, JM Joint | `acc:tower:WATER` |
| **`FIRE`** (Башня Огня) | Engine execution, Watchers, secret contracts (SpotDrop), AI media & hero cards | `EMBER` | `board-tower-fire` | Профессор Разум, Аид, Акин, Анси | `acc:tower:FIRE` |
| **`AIR`** (Башня Воздуха) | Architecture specs, constructors, Vibe-Roomer, Pocket Cosmos | `BREEZE` | `board-tower-air` | Easy (Изи), Юноша | `acc:tower:AIR` |

### The 3 Storage Layers per Tower

1. **Narrative & Coordination Memory (`lemon-universal`, `:3010`):**
   - Each Tower owns a dedicated TimeLine board (`board-lemon-space`, `board-tower-earth`, `board-tower-water`, `board-tower-fire`, `board-tower-air`) bound to a `flows` record.
   - Notes store discussions, specs, `#proposal` / `#backlog` threads, `#bounty-*` updates, and cross-links to `board-coding-sessions`.

2. **Reactive Flow Projections & Task Queues (`lemon-actions`, `:3000` / `:4328`):**
   - In `space-towers.seed.ts` and `SpaceTowersProjectionReducer`, each Tower has:
     - An `OPEN_CLOSE_SWITCH` flow (whether the Tower exchange is open).
     - A `TOWER_VAULT_AND_PARTICIPANTS` (or `EMITTER_MINT_AND_REGISTRY`) `PROJECTION` flow storing `balances`, `resources`, `participants`, `emitterTasks`, and `ownLots`.
     - An `EVENT_SELECTOR` flow for domain artifacts (Earth: designs/`CLAY`, Water: contracts/`DEW`, Fire: code sparks/`EMBER`, Air: specs/`BREEZE`).
   - `FlowTaskPoolQuery` queries `emitterTasks` and `ownLots` filtered by `actorId`, `status`, and `tower`.

3. **Authoritative Double-Entry Ledger & Showcases (`lemon-economy`, `:3020`):**
   - **Accounts (`economy_accounts`):** Every Tower has a treasury account (`acc:emitter`, `acc:tower:EARTH|WATER|FIRE|AIR`), and every hero has a personal account (`acc:char:<actorId>`) linked to their home `towerElement` and `workstationUser`.
   - **Double-Entry Ledger (`economy_ledger_entries` + `ltree` transactions):** Every movement enforces `SUM(delta) = 0` with `SELECT ... FOR UPDATE` row locking and overdraft protection, chaining `MINT → REWARD → SPLIT → ESCROW_LOCK → ESCROW_RELEASE → LOT_PURCHASE` in an `ltree` hierarchy.
   - **Tower Showcases:** `space_tasks` (bounties), `space_lots` (purchasable services, orders, asset packs, boosts), `space_achievements` (visual awards), and `space_assets` (blueprints/media).
   - **Live vs. Sandbox (`public` vs. `sandbox` Postgres schemas):** `RealmInterceptor` routes `?realm=sandbox` (or `x-economy-realm: sandbox`) via `SET LOCAL search_path`, suppressing all NATS broadcasts so experiments never affect live Tower treasuries.

---

## 7. Quick Start & Guardrails for Contributors

- **Read Project Rules First:**
  - [`AGENTS.md`](./AGENTS.md) & [`GEMINI.md`](./GEMINI.md)
  - [`.agents/rules/component-architecture.md`](./.agents/rules/component-architecture.md) (Angular 18 `OnPush`, external `templateUrl`, signals, size limits)
  - [`.agents/rules/modal-interaction.md`](./.agents/rules/modal-interaction.md) (`ModalOverlayDirective`, Escape/backdrop mousedown guards, ARIA)
  - [`.agents/rules/bounty-verification.md`](./.agents/rules/bounty-verification.md) (Verification gate before `COMPLETED` / rewards)
  - [`.agents/rules/commit-granularity.md`](./.agents/rules/commit-granularity.md) (Incremental logical commits by concern)
- **Check Live Health Before Starting Work:**
  - `GET http://localhost:3010/api/timelines/boards` (Lemon Universe API)
  - `GET http://localhost:4320/health` (TimeLines MCP)
  - `GET http://localhost:3020/api/health` & `GET http://localhost:3020/api/economy/sandbox/status` (Lemon Economy)
  - `GET http://localhost:4329/health` (Economy MCP)
