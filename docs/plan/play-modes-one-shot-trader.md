# Play Modes: ONE SHOT + TRADER

## One-Liner
Add two play modes — ONE SHOT (current, simple) and TRADER (add-on, partial close, position management) — selected on pre-match screen.

## Goals
- Give players a skill progression path: learn with ONE SHOT, master with TRADER
- Enable scaling in/out of positions (the most addictive mechanic in real trading)
- Make bots feel smarter with personality-driven add-on and partial close behavior
- Keep the charge bar as the core dopamine mechanic in both modes

## Scope

### In Scope
- TWO MODES: ONE SHOT (current behavior) and TRADER (add-on + partial close)
- Pre-match mode selection toggle (locked during match)
- PositionManager: multi-entry positions, weighted avg entry, free bankroll tracking
- Expanded state machine: CHARGING_ADDON, CHARGING_CLOSE states
- Unified bottom panel (Option D): zones never disappear, labels transform
- Partial close via charge bar (hold close zone → charge % → release)
- Close all via tap on close zone
- Swipe-up-while-holding to cancel (both add-on and partial close)
- Info strip with tap-to-expand entry breakdown
- Bot AI add-on + partial close (personality-driven)
- Risk bar (% of bankroll committed)

### Out of Scope
- Hedging (opposite direction plays while position open)
- In-game mode switching
- Progressive unlock / gating
- Individual entry close (swipe-to-close specific entry)
- Scrollable entry list (max 5 visible)

### MVP Definition
Both modes playable, bots use Trader mode logic, pre-match toggle works, charge bar reused for all actions.

---

## Design Decisions

### UI Layout: Option D — "Unified Bottom"
Bottom zone never disappears. It transforms based on state.

**IDLE (both modes):**
```
┌──────────────────────────┐
│  2:45    Leaderboard     │
├──────────────────────────┤
│                          │
│     📈 CHART             │
│                          │
├──────────────────────────┤
│  ▼ DOWN   │   ▲ UP      │
│  HOLD to   │   HOLD to   │
│  charge    │   charge    │
└──────────────────────────┘
```

**CHARGING (both modes):**
```
├──────────────────────────┤
│ [====== CHARGE BAR =====]│
├──────────────────────────┤
│  ▼ DOWN   │   ▲ UP      │
│            │  RELEASE    │
│            │  TO LOCK IN │
└──────────────────────────┘
```

**PLAY_OPEN — ONE SHOT:**
```
├──────────────────────────┤
│ ▲ +1,234   25% · 142.3  │  ← info strip
├──────────────────────────┤
│                          │
│  [ TAP TO CLOSE  +1,234 ]│  ← full width close button
│                          │
└──────────────────────────┘
```

**PLAY_OPEN — TRADER (e.g. long UP):**
```
├──────────────────────────┤
│ ▲ +1,234  avg:143  40%▊ │  ← info strip + risk bar
├──────────────────────────┤
│  ▼ CLOSE  │   ▲ ADD ON   │
│  TAP=all   │   HOLD to   │
│  HOLD=part │   add size  │
└──────────────────────────┘
```

**Info strip expanded (tap to toggle):**
```
│ ▲ UP  Total: +1,234      │
│ #1  25% @ 142.3    +800  │
│ #2  15% @ 145.1    +434  │
│ avg: 143.2 · risk: 40%   │
│ ─────────────── tap to ▾ │
```

### Gesture Map — TRADER mode (PLAY_OPEN)

**Right zone (same direction as position):**

| Gesture | Action | Feedback |
|---------|--------|----------|
| Hold | Charge bar fills → add-on size | Charge bar: "Adding: 2,500 (25%)" |
| Release | Add on at charged size | New entry marker, info strip updates |
| Swipe up while holding | Cancel add-on | Charge bar disappears |

**Left zone (opposite direction):**

| Gesture | Action | Feedback |
|---------|--------|----------|
| Tap | Close ALL instantly | Bankroll settles, back to IDLE |
| Hold | Charge bar fills → partial close % | Charge bar: "Closing: 1,000 (25%)" |
| Release | Close that % of position | Info strip updates, remaining stays |
| Swipe up while holding | Cancel partial close | Charge bar disappears |

### Mode Selection — Pre-Match Screen
```
┌──────────────────────────┐
│                          │
│       S C A L P R        │
│                          │
│  ┌────────┬─────────┐    │
│  │ONE SHOT│ TRADER  │    │
│  │ active │         │    │
│  └────────┴─────────┘    │
│                          │
│    [ START MATCH ]       │
│                          │
└──────────────────────────┘
```
- Toggle before match, locked during gameplay
- Last-used mode persisted in localStorage

---

## Architecture

