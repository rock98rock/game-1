---
description: "Testing rules: TDD for game logic, coverage targets, test patterns"
alwaysApply: true
---

# Testing Rules

## Coverage Target: 80% for Logic Layer

Only the logic layer is unit tested. Rendering is manually tested.

| Layer | Test? | Target | How |
|-------|-------|--------|-----|
| `src/game/*` | Yes | 80%+ | Vitest, seedable PRNG |
| `src/core/*` | Yes | 80%+ | Vitest, fake timers |
| `src/bot/*` | Yes | 80%+ | Vitest, seedable PRNG |
| `src/utils/*` | Yes | 90%+ | Vitest (pure functions) |
| `src/ui/*` | No | - | Manual `/playtest` |
| `src/screens/*` | No | - | Manual `/playtest` |
| `src/audio/*` | No | - | Manual `/playtest` |

## Test-Driven Development

For logic layer modules, TDD is MANDATORY:

1. Write test first (RED) — describe expected behavior
2. Run test — it should FAIL
3. Write minimal implementation (GREEN)
4. Run test — it should PASS
5. Refactor (IMPROVE) — clean up, tests stay green
6. Verify coverage (80%+)

## Game-Specific Test Patterns

### Seedable Randomness
```typescript
// All tests use a fixed seed for determinism
const rng = createRNG(42)
const result = generatePrice(rng)
expect(result).toBeCloseTo(expectedValue)
```

### Fake Timers for Time-Dependent Logic
```typescript
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

it('auto-closes play at match end', () => {
  vi.advanceTimersByTime(180_000)
  expect(match.state).toBe('MATCH_END')
})
```

### State Machine Testing
```typescript
it('cannot enter play from IDLE without charging', () => {
  expect(canEnterPlay('IDLE')).toBe(false)
  expect(canEnterPlay('CHARGING')).toBe(true)
})
```

### P&L Calculation Testing
```typescript
it('calculates positive P&L for correct UP prediction', () => {
  const pnl = calculatePnL(1, 1000, 100, 110)
  expect(pnl).toBeGreaterThan(0)
})
```

## Edge Cases to Always Test

1. **Boundary values** — 0 bankroll, max bankroll, 0 time, match end
2. **State transitions** — Invalid transitions rejected, all valid transitions work
3. **Math precision** — P&L rounding, percentage calculations
4. **Timer edge cases** — Exact 0, negative time, frame-rate independence
5. **Bot behavior** — Deterministic with same seed, valid play sizing

## Test Anti-Patterns

- Testing PixiJS rendering in unit tests (use `/playtest` instead)
- Using `Math.random()` in tests (use seedable PRNG)
- Testing implementation details (internal state) instead of behavior
- Tests depending on each other (shared mutable state)

## Agent Support

- Use **tdd-guide** agent for new game logic features
- Use `/tdd [module]` command for the full Red-Green-Refactor cycle
