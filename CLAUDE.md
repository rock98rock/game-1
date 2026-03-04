# CLAUDE.md — VOLTIK

## Project Overview

VOLTIK is a competitive 1v1 prediction game where players read a continuous line chart and make directional plays (UP/DOWN) against a bot opponent. Built as a mobile-first web game targeting 60fps.

**Core Mechanic:** Hold UP/DOWN to charge play size → release to enter → watch P&L tick live → tap to close. 3-minute matches, richest bankroll wins.

## Tech Stack

| Layer | Tool |
|-------|------|
| Renderer | PixiJS v8 (WebGL2, tree-shakeable) |
| Tweens/Animations | GSAP |
| Audio | Howler.js |
| Language | TypeScript (strict mode) |
| Bundler | Vite |
| Target | Mobile-first PWA, Capacitor for APK |

## Architecture

```
src/
├── core/           — Game engine: ticker, state machine, event bus
├── game/           — Chart engine, play mechanics, match logic, economy
├── ui/             — HUD, charge bar, P&L display, touch zones
├── audio/          — Sound manager (Howler.js wrapper)
├── bot/            — Bot AI: decision engine, timing, sizing
├── screens/        — Home, PreMatch, Gameplay, MatchResult, Tutorial
├── utils/          — Math helpers, formatters, constants
assets/
├── sprites/        — Textures, spritesheets
├── audio/          — SFX and music files
├── fonts/          — Web fonts
```

## Key Patterns

### Game Loop
- Use PixiJS `Ticker` for the main game loop — never `requestAnimationFrame` directly
- All game state updates happen in ticker callbacks
- Rendering is automatic via PixiJS display list

### State Machine
- Game states: `IDLE` → `CHARGING` → `PLAY_OPEN` → `IDLE`
- Match states: `PRE_MATCH` → `PLAYING` → `MATCH_END` → `RESULT`
- Use a simple finite state machine — no library needed for MVP

### Chart Engine
- Generates new price points every ~500ms
- Smooth interpolation between points using GSAP or manual lerp
- Line rendered via `PIXI.Graphics` — redraw path each frame
- Keep a rolling window of ~200 data points max

### Touch Input
- Bottom half split into two zones: LEFT = DOWN, RIGHT = UP
- Touch start → begin charging (state → CHARGING)
- Touch hold → charge bar fills (10% → 25% → 50% → ALL IN over ~2s)
- Touch end → enter play at current charge level (state → PLAY_OPEN)
- While PLAY_OPEN: tap anywhere → close play (state → IDLE)

### Bot AI
- Runs on same ticker, makes decisions with 1-3s delay
- ~55-60% accuracy, 5-10 plays per match
- Variable sizing (mostly 10-30%, occasional 50%+)
- Variable hold duration (5-30s)

## Development Workflow

```
/plan [feature]  →  /implement  →  /verify  →  /playtest  →  /commit
```

| Command | What It Does |
|---------|-------------|
| `/plan [feature]` | Reads MVP scope, creates ordered tasks with dependencies |
| `/implement` | Picks next unblocked task, implements it, marks complete |
| `/tdd [module]` | Write test first → red → implement → green |
| `/verify` | TypeCheck → Tests → Code Review → Perf Scan → Bundle Size |
| `/game-review` | PixiJS + game logic review on changed files |
| `/perf` | Deep performance analysis (60fps mobile target) |
| `/playtest` | Pre-flight checks → launches dev server in tmux |
| `/build` | Production build + bundle size check vs 500KB target |
| `/simulate` | Run 10K bot-vs-bot matches to validate game balance |
| `/commit` | Stage + conventional commit message |
| `/build-fix` | Incrementally fix build/type errors with minimal changes |
| `/test-coverage` | Analyze coverage gaps and generate missing tests |
| `/refactor-clean` | Safely remove dead code with test verification |
| `/learn` | Extract reusable patterns from current session |

### Specialist Agents

