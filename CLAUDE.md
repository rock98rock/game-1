# CLAUDE.md — SCALPR

## Project Overview

SCALPR is a competitive prediction game where a player reads a continuous line chart and makes directional plays (UP/DOWN) against 3 named bot opponents (Ace, Sage, Nova). Built as a mobile-first web game targeting 60fps.

**Core Mechanic:** Hold UP/DOWN to charge play size → release to enter → watch P&L tick live → tap to close. 3-minute matches, richest bankroll wins. Two play modes: ONE SHOT (single play) and TRADER (add-on + partial close).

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
- Play states: `IDLE` → `CHARGING` → `PLAY_OPEN` → `IDLE`
- TRADER mode adds: `CHARGING_ADDON`, `CHARGING_CLOSE` (from `PLAY_OPEN`)
- Match states: `PRE_MATCH` → `PLAYING` → `MATCH_END` → `RESULT`
- Use a simple finite state machine — no library needed for MVP

### Chart Engine
- Generates new price points every ~500ms using GARCH(1,1) + jump diffusion
- PIXI.Graphics line with bezier smoothing, redrawn each frame
- Rolling circular buffer of ~450 data points max
- Layered systems: PriceLevels (S/R), MarketStructure (trends), ChartPacer (rhythm), RubberBand (comeback volatility)
- Adaptive difficulty via DifficultyManager adjusts bot behavior based on match history

### Touch Input
- Bottom half split into two zones: LEFT = DOWN, RIGHT = UP
- Touch start → begin charging (state → CHARGING)
- Touch hold → charge bar fills (10% → 25% → 50% → ALL IN over ~2s)
- Touch end → enter play at current charge level (state → PLAY_OPEN)
- ONE SHOT: tap anywhere → close play (state → IDLE)
- TRADER: left zone = close (tap=all, hold=partial), right zone = add-on (hold to charge)

### Bot AI
- 3 named bots with distinct personalities: Ace (aggressive), Sage (conservative), Nova (balanced)
- Runs on same ticker, makes decisions with personality-driven delays
- Difficulty adjusted per match via DifficultyManager (win/loss streak tracking)
- TRADER mode: bots add-on and partial close based on personality config
- Live sorted bankroll leaderboard visible during match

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
| Players | 1 human + 3 bots (Ace, Sage, Nova) |
| Play modes | ONE SHOT (single play) / TRADER (add-on + partial close) |
| Charge time to ALL IN | ~2 seconds |
| Charge thresholds | 10% → 25% → 50% → 100% |
| Max open plays | 1 (ONE SHOT) / multi-entry (TRADER, max 20) |
| Chart tick interval | ~500ms |
| Chart buffer | 450 points (circular) |
| P&L leverage | 3x |
| Leaderboard | Live sorted, visible during match |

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
- Follow the MVP scope (`docs/plan/MVP-Scope.md`)
- Keep bundle size small — tree-shake PixiJS imports
- Use `import { Sprite } from 'pixi.js'` not `import * as PIXI from 'pixi.js'`
- Profile performance after adding any animation or particle effect

## What Claude Should NOT Do
- Add features not in the MVP MUST-HAVE list
- Use React, Vue, or any UI framework — this is pure PixiJS
- Add analytics, accounts, or multiplayer — those are v1.1
- Use `any` type — prefer `unknown` and narrow
- Import entire libraries when only one function is needed
