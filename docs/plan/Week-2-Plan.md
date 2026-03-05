---
type: idea
status: active
industry: gaming
confidence: medium
stage: pre-production
date: 2026-03-04
tags: [project, gaming, scalpr, week-2, plan, bot-ai, match-loop, result-screen]
---

# Week 2 Plan: Close Mechanic + Bot + Match Loop

> **Project:** [[Code/scalpr/docs/plan/MVP-Scope]] | **Week:** 2 of 4
> **Goal:** Full 3-minute match playable against a bot

---

## Context

Week 1 delivered: chart engine, two-thumb zones, hold-to-charge, release-to-enter, live P&L, TAP TO CLOSE, match timer with 30s urgency, match end auto-close, home screen. 44 tests passing.

Week 2's goal: **Full 3-minute match playable against a bot.** This means building the bot AI, wiring opponent visibility, creating the match result screen with dramatic reveal, and closing the navigation loop.

**Decisions:**
- Skip PreMatch screen (Home -> Gameplay directly)
- Full drama reveal on MatchResult (bars race side by side, suspense, winner burst)
- Single bot difficulty (~55-60% accuracy per MVP spec)
- Build order: dependency-optimized (logic first, then render, then integration)

---

## Build Sequence (8 Tasks)

### Phase 1: Logic Layer Foundation (TDD)

#### Task 1: Types, config, and foundation fixes
**Files:** `src/game/types.ts`, `src/game/config.ts`, `src/game/play-manager.ts`, `src/core/event-bus.ts`

- Add types: `BotAction`, `MatchResult`, `StyleBadge`, `MatchStats` to `types.ts`
- Add `BOT_CONFIG` to `config.ts`: decision interval (500ms), min/max plays, sizing weights, profit/loss exit thresholds, cooldown range
- Add zero bankroll guard to `PlayManager.enterPlay()` — return null if bankroll <= 0 (+ test)
- Add bot events to `EventBus`: `bot:enter`, `bot:close`, `match:end`

#### Task 2: Player Style Badge calculator (TDD)
**Files:** `src/game/style-badge.ts` (create), `src/game/__tests__/style-badge.test.ts` (create)

Pure function: `calculateStyleBadge(history, startingBankroll) -> StyleBadge`
- Accuracy = wins / total plays (wins = plays where pnl > 0)
- Avg play size = mean of (play.size / STARTING_BANKROLL) across all plays
- Matrix: accuracy >= 50% + avg size >= 25% = Shark, high acc + low size = Grinder, low acc + high size = Degen, else Turtle
- Edge case: 0 plays -> Turtle
- Also: `calculateMatchStats(history, startingBankroll) -> MatchStats` (plays, wins, winRate, avgSize, bestWin, worstLoss, avgHoldMs, badge)

#### Task 3: Bot AI decision engine (TDD)
**Files:** `src/bot/bot-ai.ts` (create), `src/bot/__tests__/bot-ai.test.ts` (create)

Pure TypeScript, seedable PRNG, zero PixiJS imports.
- `update(dtMs, priceBuffer, matchTimeMs) -> BotAction | null`
- Internal decision gate: accumulate time, only evaluate every 500ms (like ChartGenerator)
- States: IDLE or PLAY_OPEN (internal, not PlayStateMachine)
- IDLE behavior:
  - After cooldown elapsed (1-3s after last close, randomized), start watching
  - Trend signal: simple slope over last 5 prices
  - If signal strength > threshold, decide to enter
  - Size: weighted random (mostly 10-25%, occasional 50%+)
  - Return `{ type: 'enter', direction, sizePercent }`
- PLAY_OPEN behavior:
  - Track entry price and target thresholds (set at entry time)
  - Take profit: |pnl/playSize| >= 0.15-0.25 (randomized per play)
  - Cut loss: |pnl/playSize| >= 0.15-0.20 (randomized per play)
  - Return `{ type: 'close' }` when threshold hit
