# Phase 3.5: Excitement & Tension Overhaul — Implementation Plan

> **Goal:** Transform SCALPR from mechanically correct but emotionally flat into a game where players say "oh shit" at least once per match and feel "one more" impulse.
>
> **Timeline:** ~4 days
> **Scope:** 4-player mode + Tier 1 (volatility + audio) + Tier 2 (bot drama, P&L amplification, bankroll race)
> **Design changes:**
> - 4-player mode (1 player + 3 named bots with different personalities)
> - Live sorted bankroll leaderboard instead of hidden-until-reveal
> **Match duration:** Stays at 60s

---

 ## Scope Summary

| ID | Feature | Tier | Impact |
|----|---------|------|--------|
| T0 | 4-player mode (1 player + 3 bots) | 0 | More opponents = more drama, more competition |
| T1-1 | Volatility burst events in chart generator | 1 | "Oh shit" moments from sudden price spikes/crashes |
| T1-2 | Audio overhaul — enhanced dev tones | 1 | Emotional backbone — heartbeat, countdown, bot stings |
| T2-1 | Bot drama notifications | 2 | Opponents feel like threats, not background text |
| T2-2 | P&L visual amplification | 2 | Numbers feel visceral, not just data |
| T2-5 | Live sorted bankroll leaderboard | 2 | Head-to-head ranking creates racing tension |

**Skipped:**
- T1-3 (Restore 180s) — keeping 60s matches
- T2-3 (Close slippage) — skip for now, revisit after playtesting
- T3-* (All-in terror, streak heat, forced close) — deferred to future polish pass

---

## Architecture Notes (from review)

1. **ChartGenerator stays pure** — No EventBus import in logic layer. Expose burst state via getter, GameplayScreen polls and emits `chart:burst`.
2. **Extract GameAudioController** — Prevents GameplayScreen from becoming a god object. New class in `src/audio/game-audio-controller.ts`.
3. **BotPlayer returns PlayResult** — Enriched `BotAction` with P&L data on close. GameplayScreen emits events from orchestrator.
4. **Heartbeat uses ticker, not EventBus** — `setIntensity(normalizedPnl)` called from `update()` loop.
5. **AudioContext scheduling** — Not `setInterval`. Schedule beats using `ctx.currentTime`.
6. **Race bars use scaleX** — Draw bars at full width once, animate `scaleX` instead of redrawing Graphics.
7. **P&L shake uses per-frame offset** — Preallocated `_shakeOffset`, not GSAP tween.
8. **Chart visual burst feedback** — ChartRenderer changes stroke color during burst.

---

## Bot Personalities

### Three Named Bots

| Name | Color | Style | Play Size | Hold Time | Accuracy | Plays/Match |
|------|-------|-------|-----------|-----------|----------|-------------|
| **Ace** | 🔴 `#ff4466` | Aggressive | 25-50% (occasional all-in) | 3-15s (fast) | ~50% | 8-12 |
| **Sage** | 🔵 `#4488ff` | Conservative | 10-15% | 10-30s (patient) | ~65% | 4-7 |
| **Nova** | 🟣 `#aa44ff` | Balanced | 15-30% | 5-20s | ~55% | 5-10 |

Player color: 🟢 `#00ff88`

### Bot Personality Configs

