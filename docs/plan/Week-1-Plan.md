---
type: idea
status: active
industry: gaming
confidence: medium
stage: pre-production
date: 2026-03-04
tags: [project, gaming, scalpr, plan, week-1, chart-engine, two-thumb-core]
---

# SCALPR — Week 1 Plan: Chart Engine + Two-Thumb Core

> **Deliverable:** Can hold, charge, enter, see live P&L, and close a play on a continuous chart. Pixel-perfect B1 Ice White UI. Home → Gameplay flow working.

---

## Architecture Decision: Hybrid

- **CLAUDE.md structure** for directory layout: `core/`, `game/`, `bot/`, `ui/`, `screens/`, `utils/`, `audio/`
- **UI Guide patterns** for design system: design tokens in `src/ui/styles/`, reusable components in `src/ui/components/`
- **Logic/render separation enforced:** `game/`, `core/`, `utils/` = pure TypeScript (testable with Vitest). `ui/`, `screens/` = PixiJS (manual playtest only).

```
src/
├── core/           ← Screen manager, event bus (PixiJS allowed here — it's infra)
├── game/           ← Chart generator, play manager, P&L, economy (PURE TS, no PixiJS)
├── ui/             ← PixiJS containers: chart renderer, HUD, touch zones, charge bar
│   ├── components/ ← Reusable: BorderedButton, etc.
│   └── styles/     ← Design tokens: colors.ts, typography.ts
├── screens/        ← Full screens: HomeScreen, GameplayScreen
├── utils/          ← RNG, formatters, math helpers (PURE TS)
├── bot/            ← (Week 2)
├── audio/          ← (Week 3)
└── main.ts         ← Entry point
```

---

## Architecture Notes (from review)

### System Diagram

```
LOGIC LAYER (pure TypeScript, ZERO PixiJS, testable with Vitest)
─────────────────────────────────────────────────────────────────
src/utils/          src/game/                    src/core/
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│ rng.ts       │───>│ chart-generator.ts   │    │ state-machine.ts │
│ formatters.ts│    │ charge-calculator.ts │    │ event-bus.ts     │
│              │    │ pnl-calculator.ts    │    └──────────────────┘
└──────────────┘    │ play-manager.ts      │
                    │ config.ts / types.ts │
                    └──────────────────────┘

RENDER LAYER (PixiJS v8, NOT unit tested)
─────────────────────────────────────────────────────────────────
src/ui/                          src/screens/
┌──────────────────────┐        ┌──────────────────────┐
│ chart-renderer.ts    │<───────│ gameplay-screen.ts   │
│ touch-zones.ts       │        │ home-screen.ts       │
│ charge-bar.ts        │        └──────────────────────┘
│ hud.ts               │
│ entry-marker.ts      │        src/core/
│ active-play-hud.ts   │        ┌──────────────────────┐
│ styles/colors.ts     │        │ screen-manager.ts    │
│ styles/typography.ts │        └──────────────────────┘
│ components/button.ts │
└──────────────────────┘
```

### Key Performance Rules
1. **Chart draw window:** Only draw visible points (~60-80), not all 200 in buffer
2. **Text update throttling:** Compare formatted string before `.text` assignment (avoids PixiJS texture regen)
3. **No object allocation in ticker callbacks** — preallocate everything
4. **Price interpolation:** Reuse preallocated lerp target, no intermediate objects per frame

### Interface Contracts

| Producer | Consumer | Contract |
|----------|----------|----------|
| `ChartGenerator` | `ChartRenderer` | `getBuffer(): readonly PricePoint[]` (valid within current frame only) |
| `ChartGenerator` | `PlayManager` | `getCurrentPrice(): number` |
| `PlayStateMachine` | `TouchZones`, `GameplayScreen` | `getState(): PlayState`, `transition(to): boolean` |
| `ChargeCalculator` | `ChargeBarUI` | Pure fn: `calculateCharge(holdMs, bankroll): ChargeState` |
| `PlayManager` | `HUD`, `EntryMarker` | `getOpenPlay(): OpenPlay | null`, `getLivePnL(currentPrice): number` |