| Agent | Model | Use When |
|-------|-------|----------|
| `planner` | opus | Planning features, breaking down requirements |
| `game-architect` | opus | System design, component structure, perf risks |
| `code-reviewer` | sonnet | Game code review (HIGH confidence filtering) |
| `perf-analyzer` | sonnet | Performance bottleneck analysis |
| `tdd-guide` | sonnet | Enforcing test-first for game logic modules |
| `build-error-resolver` | haiku | Fast build/type error resolution |
| `security-reviewer` | sonnet | Dependency audit, secret scanning |
| `refactor-cleaner` | sonnet | Dead code removal, cleanup |

### Context Modes

Switch focus with: `claude --system-prompt "$(cat .claude/contexts/<mode>.md)"`

| Mode | Focus |
|------|-------|
| `dev` | Active implementation — code first, explain after |
| `research` | Explore PixiJS docs, game patterns before building |
| `review` | Code review with game-specific checklist |

### Typical Session
```
/plan chart engine       ← creates tasks from MVP scope
/implement               ← builds task #1
/implement               ← builds task #2
/verify                  ← quality gate
/playtest                ← see it in browser
/commit                  ← save progress
```

## npm Scripts

```bash
npm run dev          # Vite dev server (use tmux!)
npm run build        # Production build
npm run preview      # Preview production build
npm run typecheck    # TypeScript type checking
npm run test         # Vitest unit tests
npm run test:watch   # Watch mode
```

## Game Economy Constants

| Param | Value |
|-------|-------|
| Starting bankroll | 10,000 coins |
| Match duration | 180 seconds |
| Charge time to ALL IN | ~2 seconds |
| Charge thresholds | 10% → 25% → 50% → 100% |
| Max open plays | 1 |
| Chart tick interval | ~500ms |

## Testing Strategy

**Logic is testable. Rendering is not. Separate them.**

| Layer | Testable? | How |
|-------|-----------|-----|
| `src/game/`, `src/core/`, `src/bot/`, `src/utils/` | Yes | Vitest unit tests, seedable PRNG |
| `src/ui/`, `src/screens/`, `src/audio/` | No | Manual playtesting only |
| Game balance | Yes | Bot-vs-bot Monte Carlo simulation (`/simulate`) |

Key rules:
- Game logic modules must have **ZERO PixiJS imports** — pure TypeScript only
- All randomness uses a **seedable PRNG** (not `Math.random()`) for deterministic tests
- `MatchEngine` runs headless — powers both real game and 10K-match simulations
- Use `vi.useFakeTimers()` for timer-dependent tests

## Development Rules

1. **60fps or bust** — Profile before adding visual effects. Use `PIXI.Ticker` shared instance.
2. **Mobile-first** — All interactions are touch-based. No hover states. Minimum tap target 44px.
3. **No premature abstraction** — This is an MVP. Inline > abstraction until patterns repeat 3+ times.
4. **Object pooling** — Reuse sprites/graphics objects. Never create/destroy in hot paths.
5. **State machine discipline** — Every game state transition must be explicit. No implicit state.
6. **Bot feels human** — Add random delays, vary timing. Never instant reactions.
7. **Sounds are optional** — Game must work silently. Audio is enhancement, not dependency.

## What Claude Should Do
- Follow the MVP scope (`./MVP-Scope.md` in project root, or vault at `04-Projects/Voltik/MVP-Scope.md`)
- Prioritize Week 1 deliverables first (chart engine + two-thumb core)
- Keep bundle size small — tree-shake PixiJS imports
- Use `import { Sprite } from 'pixi.js'` not `import * as PIXI from 'pixi.js'`
- Profile performance after adding any animation or particle effect

## What Claude Should NOT Do
- Add features not in the MVP MUST-HAVE list
- Use React, Vue, or any UI framework — this is pure PixiJS
- Add analytics, accounts, or multiplayer — those are v1.1
- Use `any` type — prefer `unknown` and narrow
- Import entire libraries when only one function is needed
