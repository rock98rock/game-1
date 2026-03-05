---
type: idea
status: active
industry: gaming
confidence: medium
date: 2026-03-05
tags: [project, multiplayer, lan, networking, websocket]
---

# SCALPR — LAN Multiplayer Plan

> **Goal:** Let 2-4 players on the same WiFi play together in real-time.
> **Architecture:** MacBook runs a Node.js WebSocket server + Vite dev server. Phones connect via browser.

---

## One-Liner

LAN multiplayer where a MacBook hosts the game server, phones connect over WiFi, and 2-4 players compete on a shared chart with bots filling empty slots.

## Goals

- 2-4 real humans play a match together on the same WiFi
- Server-authoritative chart generation (no cheating, identical data)
- Room codes for matchmaking (host creates room, others join with code)
- Bots optionally fill empty slots (host decides)
- Same game feel as single-player — identical mechanics, just more humans
- Sub-10ms latency on LAN (no client prediction needed)

## Scope

### In Scope
- WebSocket server (Node.js, runs on MacBook)
- Room creation with 4-digit codes
- Player join/leave handling
- Server-side chart generation (move ChartGenerator to server)
- Server-side match engine (authoritative state)
- Server-side bot AI (fill empty slots)
- Client sends inputs only (charge start/release/close)
- Client receives state updates and renders
- Simple lobby UI (create room / join room)
- Player name entry
- Play mode selection by host (ONE_SHOT / TRADER)

### Out of Scope (v2+)
- Cloud server / internet play
- Auto-matchmaking queue
- Friend lists / profiles
- Chat
- Spectating
- Reconnection after disconnect
- Player authentication
- Leaderboards / rankings
- Anti-cheat beyond server authority

### MVP Definition
Two phones + a MacBook. Create room on one phone, join on the other. Both see the same chart, both can make plays, both see the leaderboard update live. Match ends, results shown. That's it.

---

## Architecture

```
MacBook (192.168.x.x)
┌─────────────────────────────────────────────┐
│                                             │
│  Vite Dev Server (port 5173)                │
│  └─ Serves game client (HTML/JS/CSS)        │
│                                             │
│  WebSocket Server (port 5174)               │
│  ├─ RoomManager                             │
│  │   ├─ createRoom() → roomCode            │
│  │   ├─ joinRoom(code) → playerId          │
│  │   └─ rooms: Map<code, Room>             │
│  ├─ MatchEngine (server-side)               │
│  │   ├─ ChartGenerator (authoritative)      │
│  │   ├─ PlayManager[] (one per player)      │
│  │   ├─ BotPlayer[] (fill empty slots)      │
│  │   └─ MatchTimer                          │
│  └─ NetworkSync                             │
│      ├─ broadcast(gameState) every 500ms    │
│      └─ handleInput(playerId, action)       │
│                                             │
└──────────┬───────────┬───────────┬──────────┘
           │           │           │
      WebSocket    WebSocket   WebSocket
      (WiFi)       (WiFi)      (WiFi)
           │           │           │
        📱 P1       📱 P2       📱 P3
        Client      Client      Client
        └─ Render   └─ Render   └─ Render
        └─ Input    └─ Input    └─ Input
```

### Client-Server Protocol

