---
description: Test-driven development — write test first, then implement
---

# TDD

Write tests first, then implement for: $ARGUMENTS

## Core Principle

**Separate logic from rendering. Test the logic. Skip visual testing.**

Game logic (P&L math, state machines, bot decisions, economy) runs as pure TypeScript — no PixiJS dependency. This is what we test.

## Your Task

### 1. Understand What to Test
- Read the feature requirement or task description
- Identify the key behaviors and edge cases
- Classify the test type:

| Type | What | Where | Example |
|------|------|-------|---------|
| **Unit** | Pure logic functions | `src/game/`, `src/core/`, `src/bot/`, `src/utils/` | P&L calc, state transitions |
| **Simulation** | Multi-match statistical validation | `src/game/__tests__/` | 10K bot-vs-bot matches |
| **Skip** | Rendering, touch, audio, animations | `src/ui/`, `src/screens/`, `src/audio/` | Visual-only code |

### 2. Write the Test First

Create test file at `src/[module]/__tests__/[name].test.ts`:

```typescript
import { describe, it, expect } from 'vitest'

describe('ModuleName', () => {
  it('should [expected behavior]', () => {
    // Arrange — set up inputs
    // Act — call the function
    // Assert — check the output
  })
})
```

**For timer/game-loop dependent code**, use fake timers:
```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('MatchTimer', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('should count down from 180 seconds', () => {
    const timer = new MatchTimer(180)
    vi.advanceTimersByTime(1000)
    expect(timer.remaining).toBe(179)
  })
})
```

**For random/probabilistic systems** (bot AI), use a seedable PRNG:
```typescript
describe('BotAI', () => {
  it('should enter 5-10 plays per match with seeded RNG', () => {
    const bot = new BotAI({ seed: 42 })
    const match = simulateMatch(bot, { duration: 180 })
    expect(match.botPlays).toBeGreaterThanOrEqual(5)
    expect(match.botPlays).toBeLessThanOrEqual(10)
  })

  it('should achieve ~55-60% accuracy over 1000 matches', () => {
    const results = Array.from({ length: 1000 }, (_, i) => {
      const bot = new BotAI({ seed: i })
      return simulateMatch(bot, { duration: 180 })
    })
    const avgAccuracy = results.reduce((s, r) => s + r.accuracy, 0) / results.length
    expect(avgAccuracy).toBeGreaterThan(0.50)
    expect(avgAccuracy).toBeLessThan(0.65)
  })
})
```

### 3. Run the Test — Verify it FAILS
```bash
npx vitest run [test-file-path]
```
It MUST fail (red). If it passes, the test isn't testing anything new.

### 4. Implement the Minimum Code to Pass
- Write only enough code to make the test pass
- **Keep logic in pure functions/classes with ZERO PixiJS imports**
- Follow the rules in `.claude/rules/`
- No extra features, no premature optimization

### 5. Run the Test — Verify it PASSES
```bash
npx vitest run [test-file-path]
```
Green. Move on.

### 6. Refactor if Needed
Clean up while keeping tests green. Run the full suite after:
```bash
npx vitest run
```

## Architecture Pattern: Headless MatchEngine

Build a `MatchEngine` that runs a full match without PixiJS. This powers both tests AND the real game:

```typescript
// src/game/match-engine.ts — ZERO PixiJS imports
export class MatchEngine {
  constructor(config: { seed: number }) { ... }

  playerAction(action: 'charge_up' | 'charge_down' | 'release' | 'close'): void
  tick(deltaMs: number): void

  get playerBankroll(): number
  get botBankroll(): number
  get matchState(): MatchState
  get timeRemaining(): number
}

// In tests:
const match = new MatchEngine({ seed: 42 })
match.tick(500)                        // advance 500ms
match.playerAction('charge_up')
match.tick(1000)                       // charge for 1s
match.playerAction('release')          // enter play
match.tick(5000)                       // hold for 5s
match.playerAction('close')            // close play
expect(match.playerBankroll).not.toBe(10_000)

// In the real game (src/screens/gameplay.ts):
// The renderer reads from MatchEngine and draws PixiJS objects.
// MatchEngine has no idea PixiJS exists.
```

## What to TDD

| Module | Test What | Priority |
|--------|-----------|----------|
| P&L calculator | Math correct for UP/DOWN, zero bankroll, rounding | Week 1 |
| Chart data generator | Produces valid prices, rolling buffer wraps | Week 1 |
| State machine | Valid transitions pass, invalid transitions rejected | Week 1 |
| Economy | Bankroll updates on close, charge thresholds correct | Week 1 |
| Match engine | Full lifecycle: start → play → close → end → winner | Week 2 |
| Bot AI | Decisions within spec ranges, timing has randomness | Week 2 |
| Match timer | Countdown, auto-close at 0, urgency trigger at 30s | Week 2 |
| Tie-breaking | Both at 10K → tiebreaker logic | Week 2 |
| Player Style Badge | Shark/Degen/Grinder/Turtle classification | Week 2 |

## What NOT to TDD
- PixiJS rendering (pixels, not DOM — no stable baseline)
- Touch input (needs real device)
- Audio playback (Howler.js integration)
- GSAP animations (visual-only)
- Canvas/WebGL output (skip for MVP entirely)

## Simulation Testing (Week 3)

For game balance validation, add a `/simulate` command or write directly:

```typescript
describe('Game Balance', () => {
  it('economy is zero-sum over 10K matches', () => {
    let totalPlayerDelta = 0
    let totalBotDelta = 0
    for (let i = 0; i < 10_000; i++) {
      const match = new MatchEngine({ seed: i })
      runFullMatch(match)
      totalPlayerDelta += match.playerBankroll - 10_000
      totalBotDelta += match.botBankroll - 10_000
    }
    // Total coins gained ≈ total coins lost (within rounding)
    expect(Math.abs(totalPlayerDelta + totalBotDelta)).toBeLessThan(100)
  })

  it('no degenerate strategy dominates', () => {
    // "Always all-in immediately" should not consistently win
    const results = runStrategyTest('always_all_in', 1000)
    expect(results.winRate).toBeLessThan(0.65)
  })
})
```

## After TDD

1. **Update the plan file** if this TDD work corresponds to a plan task:
   - Read the active plan in `docs/plan/`
   - If the module/feature you just TDD'd maps to a task in the plan, add `[DONE]` to that task heading
   - Example: TDD for `sound-manager.ts` → mark `### [DONE] Task 3: Sound Manager`
   - If TDD was for a sub-component that doesn't complete the full task, don't mark it done yet

2. Say: "Tests green. Run `/verify` for full quality check, or `/implement` to continue with next task."