```typescript
export interface BotPersonality {
  readonly name: string
  readonly color: number  // hex color for race bar
  readonly sizingWeights: readonly number[]
  readonly takeProfitMin: number
  readonly takeProfitMax: number
  readonly cutLossMin: number
  readonly cutLossMax: number
  readonly holdMinMs: number
  readonly holdMaxMs: number
  readonly cooldownMinMs: number
  readonly cooldownMaxMs: number
  readonly minPlays: number
  readonly maxPlays: number
  readonly trendFollowRate: number  // 0-1, how often to follow trend
}

export const BOT_PERSONALITIES: Record<string, BotPersonality> = {
  ace: {
    name: 'Ace',
    color: 0xff4466,
    sizingWeights: [0.25, 0.30, 0.35, 0.50, 1.00],
    takeProfitMin: 0.10, takeProfitMax: 0.30,
    cutLossMin: 0.20, cutLossMax: 0.30,    // wider stop = more risk tolerance
    holdMinMs: 3000, holdMaxMs: 15000,
    cooldownMinMs: 500, cooldownMaxMs: 2000,
    minPlays: 8, maxPlays: 12,
    trendFollowRate: 0.5,                   // contrarian sometimes
  },
  sage: {
    name: 'Sage',
    color: 0x4488ff,
    sizingWeights: [0.10, 0.10, 0.15, 0.15, 0.20],
    takeProfitMin: 0.08, takeProfitMax: 0.15,  // takes small wins
    cutLossMin: 0.08, cutLossMax: 0.12,        // tight stops
    holdMinMs: 10000, holdMaxMs: 30000,
    cooldownMinMs: 2000, cooldownMaxMs: 5000,
    minPlays: 4, maxPlays: 7,
    trendFollowRate: 0.85,                     // patient trend follower
  },
  nova: {
    name: 'Nova',
    color: 0xaa44ff,
    sizingWeights: [0.15, 0.20, 0.25, 0.25, 0.30],
    takeProfitMin: 0.12, takeProfitMax: 0.22,
    cutLossMin: 0.12, cutLossMax: 0.18,
    holdMinMs: 5000, holdMaxMs: 20000,
    cooldownMinMs: 1000, cooldownMaxMs: 3000,
    minPlays: 5, maxPlays: 10,
    trendFollowRate: 0.65,
  },
}
```

---

## Tasks (Implementation Order)

### [DONE] Task 0: 4-Player Mode (Foundation)

This is the foundational change. Must be done first — all subsequent tasks build on top of it.

**Files to modify:**
- `src/game/config.ts` — add `BOT_PERSONALITIES`, `PLAYER_COLOR`
- `src/game/types.ts` — update `BotAction`, `MatchResult` for multi-bot
- `src/bot/bot-ai.ts` — accept `BotPersonality` config instead of global `BOT_CONFIG`
- `src/bot/bot-player.ts` — accept personality, expose name/color, return PlayResult on close
- `src/screens/gameplay-screen.ts` — manage 3 BotPlayers, loop for updates
- `src/ui/hud.ts` — sorted leaderboard with 4 bars
- `src/screens/match-result-screen.ts` — 4-way result display
- `src/game/__tests__/` — update tests for new types

#### Step 0A: Types & Config
**Files:** `src/game/config.ts`, `src/game/types.ts`

**Config changes:**
- Add `BotPersonality` interface and `BOT_PERSONALITIES` object (ace, sage, nova)
- Keep `BOT_CONFIG` as fallback/default but bots use personality configs
- Add `PLAYER_COLOR: 0x00ff88`
- Add `BOT_COUNT: 3`

**Types changes:**
```typescript
// Enrich BotAction with identity
export type BotAction =
  | { type: 'enter'; direction: Direction; sizePercent: number }
  | { type: 'close'; result: PlayResult }

// Participant info for match result
export interface ParticipantResult {
  readonly name: string
  readonly color: number
  readonly bankroll: number
  readonly stats: MatchStats
  readonly isPlayer: boolean
}

// MatchResult becomes N-player
export interface MatchResult {
  readonly participants: readonly ParticipantResult[]  // sorted by bankroll descending
  readonly playerRank: number       // 1-based rank (1 = winner)
  readonly durationMs: number
}
```

#### Step 0B: BotAI accepts personality config
**Files:** `src/bot/bot-ai.ts`

**Changes:**
- Constructor takes `BotPersonality` instead of reading global `BOT_CONFIG`
- All `BOT_CONFIG.*` references → `this.personality.*`
- `pickDirection()` uses `personality.trendFollowRate` instead of hardcoded `0.7`
- `pickSize()` uses `personality.sizingWeights`
- All threshold/timing ranges from personality