```typescript
// Client → Server (player inputs only)
type ClientMessage =
  | { type: 'join_room', code: string, playerName: string }
  | { type: 'charge_start', direction: 'UP' | 'DOWN' }
  | { type: 'charge_release' }
  | { type: 'charge_cancel' }
  | { type: 'close_play' }
  | { type: 'addon_start' }          // TRADER mode
  | { type: 'addon_release' }        // TRADER mode
  | { type: 'partial_close_start' }  // TRADER mode
  | { type: 'partial_close_release' }// TRADER mode
  | { type: 'start_match' }          // host only
  | { type: 'toggle_bot_fill' }      // host only

// Server → Client (full state broadcast)
type ServerMessage =
  | { type: 'room_created', code: string, playerId: string }
  | { type: 'room_joined', playerId: string, players: PlayerInfo[] }
  | { type: 'player_joined', player: PlayerInfo }
  | { type: 'player_left', playerId: string }
  | { type: 'match_start', config: MatchConfig }
  | { type: 'game_state', state: GameStateSnapshot }
  | { type: 'match_end', results: MatchResults }
  | { type: 'error', message: string }
  // Immediate acks (sent to individual player, no 500ms wait)
  | { type: 'play_entered', entryPrice: number, size: number, direction: Direction }
  | { type: 'play_closed', exitPrice: number, pnl: number }
  | { type: 'charge_rejected', reason: string }

// Broadcast every 500ms during match
interface GameStateSnapshot {
  timestamp: number
  matchTimeRemaining: number
  currentPrice: number
  priceBuffer: number[]           // last ~50 points for chart rendering
  players: PlayerStateSnapshot[]  // bankroll, play state, visible info
  // Per-player private state (only sent to owning player)
  yourState: {
    livePnL: number
    direction: Direction | null
    chargePercent: number          // 0 if not charging
    openPlaySize: number | null
    openPlayEntryPrice: number | null
  }
}

interface PlayerStateSnapshot {
  id: string
  name: string
  bankroll: number
  isInPlay: boolean
  playSize: number | null         // visible to opponents
  isCharging: boolean
  // direction and P&L NOT included (hidden until match end)
}
```

### State Flow

```
LOBBY PHASE:
  Host creates room → gets 4-digit code
  Players join with code → lobby shows player list
  Host toggles bot fill ON/OFF
  Host taps "Start Match" → server begins countdown

MATCH PHASE (120s):
  Server generates chart (500ms ticks)
  Server broadcasts GameStateSnapshot every tick
  Players send inputs → server validates → updates state → broadcasts
  Bots run server-side on same tick

RESULT PHASE:
  Server auto-closes all plays
  Server sends MatchResults (full reveal: bankrolls, P&L, directions)
  Clients show MatchResultScreen
  Host can start new match or return to lobby
```

---

## Phases & Milestones

### Phase 1: Server Infrastructure + Shared Types (3 tasks)

- [x] **1.1 WebSocket server setup**
  - Create `server/` directory with Node.js + `ws` library
  - Basic WebSocket server on port 5174
  - Connection handling, heartbeat/ping-pong
  - npm script: `npm run server` to start it
  - Vite proxy config for dev (so client connects seamlessly)

- [x] **1.2 Shared types + message protocol**
  - Define TypeScript types in `src/shared/types.ts` (accessible by both server and client)
  - `ClientMessage` and `ServerMessage` discriminated unions
  - Include immediate ack types: `play_entered`, `play_closed`, `charge_rejected`
  - Include `yourState` private field in `GameStateSnapshot`
  - JSON serialization (no binary for LAN MVP)

- [x] **1.3 Room Manager**
  - `createRoom()` → generates 4-digit code, returns room object
  - `joinRoom(code, playerName)` → adds player to room
  - `leaveRoom(playerId)` → removes player, notifies others
  - Max 4 players per room
  - Room auto-destroys when empty
  - Broadcast player list updates to room

### Phase 2: Server-Side Match Engine + Minimal Lobby (3 tasks)

- [ ] **2.1 Server match loop**
  - `setInterval`-based game loop (500ms ticks)
  - Runs `ChartGenerator` + `ChartPacer` + `RubberBand` (all move to server)
  - Runs `PlayOrchestrator` per human player (charge timing is server-authoritative)
  - Runs `BotPlayer[]` for empty slots
  - Match timer, auto-close plays at match end
  - Direct method calls between components (NO global `eventBus` on server)
  - **Security: never expose chart seed to clients**

- [ ] **2.2 Game state broadcast + immediate acks**
  - Broadcast `GameStateSnapshot` every 500ms (on chart tick)
  - Per-player `yourState` with private data (livePnL, direction, charge%)
  - Immediate ack messages on play enter/close (no 500ms wait for feedback)
  - At match end: broadcast full results with reveal