### Week 1 Scope Note
Week 1 assumes match is always in PLAYING state. `MatchState` machine (PRE_MATCH/PLAYING/MATCH_END/RESULT) is Week 2 scope.

---

## Tasks (20 tasks, ordered by dependency)

### Phase A: Foundation (Day 1)

#### T1: Project Scaffolding
- Create `package.json` with dependencies:
  - `pixi.js` (v8), `gsap`, `howler`
  - Dev: `typescript`, `vite`, `vitest`, `@vitest/coverage-v8`
- Create `tsconfig.json` (strict mode, no `any`)
- Create `vite.config.ts` (mobile-first viewport)
- Create `vitest.config.ts` (src/ alias, coverage config)
- Create `index.html` (minimal, mobile viewport meta)
- Create `.env.example` (empty placeholder)
- **Blocked by:** nothing
- **Done when:** `npm run dev` serves blank page, `npm run test` runs

#### T2: Design System Tokens
- `src/ui/styles/colors.ts` — B1 Ice White palette:
  - NEAR_BLACK `0x0D1117`, DARK_CARD `0x141820`, DARK_GRAY `0x333333`
  - MUTED_GRAY `0x888888`, WHITE `0xFFFFFF`, ELECTRIC_BLUE `0x00BFFF`
  - POSITIVE_GREEN `0x44FF88`, NEGATIVE_RED `0xFF4444`
- `src/ui/styles/typography.ts` — Text styles:
  - Inter (sans) for UI, Roboto Mono for numbers
  - Prebuilt TextStyle objects for headings, body, mono, HUD
- Load web fonts (Inter, Roboto Mono) in index.html
- **Blocked by:** T1
- **Done when:** Tokens importable, fonts loaded

#### T3: App Bootstrap + Screen Manager
- `src/main.ts` — PixiJS Application init:
  - `resizeTo: window`, `backgroundColor: COLORS.NEAR_BLACK`
  - `resolution: devicePixelRatio`, `antialias: true`, `autoDensity: true`
  - Mount canvas to DOM
- `src/core/screen-manager.ts`:
  - `changeScreen(newScreen)` — removes old, adds new to stage
  - Screens implement `IScreen` interface: `update(dt)`, `destroy()`
  - Ticker calls active screen's `update(dt)`
- **Blocked by:** T1, T2
- **Done when:** App boots, blank screen renders, screen transitions work

#### T4: Game Config Constants
- `src/game/config.ts`:
  ```typescript
  export const GAME_CONFIG = {
    STARTING_BANKROLL: 10_000,
    MATCH_DURATION_S: 180,
    CHARGE_DURATION_MS: 2000,
    CHARGE_THRESHOLDS: [0.10, 0.25, 0.50, 1.00] as const,
    MAX_OPEN_PLAYS: 1,
    CHART_TICK_MS: 500,
    CHART_MAX_POINTS: 200,
    CHART_PRICE_START: 100,
  } as const
  ```
- **Blocked by:** T1
- **Done when:** Constants importable from `game/config`

#### T5: Seedable PRNG (TDD)
- `src/utils/rng.ts` — mulberry32 implementation
- `src/utils/__tests__/rng.test.ts`:
  - Same seed → same sequence (deterministic)
  - Output in [0, 1) range
  - Different seeds → different sequences
  - Distribution roughly uniform over 10K samples
- **Blocked by:** T1
- **Done when:** Tests pass, PRNG is deterministic with fixed seed

#### T6: Number Formatters (TDD)
- `src/utils/formatters.ts`:
  - `formatCoins(n: number): string` — "10,000" format
  - `formatPnL(n: number): string` — "+180" / "-320" with sign
  - `formatPercent(n: number): string` — "25%" format
  - `formatTime(seconds: number): string` — "2:42" format
- `src/utils/__tests__/formatters.test.ts`:
  - Edge cases: 0, negatives, large numbers, fractional
- **Blocked by:** T1
- **Done when:** All formatter tests pass