```typescript
export class BotAI {
  private personality: BotPersonality

  constructor(seed: number, personality: BotPersonality) {
    this.rng = createRNG(seed)
    this.personality = personality
    // ... use personality for all config
  }
}
```

#### Step 0C: BotPlayer gets identity + returns PlayResult
**Files:** `src/bot/bot-player.ts`

**Changes:**
- Constructor takes `seed`, `personality: BotPersonality`
- Expose `name` and `color` getters
- `update()` returns enriched `BotAction` with `PlayResult` on close:
```typescript
} else if (action.type === 'close' && this.pm.hasOpenPlay()) {
  const result = this.pm.closePlay(currentPrice, matchTimeMs)
  if (result) return { type: 'close', result }
}
```

#### Step 0D: GameplayScreen manages 3 bots
**Files:** `src/screens/gameplay-screen.ts`

**Changes:**
- Replace `private botPlayer: BotPlayer` with `private bots: BotPlayer[]`
- Constructor creates 3 BotPlayers with different personalities and seeds:
```typescript
const personalities = Object.values(BOT_PERSONALITIES)
this.bots = personalities.map((p, i) => new BotPlayer(s + i + 1, p))
```
- `update()` loops over `this.bots` for updates:
```typescript
for (const bot of this.bots) {
  const botAction = bot.update(dtMs, this._botPriceBuffer, this.matchTime)
  if (botAction) this.applyBotAction(bot, botAction)
}
```
- `applyBotAction(bot: BotPlayer, action: BotAction)` includes bot name in notifications
- `handleMatchEnd()` builds `ParticipantResult[]` for all 4 participants, sorts by bankroll
- `forceClose` all bots at match end

#### Step 0E: Sorted leaderboard HUD
**Files:** `src/ui/hud.ts`

**Layout (~105px total):**
```
+-----------------------------+
| T 0:42                      |  <- 28px (timer row)
| 1. Nova ██████████████ 12,100 |  <- 18px per row
| 2. You  ████████████  11,200 |
| 3. Ace  ██████████     9,800 |
| 4. Sage ████████       8,500 |
+-----------------------------+
Total: ~100px
```

**Implementation:**
- 4 race bar rows, each with: rank Text, name Text, bar Graphics, value Text
- Preallocate all 4 rows (16 objects total: 4 x {rank, name, bar, value})
- Each bar drawn at full width in `resize()`, animated via `scaleX`
- Sorting: on each `updateLeaderboard()` call, sort participants by bankroll, re-position rows with GSAP y-animation (0.3s) for smooth rank changes
- Player row highlighted with slightly brighter background or bold text

**New method:**
```typescript
interface LeaderboardEntry {
  name: string
  color: number
  bankroll: number
  isPlayer: boolean
}

updateLeaderboard(entries: LeaderboardEntry[]): void
```

- Sorts entries by bankroll descending
- Updates rank numbers, bar widths, value texts
- Animates row positions when ranking changes (GSAP y-tween)
- Throttled: only updates when any bankroll value changes

**GameplayScreen calls this in `update()`:**
```typescript
this.hud.updateLeaderboard([
  { name: 'You', color: PLAYER_COLOR, bankroll: this.playManager.getBankroll(), isPlayer: true },
  ...this.bots.map(b => ({
    name: b.getName(), color: b.getColor(), bankroll: b.getBankroll(), isPlayer: false
  })),
])
```

**HUD_TOTAL_HEIGHT changes:** 72 → ~100. This cascades to chart area height calculation in GameplayScreen.resize().

#### Step 0F: Match result screen — 4-way display
**Files:** `src/screens/match-result-screen.ts`