### System Diagram
```
  UnifiedBottomPanel ──gestures──> GameplayScreen ──> PlayStateMachine
       |                                |                    |
       |  ┌─ mode='ONE_SHOT' ─────────┐|                   v
       |  │  PlayManager (unchanged)   │|          IDLE → CHARGING
       |  └────────────────────────────┘|              → PLAY_OPEN
       |  ┌─ mode='TRADER' ───────────┐ |              → CHARGING_ADDON
       |  │  PositionManager (new)     │ |              → CHARGING_CLOSE
       |  │  info strip (expandable)   │ |
       |  │  left=CLOSE right=ADD ON   │ |
       |  └────────────────────────────┘ |
       |                                 v
       |                          PlayOrchestrator (new)
       |                          ├── mode: PlayMode
       |                          ├── delegates to PlayManager or PositionManager
       |                          ├── startCharge / releaseCharge / cancelCharge
       |                          └── charge context tracking
       |                                 |
       v                                 v
  InfoStrip (UI)               pnl-calculator (unchanged)

  BotPlayer ──> BotAI (mode-aware)
                ├── IDLE → enter
                ├── PLAY_OPEN → addon (Trader)
                ├── PLAY_OPEN → partial_close (Trader)
                └── PLAY_OPEN → close_all
```

### Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| PlayManager vs PositionManager | Separate classes | No regression risk for ONE SHOT |
| Partial close strategy | Proportional | Simpler than FIFO, more intuitive |
| PlayResult.entryPrice for multi-entry | Weighted average | Type stays unchanged |
| State machine approach | Explicit new states | Guards are testable, cancel paths are correct |
| Mode storage | Constructor param | Never mutated mid-match |
| Bot PRNG for new actions | Existing this.rng | No new RNG source |

### State Machine (Expanded)
```
IDLE            → [CHARGING]
CHARGING        → [PLAY_OPEN, IDLE]
PLAY_OPEN       → [IDLE, CHARGING_ADDON, CHARGING_CLOSE]
CHARGING_ADDON  → [PLAY_OPEN]           // complete or cancel → PLAY_OPEN
CHARGING_CLOSE  → [PLAY_OPEN, IDLE]     // partial → PLAY_OPEN, full → IDLE
```

Mode gating: GameplayScreen checks mode before allowing PLAY_OPEN → CHARGING_ADDON or CHARGING_CLOSE transitions. State machine itself is mode-agnostic.

### Performance Notes
- `getLivePnL()` becomes O(n) for n entries — max 20, trivially fast
- Weighted avg price cached, invalidated only on add/close
- Swipe gesture: one `deltaY` comparison per pointermove event, no buffer
- InfoStrip: preallocated pool of 5 Text objects, show/hide only
- Entry array capped at MAX_POSITION_ENTRIES = 20
- ChargeBar reused for all three charge contexts (enter, addon, partial close)

---

## Phases & Implementation Order

### [DONE] Phase 1: Types & PositionManager (Logic, TDD)
**Files:** `src/game/types.ts`, `src/game/position-manager.ts`, `src/game/config.ts`

- [ ] Add types: `PlayMode`, `ChargeAction`, `PositionEntry`, `OpenPosition`
- [ ] Extend `BotAIAction` with `addon` and `partial_close` variants
- [ ] Add `MAX_POSITION_ENTRIES: 20` to GAME_CONFIG
- [ ] Create `PositionManager` with TDD:
  - `addEntry(dir, sizePercent, price, time)` — uses free bankroll, same direction only
  - `closeAll(price, time) → PlayResult`
  - `closePartial(percent, price, time) → PlayResult` — proportional across entries
  - `getFreeBankroll()` — bankroll minus committed
  - `getLivePnL(price)` — sum per-entry P&L
  - `getWeightedAvgPrice()` — cached, invalidated on add/close
  - `getOpenPosition() → OpenPosition | null`
  - Dust cleanup: remove entries with size < 1 after partial close

### [DONE] Phase 2: Expand PlayStateMachine (Logic, TDD)
**Files:** `src/core/play-state-machine.ts`, `src/game/types.ts`
**Depends on:** Phase 1 (types)

- [ ] Add `CHARGING_ADDON` and `CHARGING_CLOSE` to `PlayState`
- [ ] Update valid transitions table
- [ ] Cancel from CHARGING_ADDON → PLAY_OPEN (not IDLE)
- [ ] Cancel from CHARGING_CLOSE → PLAY_OPEN (not IDLE)
- [ ] Update existing tests, add new transition tests

### [DONE] Phase 3: Extend BotAI for Trader (Logic, TDD)
**Files:** `src/bot/bot-ai.ts`, `src/bot/bot-player.ts`, `src/game/config.ts`
**Depends on:** Phase 1 + 2

- [ ] Add personality fields: `addonRate`, `partialCloseRate`, `addonSizingWeights`
- [ ] Add `evaluateOpenPlayTrader()` in BotAI
  - Profitable + rng < addonRate → `{ type: 'addon', sizePercent }`
  - Profitable above threshold + rng < partialCloseRate → `{ type: 'partial_close', percent }`