- Constraints: 5-10 plays per 180s match, ~55-60% accuracy
- Tests: seeded RNG + fixed price sequences for determinism

#### Task 4: Bot player wrapper (TDD)
**Files:** `src/bot/bot-player.ts` (create), `src/bot/__tests__/bot-player.test.ts` (create)

- Owns a `PlayManager` instance internally (reuse, don't duplicate)
- Delegates: `enterPlay()`, `closePlay()`, `getLivePnL()`, `getBankroll()`, `getHistory()`
- Adds: `forceClose(price, time)` for match-end auto-close
- Adds: `hasOpenPlay()` boolean check
- Adds: `getStats() -> MatchStats` computed from `getHistory()` + `calculateMatchStats()`
- `reset()` resets internal PlayManager

---

### Phase 2: Render Layer Fixes

#### Task 5: Chart renderer + HUD updates + entry marker fix
**Files:** `src/ui/chart-renderer.ts`, `src/ui/hud.ts`, `src/screens/gameplay-screen.ts`

ChartRenderer:
- Cache `_lastMinPrice` / `_lastMaxPrice` as instance fields (set during `drawLine()`)
- Expose `priceToScreenY(price): number` using cached min/max
- Expose `getCurrentX(): number` returning the X position of the latest price point

HUD bot status:
- Add `_botStatusTimer` and `_holdingActive` state
- `setBotStatus(msg, durationMs)` — timed message (enter/close notifications)
- `setBotHolding(sizePercent)` — persistent "Bot: playing X%..." display
- `setBotIdle()` — resets to "Bot: watching..."
- `tickStatus(dtMs)` — countdown timer, auto-revert to idle/holding when expired

GameplayScreen entry marker fix:
- In `releaseCharge()`, after entering play, call `entryMarker.show(chartRenderer.getCurrentX(), chartRenderer.priceToScreenY(price), price)`

---

### Phase 3: Integration

#### Task 6: Wire bot into GameplayScreen
**Files:** `src/screens/gameplay-screen.ts`

- Instantiate `BotAI(seed + 1)` and `BotPlayer()` in constructor
- Lift `currentPrice = chartGen.getCurrentPrice()` to top of `update()` — single call, shared downstream
- Add `applyBotAction(action, currentPrice)` private method:
  - `'enter'`: call `botPlayer.enterPlay(...)`, emit `bot:enter`, call `hud.setBotHolding(sizePercent)`
  - `'close'`: call `botPlayer.closePlay(...)`, emit `bot:close`, call `hud.setBotStatus('Bot closed', 2000)`
- Update bot "holding" status: each frame, if `botPlayer.hasOpenPlay()` and no timed message active, ensure HUD shows holding state
- Call `hud.tickStatus(dtMs)` each frame
- Add `setOnMatchEnd(callback)` method
- Refactor `handleMatchEnd(currentPrice)`:
  - Auto-close player play if PLAY_OPEN
  - `botPlayer.forceClose(currentPrice, matchTime)`
  - Build `MatchResult` object from player + bot data
  - **Defer** screen transition: `setTimeout(() => onMatchEnd(result), 0)` to avoid destroying screen mid-update

---

### Phase 4: New Screen + Navigation

#### Task 7: MatchResult screen (full drama reveal)
**Files:** `src/screens/match-result-screen.ts` (create)

Constructor receives: `MatchResult`, `onPlayAgain` callback, `onHome` callback

GSAP timeline reveal sequence:
1. "TIME'S UP" text fades in (0.4s)
2. Both bankroll bars start at width 0, fill simultaneously like a race (1.5s, power2.out easing)
   - Bar max scale = max(playerBankroll, botBankroll) so bars are proportional
   - Use Graphics mask on colored rectangles for smooth fill
3. Suspenseful pause (0.6s)
4. Winner text appears with scale bounce (0.5s, back.out easing) — "YOU WIN!" or "YOU LOSE" or "TIE"
5. Stats table fades in (0.4s): plays, win%, avg size, best win, worst loss, avg hold
6. Player Style Badge display
7. "PLAY AGAIN" button + "Home" text link fade in
8. Both player and bot stats shown for comparison

`destroy()` kills GSAP timeline + removes all listeners

#### Task 8: Navigation loop
**Files:** `src/main.ts`

- Add `showResult(result: MatchResult)` closure
- Wire: Home -> Gameplay (exists), Gameplay -> Result (via `setOnMatchEnd`), Result -> Gameplay (Play Again), Result -> Home (Home button)
- Each `show*()` function creates a fresh screen with fresh state
- Play Again creates new GameplayScreen with `Date.now()` seed (new chart, new bot)

---

## Key Architecture Decisions

| Decision | Choice | Why |
|----------|--------|-----|
| BotAI + BotPlayer separate | Yes | Mirrors player-side split (input vs economy). Each testable independently |
| BotPlayer wraps PlayManager | Yes | Reuse existing bankroll/play math. No duplicated economy logic |
| Bot events flow through GameplayScreen | Yes | GameplayScreen polls `botAI.update()`, applies via BotPlayer, emits events. Keeps bot logic pure |
| Bot decision gated to 500ms | Yes | Aligns with chart tick interval. 97% CPU reduction vs every frame |
| Screen transition deferred with setTimeout | Yes | Avoids destroying GameplayScreen mid-update from within its own ticker callback |
| Bar reveal uses GSAP timeline | Yes | One-shot animation, not game loop. GSAP excels at sequenced tweens with easing |
| Bot bankroll hidden from HUD | Enforced | No `setBotBankroll()` on HUD. Bot bankroll only appears in MatchResultScreen |
| Style badge uses STARTING_BANKROLL | Yes | Normalizes avg play size consistently across fluctuating bankroll |

---

## Files Changed Summary

| File | Action |
|------|--------|
| `src/game/types.ts` | Modify — add BotAction, MatchResult, StyleBadge, MatchStats |
| `src/game/config.ts` | Modify — add BOT_CONFIG |
| `src/game/play-manager.ts` | Modify — zero bankroll guard |
| `src/core/event-bus.ts` | Modify — add bot + match events |
| `src/game/style-badge.ts` | Create — badge + stats calculator |
| `src/bot/bot-ai.ts` | Create — decision engine |
| `src/bot/bot-player.ts` | Create — bot economy wrapper |
| `src/ui/chart-renderer.ts` | Modify — expose price-to-screen methods |
| `src/ui/hud.ts` | Modify — bot status with timed display |
| `src/screens/gameplay-screen.ts` | Modify — wire bot, fix entry marker, match end flow |
| `src/screens/match-result-screen.ts` | Create — dramatic reveal screen |
| `src/main.ts` | Modify — three-screen navigation loop |
| `src/game/__tests__/style-badge.test.ts` | Create |
| `src/game/__tests__/play-manager.test.ts` | Modify — add zero bankroll test |
| `src/bot/__tests__/bot-ai.test.ts` | Create |
| `src/bot/__tests__/bot-player.test.ts` | Create |

---

## Verification

1. `npm run typecheck` — zero errors
2. `npm run test` — all existing 44 tests + new tests green
3. `npm run build` — bundle under 500KB
4. Manual playtest:
   - Start match from Home, chart runs, bot acts with visible status messages
   - Bot enters/exits plays with 1-3s delays, variable sizing
   - Entry marker appears on chart when player enters play
   - Cannot enter play with zero bankroll
   - Match ends at 0:00, dramatic reveal plays, stats + badge shown
   - Play Again starts fresh match, Home returns to home screen
   - Bot status shows: "Bot entered X% play" -> "Bot: playing X%..." -> "Bot closed" -> "Bot: watching..."

---

## Related Notes
- [[Code/scalpr/docs/plan/MVP-Scope]]
- [[Week-1-Plan]]