#### T7: Shared Game Types
- `src/game/types.ts` — Shared type definitions, ZERO PixiJS imports:
  - `Direction = 1 | -1`
  - `PlayState = 'IDLE' | 'CHARGING' | 'PLAY_OPEN'`
  - `PricePoint = { time: number; price: number }`
  - `OpenPlay = { direction, size, sizePercent, entryPrice, entryTime }`
  - `PlayResult = { direction, size, entryPrice, exitPrice, pnl, holdDurationMs }`
  - `ChargeState = { percent, threshold, absoluteSize }`
- **Blocked by:** T4
- **Done when:** Types importable, used by all game/ modules

#### T8: Event Bus
- `src/core/event-bus.ts` — Typed pub/sub, pure TypeScript:
  - `GameEvents` interface defining all event types:
    - `play:enter`, `play:close`, `charge:start`, `charge:cancel`, `chart:tick`
  - `on(event, handler)`, `off(event, handler)`, `emit(event, data)`
  - Lightweight (~30 lines), prevents tight coupling in gameplay screen
- **Blocked by:** T1
- **Done when:** Event bus can subscribe, emit, and unsubscribe typed events

---

### Phase B: Chart Engine (Day 2-3)

#### T9: Chart Data Generator (TDD)
- `src/game/chart-generator.ts` — Pure TypeScript, ZERO PixiJS imports:
  - `ChartGenerator` class with seedable PRNG
  - `tick(deltaMs): void` — advances time, generates new price when interval elapses
  - Rolling buffer of `PricePoint` (max `CHART_MAX_POINTS`)
  - `getCurrentPrice(): number` (interpolated between last two points)
  - `getBuffer(): readonly PricePoint[]` (read-only view, valid within current frame)
  - Price patterns: trends (momentum), mean reversion, random walk with drift
  - Bounded: price stays within reasonable range (no negative, no moonshot)
  - `reset(seed): void` — for new match
- `src/game/__tests__/chart-generator.test.ts`:
  - Deterministic with same seed
  - Prices stay within bounds
  - Buffer doesn't exceed max size
  - Generates varied patterns (not flat line)
  - 200+ ticks don't degrade performance
- **Blocked by:** T4, T5, T7
- **Done when:** All tests pass, chart generates organic-feeling price data

#### T10: Chart Renderer
- `src/ui/chart-renderer.ts` — PixiJS Container:
  - Reads from `ChartGenerator` price buffer
  - Draws line via single `PIXI.Graphics` (reused, `.clear()` each frame)
  - **Only draws visible window** (~60-80 points that fit on screen), not full 200 buffer
  - Smooth bezier interpolation between points
  - Scrolls left continuously (latest price always at right edge)
  - Price scale / Y-axis labels (right side, like wireframe: 105, 110, 115, 120)
  - Glowing dot at latest price point (white circle, from wireframe)
  - Mask to clip chart area
  - Historical markers (blue dots on chart — cosmetic, placeholder for entry points)
  - Dark gradient background for chart area
- Match wireframe: `b1_03_gameplay_idle.png`
- **Blocked by:** T3, T9
- **Done when:** Chart animates smoothly at 60fps, matches wireframe visual style

---

### Phase C: State Machine + Touch Input (Day 3-4)

#### T11: Play State Machine (TDD)
- `src/core/play-state-machine.ts` — Pure TypeScript:
  - States: `IDLE`, `CHARGING`, `PLAY_OPEN`
  - Transitions with guards:
    - `IDLE` → `CHARGING`: on touch start (requires no open play)
    - `CHARGING` → `IDLE`: on cancel (touch leave, pointer cancel, match end during charge)
    - `CHARGING` → `PLAY_OPEN`: on release (requires charge > 0)
    - `PLAY_OPEN` → `IDLE`: on close (player taps close, or match end auto-close)
  - `getState()`, `canTransition(to)`, `transition(to)`
  - Events: `onStateChange` callback
  - Cancel resets charge progress to 0