**Changes:**
- Accepts `MatchResult` with `participants[]` instead of player/bot pair
- Displays 4 ranked bankroll bars (same sorted layout)
- Player rank prominently displayed: "YOU PLACED 1st!" / "2nd" / "3rd" / "4th"
- Winner celebration only if player is 1st
- Stats table shows player stats only (not all 4 bots)
- Style badge still calculated from player's own plays

#### Step 0G: Update tests
**Files:** `src/game/__tests__/chart-generator.test.ts`, bot tests if any

- Update any tests that reference old `BotAction` type (add `result` to close actions)
- Update any tests that construct `MatchResult` (new shape)

---

### [DONE] Task 1: Volatility burst events in chart generator
**Files:**
- `src/game/config.ts` — add `VOLATILITY` constants
- `src/game/chart-generator.ts` — add burst state machine + multiplier
- `src/game/__tests__/chart-generator.test.ts` — test burst behavior

**Design:**
```typescript
VOLATILITY: {
  BURST_INTERVAL_MIN_MS: 15_000,
  BURST_INTERVAL_MAX_MS: 30_000,
  BURST_DURATION_TICKS: 5,
  BURST_NOISE_MULTIPLIER: 4,
  BURST_MOMENTUM_MULTIPLIER: 3,
  RAMP_DOWN_TICKS: 2,
}
```

**Burst state machine:**
```
type BurstState = 'COOLDOWN' | 'ACTIVE' | 'RAMP_DOWN'
```
- `COOLDOWN` → timer expires → `ACTIVE`
- `ACTIVE` → duration ticks elapsed → `RAMP_DOWN`
- `RAMP_DOWN` → ramp ticks elapsed → `COOLDOWN` (new random interval)

**Public getter (NO EventBus import):**
```typescript
getBurstState(): { active: boolean; multiplier: number }
```

**Test cases (TDD):**
- Burst activates within expected time window (seeded)
- Price movement during burst >> normal movement
- Multiplier resets to 1.0 after burst + ramp-down
- Bursts don't stack
- `reset()` clears burst state
- State transitions: COOLDOWN → ACTIVE → RAMP_DOWN → COOLDOWN

---

### [DONE] Task 2: Extend event bus
**File:** `src/core/event-bus.ts`

**New events:**
```typescript
'chart:burst': { multiplier: number; durationTicks: number }
'bot:close:result': { botName: string; pnl: number; sizePercent: number }
```

Note: `bot:enter` already carries `sizePercent` — filter `> 0.30` in listeners for drama. Add `botName` to existing `bot:enter` event:
```typescript
'bot:enter': { botName: string; direction: Direction; sizePercent: number }
'bot:close': { botName: string }
```

---

### [DONE] Task 3A: Audio foundation — tone configs + heartbeat loop
**Files:**
- `src/audio/dev-tones.ts` — add new tone configurations + AudioContext scheduling
- `src/audio/sound-manager.ts` — add SoundId types, `playLoop()`/`stopLoop()`/`setLoopRate()`

**New tones:**
```
heartbeat, burst_whoosh, countdown_beep, bot_enter_big,
bot_close_win, big_loss, allin_drone, time_slam
```

**Looping API:** AudioContext.currentTime scheduling, not setInterval.

---

### [DONE] Task 3B: GameAudioController — wire all audio events
**Files:**
- `src/audio/game-audio-controller.ts` — NEW
- `src/screens/gameplay-screen.ts` — instantiate, remove direct audio wiring

Subscribes to all EventBus game events. Manages heartbeat lifecycle.
Exposes `setHeartbeatIntensity(normalizedPnl)` for ticker-driven updates.

---

### [DONE] Task 4: Bot drama notifications
**Files:**
- `src/ui/bot-drama.ts` — NEW component
- `src/screens/gameplay-screen.ts` — add to view, wire events

**Design (now with bot names):**
- **Big entry (sizePercent > 0.30):** Flash + animated text:
  ```
  ACE WENT BIG — 45%
  ```
  Text colored with bot's personality color.

