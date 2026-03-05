---
description: "Development workflow: how commands connect from planning to shipping"
alwaysApply: true
---

# Scalpr Development Workflow

## The Pipeline

```
/plan [feature]  →  /tdd [module]  →  /implement  →  /verify  →  /playtest  →  /commit
     │                   │                │             │            │            │
     ▼                   ▼                ▼             ▼            ▼            ▼
  Creates tasks    Write test first   Executes next  Typecheck   Pre-flight    Git commit
  from MVP scope   for pure logic     pending task   + tests     + dev server  with message
  using planner    (red → green)      one at a time  + review    + checklist
  agent                               follows rules  + perf scan

                         Week 3 (balance):
                         /simulate
                              │
                              ▼
                         10K bot-vs-bot
                         matches. Economy
                         zero-sum check.
```

## When to Use Each Command

| Situation | Command | What Happens |
|-----------|---------|--------------|
| Starting a new feature | `/plan chart engine` | Reads MVP scope, creates ordered tasks |
| Building logic (game/core/bot) | `/tdd P&L calculator` | Write test → red → implement → green |
| Ready to code (any task) | `/implement` | Picks next unblocked task, implements it |
| Done coding, check quality | `/verify` | TypeCheck → Tests → Review → Perf → Bundle |
| Ready to see it run | `/playtest` | Pre-flight checks → launches dev server |
| Code review only | `/game-review` | PixiJS + game logic review on changed files |
| Performance audit only | `/perf` | Deep performance analysis |
| Validate game balance | `/simulate` | 10K bot-vs-bot matches, economy & strategy checks |
| Build for production | `/build` | TypeCheck → Build → Bundle size report |
| Ready to commit | `/commit` | Stage + commit with conventional message |

## Typical Session Flows

### Starting a new feature (Week 1-2):
```
/plan chart engine          ← creates 5-8 tasks from MVP scope
/tdd chart data generator   ← write tests for pure logic first
/implement                  ← build task #1 (logic passes tests)
/implement                  ← build task #2
...
/verify                     ← typecheck + tests + review + perf
/playtest                   ← see it in browser
/commit                     ← save progress
```

### Test-first for game logic:
```
/tdd P&L calculator         ← write failing test for P&L math
                            ← implement pure function (no PixiJS)
                            ← test passes
/tdd state machine          ← write failing test for transitions
                            ← implement state machine
                            ← test passes
/verify                     ← all tests green + full check
/commit
```

### Quick bug fix:
```
/tdd [bug description]      ← write failing test that reproduces the bug
/implement                   ← fix it (test goes green)
/verify                      ← confirm fix, no regressions
/commit
```

### Game balance validation (Week 3):
```
/simulate                    ← run 10K bot-vs-bot matches
                             ← check economy zero-sum
                             ← check no degenerate strategy dominates
                             ← tune bot parameters if needed
/verify                      ← confirm changes don't break anything
/commit
```

### Polish pass:
```
/game-review                 ← find issues in changed files
/perf                        ← find performance bottlenecks
[fix issues]
/verify                      ← confirm fixes
/playtest                    ← manual check in browser
/commit
```

## Rules for Workflow

1. **Always `/plan` before building a new feature.** No cowboy coding.
2. **Use `/tdd` for game logic modules.** Chart engine, P&L, bot AI, state machine, economy — test first.
3. **Skip tests for rendering code.** `src/ui/` and `src/screens/` are tested via `/playtest` only.
4. **`/implement` works one task at a time.** It will ask before continuing to the next.
5. **`/verify` is the quality gate.** Must PASS before `/playtest` or `/commit`.
6. **If `/verify` fails, fix and re-run.** Don't skip failures.
7. **`/commit` only after `/verify` passes.** Never commit broken code.
8. **Run `/simulate` in Week 3** after bot AI and match engine are built. Validates economy before playtesting.

## Testing Boundary

```
TESTABLE (Vitest)                    NOT TESTABLE (manual only)
─────────────────                    ──────────────────────────
src/game/*    ← MatchEngine          src/ui/*      ← PixiJS containers
src/core/*    ← State machine        src/screens/* ← Screen rendering
src/bot/*     ← Bot AI decisions     src/audio/*   ← Howler.js playback
src/utils/*   ← Math, formatters     assets/*      ← Sprites, sounds

Rule: If it imports from 'pixi.js', it's render layer → no unit test.
      If it's pure TypeScript, it's logic layer → must have tests.
```