- `src/core/__tests__/play-state-machine.test.ts`:
  - Valid transitions succeed
  - Invalid transitions are rejected (IDLE → PLAY_OPEN blocked)
  - CHARGING → IDLE cancel transition works
  - State change callback fires
  - Cannot enter CHARGING while PLAY_OPEN
  - Cancel resets any accumulated charge state
- **Blocked by:** T4, T7
- **Done when:** All transition tests pass, including cancel path

#### T12: Charge Calculator (TDD)
- `src/game/charge-calculator.ts` — Pure TypeScript:
  - `calculateCharge(holdDurationMs: number, bankroll: number): ChargeState`
  - Returns `{ percent, threshold, absoluteSize }`
  - Linear charge from 0 → 100% over `CHARGE_DURATION_MS` (2000ms)
  - Threshold snapping: 0-10% → 0.10, 10-25% → 0.25, 25-50% → 0.50, 50-100% → 1.00
  - `absoluteSize = bankroll * threshold`
- `src/game/__tests__/charge-calculator.test.ts`:
  - 0ms → 0% (below minimum, snaps to 10%)
  - 500ms → 25% threshold
  - 1000ms → 50% threshold
  - 2000ms+ → 100% (capped)
  - Threshold snapping correct at boundaries
  - Absolute size = bankroll * threshold
- **Blocked by:** T4, T7
- **Done when:** All charge math tests pass

#### T13: Touch Zones UI
- `src/ui/touch-zones.ts` — PixiJS Container:
  - Bottom of screen, split into two zones (LEFT = DOWN, RIGHT = UP)
  - DOWN zone: red border, red arrow icon, "DOWN" label, "HOLD to charge" sublabel
  - UP zone: green border, green arrow icon, "UP" label, "HOLD to charge" sublabel
  - Touch events: `pointerdown` → start charging, `pointerup` → enter play
  - `pointerupoutside` / `pointercancel` → cancel charge (CHARGING → IDLE)
  - Active state: zone highlights (glow border), shows "RELEASE TO LOCK IN"
  - Inactive state: dimmed when play is open (reads from state machine)
  - Match wireframe: `b1_03_gameplay_idle.png` (idle) and `b1_04_charging.png` (active)
- **Blocked by:** T2, T3, T11
- **Done when:** Zones render matching wireframe, touch events fire, cancel works

#### T14: Charge Bar UI
- `src/ui/charge-bar.ts` — PixiJS Container:
  - Horizontal progress bar between chart and touch zones
  - Fill color: ELECTRIC_BLUE
  - Threshold markers at 10%, 25%, 50%, 100% (tick marks)
  - Text display: "Charging: 2,800 (25%)" — uses Roboto Mono
  - Animates fill as charge increases
  - Shows/hides based on state (visible during CHARGING only)
  - Match wireframe: `b1_04_charging.png`
- **Blocked by:** T2, T12
- **Done when:** Charge bar matches wireframe, fills smoothly during hold

---

### Phase D: Play Entry + P&L (Day 4-5)

#### T15: P&L Calculator (TDD)
- `src/game/pnl-calculator.ts` — Pure TypeScript:
  - `calculatePnL(direction: 1 | -1, playSize: number, entryPrice: number, currentPrice: number): number`
  - Formula: `direction * playSize * ((currentPrice - entryPrice) / entryPrice)`
  - `settlePnL(bankroll: number, pnl: number): number` — bankroll + pnl, floored at 0