- [ ] Update BotPlayer to use PositionManager when mode is TRADER
- [ ] All existing bot tests still pass

### [DONE] Phase 4: Extract PlayOrchestrator (Refactor)
**Files:** new `src/game/play-orchestrator.ts`, modify `src/screens/gameplay-screen.ts`
**Depends on:** Phase 2

- [ ] Move charge/enter/close logic from GameplayScreen to PlayOrchestrator
- [ ] Orchestrator takes: mode, PlayManager or PositionManager, PlayStateMachine
- [ ] GameplayScreen delegates input events to orchestrator
- [ ] Pure refactor — no behavior change, ONE SHOT identical

### [DONE] Phase 5: Wire Trader Logic in Orchestrator (Logic)
**Files:** `src/game/play-orchestrator.ts`
**Depends on:** Phase 1-4

- [ ] Charge release during PLAY_OPEN checks charge action context
- [ ] addon: call `positionManager.addEntry()`
- [ ] partial_close: call `positionManager.closePartial(chargedPercent)`
- [ ] Tap close: call `positionManager.closeAll()`
- [ ] Free bankroll check — disable add-on when < 1
- [ ] Emit events: `play:addon`, `play:partial_close`

### [DONE] Phase 6: UnifiedBottomPanel (Render)
**Files:** new `src/ui/unified-bottom-panel.ts`, modify `src/screens/gameplay-screen.ts`
**Depends on:** Phase 5

- [ ] Replace TouchZones + ActivePlayHud swap with single transforming component
- [ ] IDLE: two zones with "HOLD to charge" (same as current)
- [ ] PLAY_OPEN ONE SHOT: info strip + full-width close button
- [ ] PLAY_OPEN TRADER: info strip + CLOSE zone (left) + ADD ON zone (right)
- [ ] Gray out ADD ON when freeBankroll < 1
- [ ] Swipe-up gesture: track pointerStartY, cancel if deltaY < -30px
- [ ] ChargeBar reused for addon and partial close contexts

### [DONE] Phase 7: InfoStrip with Entry Breakdown (Render)
**Files:** new `src/ui/info-strip.ts`
**Depends on:** Phase 6
**Can parallel with:** Phase 8

- [ ] Collapsed: direction icon, total P&L, avg price, risk bar (% committed)
- [ ] Expanded (tap to toggle): up to 5 most recent entries with individual P&L
- [ ] Preallocated 5 Text object rows — show/hide
- [ ] Auto-collapse after 3 seconds

### [DONE] Phase 8: Pre-Match Mode Selection (Render)
**Files:** `src/screens/home-screen.ts`, `src/screens/gameplay-screen.ts`
**Depends on:** Phase 6
**Can parallel with:** Phase 7

- [ ] Mode toggle on home screen: ONE SHOT / TRADER
- [ ] Two BorderedButton instances, toggle visual on tap
- [ ] Pass selected PlayMode to GameplayScreen constructor
- [ ] Persist last-used mode in localStorage

---

## Build Sequence
```
Phase 1 (Types + PositionManager)     ← TDD, no deps
    ↓
Phase 2 (PlayStateMachine expansion)  ← TDD, depends on Phase 1 types
    ↓
Phase 3 (Bot AI Trader mode)          ← TDD, depends on Phase 1 + 2
    ↓
Phase 4 (Extract PlayOrchestrator)    ← refactor, depends on Phase 2
    ↓
Phase 5 (Wire Trader in Orchestrator) ← depends on Phase 1-4
    ↓
Phase 6 (UnifiedBottomPanel)          ← render, depends on Phase 5
    ↓
Phase 7 (InfoStrip)          ┐
                              ├── parallel, depend on Phase 6
Phase 8 (Pre-match selection) ┘
```

## Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| GameplayScreen bloats past 800 lines | High | High | PlayOrchestrator extraction (Phase 4) before any Trader logic |
| Partial close math bugs (rounding, dust) | Medium | Medium | TDD with edge cases: 100% close, 1-coin entries, multiple partials |
| Swipe gesture conflicts with scroll | Medium | Low | Only active during CHARGING_ADDON/CHARGING_CLOSE, 30px threshold |
| Bot add-on makes economy unbalanced | Medium | Medium | Validate with /simulate after Phase 3 |
| Entry breakdown overlaps chart | Low | Medium | Fixed 5-row max, auto-collapse timer |

## Open Questions
- Should partial close thresholds match entry thresholds (10/25/50/100%) or be different?
- Should there be a visual/audio cue when risk bar exceeds 80%?
- Should match result screen show mode-specific stats (e.g. "add-ons: 5, partial closes: 2")?

## Success Metrics
- Both modes playable end-to-end
- Bot uses Trader mode with personality-driven add-on behavior
- Charge bar seamlessly reused for enter, add-on, and partial close
- No frame drops on mobile (60fps maintained)
- All logic layer tests pass at 80%+ coverage
