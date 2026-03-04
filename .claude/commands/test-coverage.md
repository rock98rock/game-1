# Test Coverage

Analyze test coverage on game logic layer and generate missing tests to reach 80%+.

## Step 1: Run Coverage

```bash
npx vitest run --coverage
```

## Step 2: Analyze Results

1. Parse coverage output
2. List files **below 80% coverage**, sorted worst-first
3. For each under-covered file, identify:
   - Untested functions or methods
   - Missing branch coverage (if/else, switch, error paths)
   - Dead code inflating the denominator

**Only check logic layer:**
- `src/game/*` — Chart engine, play mechanics, match logic, economy
- `src/core/*` — Ticker, state machine, event bus
- `src/bot/*` — Bot AI decisions, timing, sizing
- `src/utils/*` — Math helpers, formatters, constants

**Skip render layer** — `src/ui/`, `src/screens/`, `src/audio/` are not unit tested.

## Step 3: Generate Missing Tests

Priority order:
1. **Core math** — P&L calculation, bankroll updates, charge thresholds
2. **State machine** — All valid transitions, invalid transition rejection
3. **Bot AI** — Decision logic with fixed seed, timing ranges
4. **Edge cases** — Zero bankroll, match end, ALL IN, rapid transitions

### Test Generation Rules

- Place tests adjacent to source: `foo.ts` → `foo.test.ts`
- Match existing test patterns in the project
- Use seedable PRNG for any randomness
- Use `vi.useFakeTimers()` for time-dependent logic
- Each test independent — no shared mutable state

## Step 4: Verify

```bash
npx vitest run --coverage
```

Confirm improvement. If still below 80%, repeat Step 3.

## Step 5: Report

```
Coverage Report
──────────────────────────────
File                        Before  After
src/game/play-manager.ts    45%     88%
src/core/state-machine.ts   32%     85%
src/bot/decision-engine.ts  60%     82%
──────────────────────────────
Overall (logic layer):      52%     84%  ✅
```
