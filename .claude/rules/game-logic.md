---
description: "Game logic rules: state machines, P&L calculation, match flow, economy, testability"
alwaysApply: true
---

# Game Logic Rules

## Testability: Logic/Rendering Separation

**All game logic MUST be pure TypeScript with ZERO PixiJS imports.**

The architecture has two layers:
- **Logic layer** (`src/game/`, `src/core/`, `src/bot/`) — pure functions/classes, no rendering. Testable with Vitest in Node.js.
- **Render layer** (`src/ui/`, `src/screens/`) — reads from logic layer, draws PixiJS objects. Not unit tested.

```
MatchEngine (logic)  ←→  GameplayScreen (render)
    │                          │
    ├─ ChartGenerator          ├─ ChartRenderer (Graphics)
    ├─ PlayManager             ├─ PlayUI (Container)
    ├─ BotAI                   ├─ BotStatusUI (Text)
    ├─ Economy                 ├─ HUD (Text, sprites)
    └─ MatchTimer              └─ TimerDisplay (Text)
```

If a module in `src/game/` or `src/core/` imports from `pixi.js`, that's a bug — refactor the PixiJS dependency out to the render layer.

### Seedable Randomness

All random behavior (bot decisions, chart noise) MUST use a seedable PRNG, not `Math.random()`:
```typescript
// Use a simple seeded PRNG (e.g., mulberry32)
function createRNG(seed: number): () => number {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
```

This makes tests deterministic and enables reproducible bot-vs-bot simulations.

## State Machine

All state transitions must be explicit. Use guard conditions:
```typescript
type PlayState = 'IDLE' | 'CHARGING' | 'PLAY_OPEN'
type MatchState = 'PRE_MATCH' | 'PLAYING' | 'MATCH_END' | 'RESULT'

// Guard transitions
function canEnterPlay(state: PlayState): boolean {
  return state === 'CHARGING'
}

function canClosePlay(state: PlayState): boolean {
  return state === 'PLAY_OPEN'
}
```

Never set state without going through transition logic.

## P&L Calculation

```typescript
// direction: 1 (UP) or -1 (DOWN)
// pnl = direction * playSize * (currentPrice - entryPrice) / entryPrice
const pnl = direction * playSize * ((currentPrice - entryPrice) / entryPrice)
```

- Use consistent rounding: `Math.round()` for display, raw float for internal
- Bankroll updates only on close, never while play is open
- P&L display updates every frame (visual only)

## Economy Constants

Define in one place, never hardcode:
```typescript
export const GAME_CONFIG = {
  STARTING_BANKROLL: 10_000,
  MATCH_DURATION_S: 180,
  CHARGE_DURATION_MS: 2000,
  CHARGE_THRESHOLDS: [0.10, 0.25, 0.50, 1.00],
  MAX_OPEN_PLAYS: 1,
  CHART_TICK_MS: 500,
} as const
```

## Timer

- Use delta time for countdown, never frame counting
- Timer must be frame-rate independent
- Final 30 seconds: trigger urgency mode
- At 0: auto-close all open plays, then reveal

## Match End

1. Timer hits 0
2. Auto-close any open plays at current price
3. Calculate final bankrolls
4. Reveal sequence (both bankrolls)
5. Determine winner (higher bankroll)
6. Show stats + Player Style Badge
7. Offer Play Again / Home
