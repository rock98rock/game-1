---
description: Run bot-vs-bot match simulations to validate game balance
---

# Simulate

Run Monte Carlo match simulations to validate game balance.

## Your Task

### 1. Check Prerequisites
Verify `MatchEngine` exists in `src/game/match-engine.ts` and is headless (no PixiJS imports).
If it doesn't exist yet, say:
> "MatchEngine not built yet. Run `/plan match engine` to create it first."

### 2. Run or Create Simulation Test

Check for existing simulation tests:
```bash
find src -name "*.test.ts" | xargs grep -l "simulate\|10.000\|monte.carlo\|balance" 2>/dev/null
```

If none exist, create `src/game/__tests__/balance.test.ts` with:
- **10K match simulation** — verify economy is zero-sum
- **Strategy dominance check** — verify no degenerate strategy (always all-in, never play, instant close) wins >65%
- **Bot behavior validation** — verify bot plays 5-10 per match, ~55-60% accuracy over large sample
- **Edge case coverage** — zero bankroll mid-match, ties, match-end auto-close

### 3. Run the Simulation
```bash
npx vitest run src/game/__tests__/balance.test.ts
```

### 4. Report Results

```
## Simulation Report (N matches)

| Metric | Expected | Actual | Status |
|--------|----------|--------|--------|
| Economy zero-sum | Δ < 100 | [value] | PASS/FAIL |
| Bot plays/match | 5-10 | [avg ± std] | PASS/FAIL |
| Bot accuracy | 55-60% | [value] | PASS/FAIL |
| "Always all-in" win rate | <65% | [value] | PASS/FAIL |
| "Never play" win rate | <55% | [value] | PASS/FAIL |
| Zero bankroll handling | No crash | [status] | PASS/FAIL |

### Tuning Recommendations
[If any metric is off, suggest specific parameter changes]
```