- [ ] **2.3 Minimal lobby + dev workflow**
  - `NetworkClient` class on client: connect, send, receive
  - Basic lobby UI: create room / join room / player list / start match
  - `npm run dev:multi` — starts Vite + WebSocket server together
  - Vite config: expose on `0.0.0.0` for LAN access
  - Display MacBook's local IP in terminal on startup

### Phase 3: Client Refactor (3 tasks)

- [ ] **3.1 Refactor GameplayScreen for multiplayer**
  - Remove local `ChartGenerator`, `ChartPacer`, `RubberBand` (server generates chart)
  - Remove local `PlayOrchestrator` → replace with thin `NetworkPlayProxy`
  - Remove local `BotPlayer` instances (server runs bots)
  - Touch input → send to server instead of local state machine
  - Receive `GameStateSnapshot` → update UI (chart, leaderboard, HUD)
  - Keep all rendering logic (PixiJS) — just change data source

- [ ] **3.2 Client-side state reconciliation**
  - Render chart from server-provided `priceBuffer`
  - Update leaderboard from server player states
  - Show/hide play UI based on server-reported play state
  - Charge bar: run local visual animation, reconcile on server ack
  - **Client-side P&L interpolation** between 500ms broadcasts (lerp price for smooth display)

- [ ] **3.3 Dual-mode GameplayScreen**
  - Support both offline (vs bots, existing flow) and online (server-driven)
  - Mode determined at screen creation: `{ mode: 'offline' | 'online' }`
  - Offline mode unchanged — same as current single-player
  - Online mode uses `NetworkPlayProxy` + server state

### Phase 4: Lobby Polish + Home Screen (2 tasks)

- [ ] **4.1 Full lobby screen**
  - Polish `LobbyScreen` with proper PixiJS UI (not HTML overlay)
  - Room code displayed large and clear
  - Player name input
  - Player list with colors matching in-game leaderboard
  - Host controls: toggle bot fill, select play mode (ONE_SHOT/TRADER)
  - "Start Match" button (host only)

- [ ] **4.2 Home screen updates**
  - Add "Play with Friends" button alongside existing "Play vs Bots"
  - "Play with Friends" → goes to LobbyScreen
  - "Play vs Bots" → existing single-player flow (unchanged)

### Phase 5: Integration & Polish (2 tasks)

- [ ] **5.1 End-to-end testing**
  - Full loop: Home → Lobby → Match → Results → Lobby
  - Test with 2+ phones on same WiFi
  - Handle disconnections gracefully (replace with bot, notify others)
  - Handle host leaving (end match, notify all)

- [ ] **5.2 QoL polish**
  - QR code in terminal for easy phone connection
  - Connection status indicator on client
  - "Waiting for players..." animation in lobby
  - Sound effects for player join/leave

---

## Key Assumptions

1. All players are on the same WiFi network with device-to-device connectivity allowed
2. MacBook is always the host (no phone-as-server for MVP)
3. WiFi latency is <10ms (no client prediction needed)
4. 4 players max is sufficient for the game experience
5. Players are physically nearby (can share room code verbally)
6. Browser WebSocket support is universal on modern phones

## Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| WiFi blocks device-to-device connections | Can't connect | Medium | Instruct to use phone hotspot as fallback |
| Host MacBook goes to sleep | Match dies | Low | Caffeine/settings, warn in docs |
| Player disconnects mid-match | Unfair advantage | Medium | Replace with bot, notify players |
| Chart desync between clients | Different game views | Low | Server-authoritative eliminates this |
| Bundle size increase from networking | Exceeds 500KB target | Low | `ws` is tiny, shared types are small |

## Open Questions

1. Should charge bar be purely local (visual feedback) with server confirmation, or should server drive the charge state too?
2. Should we show a "waiting for server" indicator if a tick is late?
3. How to handle the case where a player's browser tab goes to background (phone locks screen)?

## Tech Choices