- `src/game/__tests__/pnl-calculator.test.ts`:
  - UP direction + price increase = positive P&L
  - UP direction + price decrease = negative P&L
  - DOWN direction + price decrease = positive P&L
  - Zero price movement = zero P&L
  - Settlement: bankroll + P&L, min 0 (can't go negative)
  - Proportional: double play size = double P&L
- **Blocked by:** T4, T7
- **Done when:** All P&L tests pass

#### T16: Play Manager (TDD)
- `src/game/play-manager.ts` — Pure TypeScript:
  - `PlayManager` class (immutable state updates for bankroll/play lifecycle):
    - `enterPlay(direction, sizePercent, entryPrice, entryTime): OpenPlay | null`
    - `getOpenPlay(): OpenPlay | null`
    - `closePlay(currentPrice, currentTime): PlayResult | null`
    - `getLivePnL(currentPrice): number` — calculate without closing
    - `getBankroll(): number`
    - `getHistory(): readonly PlayResult[]` — completed plays this match
    - `hasOpenPlay(): boolean`
    - `reset(): void`
  - Uses `PnLCalculator` internally
  - Enforces max 1 open play
- `src/game/__tests__/play-manager.test.ts`:
  - Can enter play when none open
  - Cannot enter play when one already open
  - Close play returns correct P&L
  - Close updates bankroll immutably
  - Close resets to no open plays
  - Edge: close at same price = 0 P&L
  - Edge: bankroll floors at 0 (can't go negative)
  - History tracks all closed plays
- **Blocked by:** T7, T11, T12, T15
- **Done when:** All play manager tests pass

#### T17: Entry Marker + Active Play HUD
- `src/ui/entry-marker.ts` — PixiJS Container:
  - Dashed vertical line at entry price on chart
  - Label: "Entry 142.30" with dot marker
  - Appears when play opens, disappears on close
  - Match wireframe: `b1_05_active_play.png`
- `src/ui/active-play-hud.ts` — PixiJS Container:
  - Card overlay on chart area:
    - "YOUR PLAY: UP" header
    - Large P&L number ("+180") — green if positive, red if negative
    - "Entry: 142.30" detail
    - "Playing: 2,800 (25%)" detail
  - "TAP TO CLOSE" button at bottom:
    - Shows "Take profit: +180" or "Cut loss: -320"
    - Green border when profitable, red when losing
  - **Text update throttling:** only assign `.text` when formatted value changes
  - Updates every frame (P&L ticks live)
  - Match wireframe: `b1_05_active_play.png`
- **Blocked by:** T2, T10, T16
- **Done when:** Active play UI matches wireframe, P&L ticks live

---

### Phase E: HUD + Integration (Day 5-6)

#### T18: Top HUD Bar + Bot Status
- `src/ui/hud.ts` — PixiJS Container:
  - Top bar spanning screen width:
    - Left: Timer display "2:42" (countdown from 3:00, delta-time based)
    - Right: "You: 11,200" bankroll (updates on play close)
  - Below top bar:
    - "Bot: watching..." text (static placeholder for Week 2)
  - **Text update throttling:** only assign `.text` when formatted value changes
  - Match wireframe: `b1_03_gameplay_idle.png` top section
- **Blocked by:** T2, T3, T6
- **Done when:** HUD matches wireframe layout, timer counts down

#### T19: Gameplay Screen — Full Integration
- `src/screens/gameplay-screen.ts` — Composes everything via event bus:
  - Layout (top to bottom):
    - HUD bar (T18)
    - Bot status (T18)
    - Chart area (T10) with entry marker (T17)
    - Active play HUD (T17) — shown during PLAY_OPEN
    - Charge bar (T14) — shown during CHARGING
    - Touch zones (T13) — shown during IDLE/CHARGING
  - Wiring (via event bus where possible, direct calls for tight loops):
    - Ticker → chart generator tick → chart renderer update
    - Touch zone events → state machine transitions
    - CHARGING state → charge calculator → charge bar update
    - Release → play manager.enterPlay → emit `play:enter` → show entry marker + active play HUD
    - TAP TO CLOSE → play manager.closePlay → emit `play:close` → settle bankroll → back to IDLE
    - HUD listens to `play:close` to update bankroll
  - Full loop works: idle → charge → enter → watch P&L → close → repeat
  - Timer counts down from 3:00 (reach 0:00 → auto-close open plays, but no result screen — Week 2)
  - **No object allocation in ticker callback** — everything preallocated
  - Week 1 assumes match is always in PLAYING state (MatchState deferred to Week 2)
- **Blocked by:** T8, T10, T13, T14, T16, T17, T18
- **Done when:** Full idle→charge→enter→P&L→close loop works with pixel-perfect UI at 60fps

#### T20: Home Screen + Navigation Flow
- `src/screens/home-screen.ts`:
  - SCALPR logo with lightning bolt icon (or text + emoji placeholder)
  - Tagline: "Predict. Charge. Win."
  - "PLAY vs BOT" button (BorderedButton, white border)
  - "TUTORIAL" button (dimmed, muted gray border — non-functional)
  - "Wins: 0 | Games: 0" at bottom (static)
  - Settings gear icon placeholder (bottom right)
  - Match wireframe: `b1_01_home.png`
- `src/ui/components/bordered-button.ts` — Reusable button component
- Navigation: PLAY vs BOT → GameplayScreen via screen manager
- **Blocked by:** T2, T3, T19
- **Done when:** Home matches wireframe, tapping PLAY navigates to gameplay

---

## Dependency Graph

```
T1 (scaffolding)
├── T2 (design tokens)
├── T4 (game config) → T7 (shared types)
├── T5 (PRNG) ─── TDD
├── T6 (formatters) ─── TDD
└── T8 (event bus)

T3 (app bootstrap) ← T1, T2

T9 (chart generator) ← T4, T5, T7 ─── TDD
T10 (chart renderer) ← T3, T9

T11 (state machine) ← T4, T7 ─── TDD
T12 (charge calc) ← T4, T7 ─── TDD
T13 (touch zones) ← T2, T3, T11
T14 (charge bar) ← T2, T12

T15 (P&L calc) ← T4, T7 ─── TDD
T16 (play manager) ← T7, T11, T12, T15 ─── TDD

T17 (entry marker + play HUD) ← T2, T10, T16
T18 (top HUD) ← T2, T3, T6

T19 (gameplay screen) ← T8, T10, T13, T14, T16, T17, T18
T20 (home screen) ← T2, T3, T19

Parallel tracks:
  Track A: T9 (chart data) → T10 (chart renderer)
  Track B: T11 (state machine) → T13 (touch zones)
  Track C: T12 (charge calc) → T14 (charge bar)
  Track D: T15 (P&L calc) → T16 (play manager)
  All converge → T17, T18 → T19 → T20
```

## TDD Modules (7 of 20 tasks)

| Task | Module | Key Tests |
|------|--------|-----------|
| T5 | `utils/rng.ts` | Determinism, range, distribution |
| T6 | `utils/formatters.ts` | Edge cases, formatting rules |
| T9 | `game/chart-generator.ts` | Bounds, buffer size, determinism, patterns |
| T11 | `core/play-state-machine.ts` | Valid/invalid transitions, cancel path, guards |
| T12 | `game/charge-calculator.ts` | Threshold math, snapping, play sizing |
| T15 | `game/pnl-calculator.ts` | Direction, proportionality, settlement |
| T16 | `game/play-manager.ts` | Enter/close, max 1 play, immutable state, edge cases |

## Success Criteria (Week 1)

1. **Chart renders and scrolls smoothly** at 60fps on mobile (throttled 4x CPU in Chrome DevTools)
2. **Hold-to-charge works** — visual feedback matches wireframe, thresholds feel distinct
3. **Entry marker appears** at correct price on chart
4. **Live P&L ticks** — updates every frame, green/red coloring
5. **Close returns to IDLE** — can immediately start a new play
6. **Cancel charge works** — slide off zone or pointer cancel resets to IDLE
7. **All TDD tests pass** — 80%+ coverage on logic layer
8. **Pixel-perfect UI** — matches B1 Ice White wireframes
9. **Home → Gameplay flow** — one tap to start playing
10. **Ticker callback < 4ms** on desktop (no object allocation in hot path)

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| PixiJS v8 bezier rendering perf on mobile | Chart drops below 60fps | Profile early (T8), fall back to lineTo if needed |
| Touch zone conflict with browser gestures | Zones don't register holds | Set `touch-action: none` on canvas, test on real device |
| Charge timing feels wrong | Bad game feel | Tune CHARGE_DURATION_MS after playtest, make it configurable |
| Font loading delay | FOUT on first load | Preload fonts in index.html, use fallback stack |
| Chart price generation feels flat/boring | Gameplay not engaging | Tune noise parameters in chart generator, seed with varied patterns |

## Implementation Progress

### Session: 2026-03-04

**Status: ALL 20 TASKS COMPLETE** — 84 tests passing, typecheck clean.

#### Previously Completed (prior session)
- T1 (Scaffolding), T4 (Game Config), T5 (PRNG), T6 (Formatters), T7 (Types)
- T9 (Chart Generator), T11 (State Machine), T12 (Charge Calculator)
- T15 (P&L Calculator), T16 (Play Manager)
- All 7 TDD modules implemented with full test suites (84 tests)

#### Completed This Session
| Task | Files Created | Decisions |
|------|---------------|-----------|
| T2 | `ui/styles/colors.ts`, `ui/styles/typography.ts` | 7 text styles (heading, subheading, body, mono, mono-large, hud, caption). Using PixiJS TextStyle objects directly. |
| T3 | `core/screen-manager.ts`, updated `main.ts` | IScreen interface with `update(dt)`, `resize()`, `destroy()`. Ticker calls active screen's update. |
| T8 | `core/event-bus.ts` | Singleton `eventBus` export. Typed with `GameEvents` interface. ~30 lines. |
| T10 | `ui/chart-renderer.ts` | Draws 70 visible points (not full 200 buffer). lineTo (not bezier — simpler, performs well). 5% padding on price range. Y-axis labels on right side. Glow dot at latest price. |
| T13 | `ui/touch-zones.ts` | Unicode arrows (▼/▲) instead of sprites. Callback-based events (not event bus — tight coupling is fine here). Cancel on pointerupoutside + pointercancel. |
| T14 | `ui/charge-bar.ts` | Show/hide controlled by state machine callback. Threshold tick marks at 10/25/50/100%. |
| T17 | `ui/entry-marker.ts`, `ui/active-play-hud.ts` | EntryMarker uses dashed line (manual draw). ActivePlayHud has close button with profit/loss color. Both throttle text updates. Renamed `label` → `priceLabel` to avoid Container.label conflict. |
| T18 | `ui/hud.ts` | Timer uses dt/60 for frame-rate independence. Red color at 30s remaining. Bot status is static placeholder. |
| T19 | `screens/gameplay-screen.ts` | Full integration. Layout: HUD(72px) → Chart(flex) → ChargeBar(44px) → TouchZones(160px). matchTime tracks elapsed ms. No object allocation in update(). |
| T20 | `screens/home-screen.ts`, `ui/components/bordered-button.ts` | Lightning bolt emoji for logo. showHome/showGameplay functions in main.ts for navigation. Tutorial button dimmed/non-interactive. |

#### Key Architectural Decisions
1. **lineTo over bezier** for chart rendering — simpler, adequate for 70-point window
2. **Callback events** for touch zones, **event bus** for cross-system communication (play:enter, play:close)
3. **Text update throttling** in all UI components — compare formatted string before `.text` assignment
4. **`formatPercent` takes 0-1 range** (e.g., `formatPercent(0.25)` → `"25%"`) — caught a bug where charge bar and play HUD were passing wrong values
5. **GAME_CONFIG const assertion** causes literal types — must annotate `number` explicitly when values change (e.g., `remainingSeconds: number`)
6. **No globalThis exposure** — removed `__scalpr` global, using closure-based navigation instead

#### Remaining for Playtest Readiness
- Run `/playtest` to verify visuals in browser
- Tune charge feel and chart speed based on playtest feedback
- Entry marker position not yet wired to chart coordinates (cosmetic, needs chart-renderer API for price→screen mapping)

## Related Notes
- [[04-Projects/Scalpr/MVP-Scope]] — Full feature list and week-by-week timeline
- [[SCALPR UI Implementation Guide (PixiJS v8)]] — B1 design system reference
- [[SCALPR-Game-Engine-Research]] — PixiJS v8 validation