- **Bot closes a win (pnl > 0):**
  ```
  Nova: +1,850
  ```
  Text in bot's color. Slide-in from right, hold 1s, fade.

**3-bot consideration:** Notifications queue — if multiple bots act simultaneously, show one at a time with short overlap. Don't stack 3 notifications at once.

---

### [DONE] Task 5: P&L visual amplification
**Files:** `src/ui/active-play-hud.ts`

Same as before — threshold pulses, per-frame shake, magnitude scaling.

---

### [DONE] Task 6: Chart visual burst feedback
**Files:** `src/ui/chart-renderer.ts`

- `setBurstActive(active: boolean)`
- Burst: stroke color green → orange, glow dot 6 → 10
- Instant color swap, no GSAP

---

## Build Sequence

```
Day 1:
  Task 0A-0C: Types, config, BotAI personality, BotPlayer identity   — 2-3 hours
  Task 0D: GameplayScreen 3-bot orchestration                        — 2-3 hours
  Task 1: Volatility bursts (ChartGenerator, TDD)                    — 2-3 hours

Day 2:
  Task 0E: Sorted leaderboard HUD                                    — 3-4 hours
  Task 0F-0G: Match result screen 4-way + test updates               — 2-3 hours
  Task 2: Event bus extensions                                        — 30 min

Day 3:
  Task 3A: Audio foundation (tones + heartbeat)                       — 2 hours
  Task 3B: GameAudioController                                        — 1-2 hours
  Task 4: Bot drama notifications                                     — 2-3 hours
  Task 6: Chart burst visual feedback                                 — 30 min

Day 4:
  Task 5: P&L visual amplification                                    — 2-3 hours
  Integration testing + playtesting                                    — 2-3 hours
  Tuning (bot personalities, volumes, burst intensity)                 — 1-2 hours
```

## Key Design Decisions

1. **4-player mode from the start**: 3 named bots with distinct personalities create more drama, more ranking anxiety, and more diverse match experiences. Bot personalities are configurable — easy to tune after playtesting.

2. **Sorted leaderboard replaces hidden bankroll**: Dynamic ranking creates constant "am I winning?" awareness. Seeing yourself drop from 1st to 3rd mid-match drives aggressive play. Rank-change animations add juice.

3. **Bot personality via config, not subclass**: `BotPersonality` interface passed to `BotAI` constructor. Same AI code, different parameters. No class hierarchy needed for MVP.

4. **Enhanced dev tones over real assets**: Ship fast with oscillator-based sounds.

5. **GameAudioController extraction**: All audio wiring in one class.

6. **Logic/render boundary preserved**: ChartGenerator, BotAI, PlayManager stay pure TypeScript.

## Success Criteria

1. Playtesters say "oh shit" at least once per match — volatility bursts + multi-bot chaos
2. Players track their rank during match — leaderboard creates tension
3. Different bots feel different — Ace is scary, Sage is sneaky, Nova is steady
4. Bot drama notifications name the bot — "Ace went big" feels personal
5. Audio removed = game feels hollow
6. Players report "one more match" impulse

## Risks

| Risk | Mitigation |
|------|------------|
| 3 bots make notifications overwhelming | Queue system: max 1 notification at a time. Raise big-entry threshold if needed. |
| HUD takes too much screen space | Compact row height (18px). If too tight, collapse to top-3 and show 4th only on change. |
| Bot personalities feel samey | Exaggerate differences: Ace plays 50%+ more often, Sage plays 10% almost exclusively. |
| GameplayScreen bloat from 3-bot loop | Bot loop is a simple `for` — minimal code growth. Audio wiring extracted to GameAudioController. |
| Volatility bursts + 3 aggressive bots = chaos | Tune burst timing for 60s matches (maybe 1-2 bursts per match, not 3-4). |
| Leaderboard rank changes too fast | Throttle rank animation to max 1 re-sort per second. |
| Performance: 3x bot AI updates per frame | BotAI.update() is trivial math. 3x negligible on mobile. |