| Component | Choice | Why |
|-----------|--------|-----|
| WebSocket lib (server) | `ws` | Lightweight, Node.js native, battle-tested |
| WebSocket lib (client) | Browser native `WebSocket` | Zero dependency, works everywhere |
| Shared types | `shared/types.ts` | Single source of truth for protocol |
| Server runtime | Node.js (same as Vite) | Already in the stack, TypeScript compatible |

## Success Metrics

- Two phones can complete a full match on the same WiFi
- Chart is identical on all devices (server-authoritative)
- Leaderboard updates in real-time across all devices
- Match result shows all players' final bankrolls
- Total round-trip latency < 20ms on LAN

---

## File Structure (New/Modified)

```
server/                          ← NEW: server-side code
├── index.ts                     ← WebSocket server entry point
├── room-manager.ts              ← Room creation, join, leave
├── match-engine-server.ts       ← Server-side match orchestration
└── network-sync.ts              ← State broadcast, input handling

src/
├── shared/                      ← NEW: shared types (accessible by both server + client)
│   └── types.ts                 ← ClientMessage, ServerMessage, GameStateSnapshot
├── network/                     ← NEW: client networking
│   ├── network-client.ts        ← WebSocket client wrapper
│   └── network-play-proxy.ts    ← Thin proxy: sends inputs, receives state
├── screens/
│   ├── lobby-screen.ts          ← NEW: room create/join UI
│   ├── home-screen.ts           ← MODIFIED: add "Play with Friends" button
│   └── gameplay-screen.ts       ← MODIFIED: dual-mode (offline/online)
└── game/
    └── chart-generator.ts       ← REUSED on server (no modifications needed)
```

---

## Architecture Notes (from game-architect review)

### Key Design Decisions

1. **Server-authoritative charge timing.** Client sends `charge_start`/`charge_release`, server computes charge from its own clock. Client runs a local visual-only charge animation for responsiveness. Server ack confirms actual entry.

2. **No global `eventBus` on server.** The singleton EventBus is a UI concern. Server uses direct method calls: `ChartGenerator.tick()` → data → `BotPlayer.update()` → actions → `PlayOrchestrator.process()`. No pub/sub.

3. **Never expose chart seed.** Server generates chart from a seeded PRNG. The seed is never sent to clients. If a client knew the seed, they could predict future prices.

4. **Client-side P&L interpolation.** Between 500ms server broadcasts, client linearly interpolates price for smooth P&L display. This is cosmetic only — server P&L is authoritative.

5. **Dual-mode GameplayScreen.** Rather than rewriting the screen, support both `offline` (existing bot flow) and `online` (server-driven) modes. This preserves the single-player experience unchanged.

### Code Reuse Analysis

| Module | Reuse | Notes |
|--------|-------|-------|
| `ChartGenerator` | 100% server | Pure math, zero PixiJS. Move as-is. |
| `ChartPacer` | 100% server | Must move alongside ChartGenerator. |
| `RubberBand` | 100% server | Must move alongside ChartGenerator. |
| `PlayManager` | 100% server | One instance per player on server. |
| `PositionManager` | 100% server | One per player (TRADER mode). |
| `PlayOrchestrator` | 100% server | One per human player. Handles charge timing. |
| `PlayStateMachine` | 100% server | One per human player. |
| `BotPlayer` | 100% server | Runs bot AI + internal PlayManager. |
| `BotAI` | 100% server | Pure decision logic. |
| `pnl-calculator` | Shared | Server for authority, client for display interpolation. |
| `config.ts` | Shared | Both server and client need constants. |
| `EventBus` | Client-only | Server should NOT use the global singleton. |
| `GameplayScreen` | Major refactor | Strip logic, become pure state renderer in online mode. |

**~90% of game logic reusable on server with zero modifications.**

### Performance Notes

- 500ms broadcast with ~50-point `priceBuffer` = ~1.6KB/s per client. Trivial on LAN.
- Future optimization: send only new points + sequence number, full buffer only on join.
- Preallocate `GameStateSnapshot` object on server, mutate in-place to reduce GC pressure.
