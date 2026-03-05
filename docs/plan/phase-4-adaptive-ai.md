# Phase 4: Adaptive AI — Implementation Plan

> **Goal:** Make every match feel competitive. Bot adapts to player skill, chart has rhythm and recognizable patterns, comebacks are always possible. No player should get crushed 3 times in a row. No player should coast to easy wins.
>
> **Scope:** All 4 subsystems (A: DDA, B: Chart Pacer, C: Rubber Band, D: Realistic Patterns) + match duration change (120s) + home screen stats
>
> **Design decisions:**
> - Match duration: 120s (up from 60s)
> - Chart pacer: separate layer from burst system (pacer adjusts momentum/noise, bursts fire independently)
> - Home screen: display real win/loss stats from match history
> - RubberBand is external to ChartGenerator (GameplayScreen passes multiplier via `tick()`)
> - PriceLevels + MarketStructure are internal to ChartGenerator (owned, constructed with offset seeds)
> - Match history uses injectable storage interface for testability

---

## One-Liner

Adaptive AI that adjusts bot difficulty, chart readability, and volatility based on player performance — making every match feel close and every chart reward skill.

## Success Criteria

1. No player loses 4+ matches in a row — DDA intervenes by match 3
2. No player wins 5+ matches without a close game — bot tightens on win streaks
3. First match is a win for >80% of new players — `difficultyModifier = 0.50`
4. Comeback happens in >20% of matches where gap exceeds 40%
5. Players don't notice the adaptive systems
6. Recognizable patterns appear 3-5 times per 120s match
7. Skilled players win more than beginners despite DDA
8. Home screen shows accurate win/games count

---

## New Files (6)

| File | Purpose | Lines (est.) | Tests |
|------|---------|-------------|-------|
| `src/game/match-history.ts` | localStorage persistence for match results | ~70 | Yes |
| `src/game/difficulty-manager.ts` | Calculate difficulty modifier from history | ~100 | Yes |
| `src/game/chart-pacer.ts` | Signal strength phases (opportunity/chaos/transition) | ~120 | Yes |
| `src/game/rubber-band.ts` | Volatility multiplier from bankroll gap | ~60 | Yes |
| `src/game/price-levels.ts` | S/R tracking, bounce/breakout/SFP logic | ~160 | Yes |
| `src/game/market-structure.ts` | Trend state machine, BOS detection | ~120 | Yes |

## Modified Files (5)

| File | Change |
|------|--------|
| `src/game/config.ts` | Add `DIFFICULTY_CONFIG`, `CHART_PACING`, `MARKET_STRUCTURE_CONFIG`, `RUBBER_BAND_CONFIG`; change `MATCH_DURATION_S` to 120; bump `CHART_MAX_POINTS` to 300; scale bot play counts for 120s |
| `src/game/chart-generator.ts` | `tick()` accepts optional `GenerationParams`; internally owns PriceLevels + MarketStructure; adds volatility clustering; `generatePoint()` stays private |
| `src/game/types.ts` | Add `MatchHistoryEntry` type |
| `src/screens/gameplay-screen.ts` | Wire up DifficultyManager, ChartPacer, RubberBand; pass params to chart generator via `tick()` |
| `src/screens/home-screen.ts` | Read match history, display real win/games stats |

---

## System Architecture

```
                    ┌──────────────────────────┐
                    │      localStorage         │
                    │   (match history W/L)      │
                    └──────────┬───────────────┘
                               │
                    ┌──────────▼───────────────┐
                    │   DifficultyManager (A)    │
                    │   calculateDifficulty()    │
                    │   → modifier (0.0-1.0)     │
                    └──┬─────────┬─────────────┘
                       │         │
            ┌──────────▼──┐  ┌──▼──────────────┐
            │ Bot Adjust   │  │ ChartPacer (B)   │
            │ applyDiff()  │  │ getSignalStrength│
            │ → adjusted   │  │ → signal (0-1)   │
            │ personality   │  │                   │
            └──────────────┘  └──────┬────────────┘
                                     │
            ┌────────────────────────┤
            │                        │
  ┌─────────▼────────┐   ┌──────────▼────────────────────┐
  │ RubberBand (C)    │   │  ChartGenerator                │
  │ update(dt,...)    │   │  tick(dt, { signal, rbMult })  │
  │ getMultiplier()   │   │  ┌─────────────────────────┐   │
  │ → 1.0-2.5        │   │  │ PriceLevels (D1/D2)      │   │
  └─────────▲─────────┘   │  │ S/R, bounce/break/SFP    │   │
            │              │  └─────────────────────────┘   │
    GameplayScreen         │  ┌─────────────────────────┐   │
    passes multiplier      │  │ MarketStructure (D3)     │   │
    via tick() params      │  │ Trend state + BOS        │   │
                           │  └─────────────────────────┘   │
                           │  ┌─────────────────────────┐   │
                           │  │ Volatility Clustering (D4)│   │
                           │  │ GARCH-like decay         │   │
                           │  └─────────────────────────┘   │
                           └───────────────────────────────┘
```

All new modules are pure TypeScript with zero PixiJS imports. Testable with seeded PRNG.

---

## Subsystem Details

### A. Dynamic Difficulty Adjustment (DDA)

#### `src/game/match-history.ts`

Manages localStorage persistence for match results. Uses injectable storage for testability.

```typescript
interface MatchStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface MatchHistoryEntry {
  won: boolean              // did player finish rank 1?
  marginPercent: number     // (playerBankroll - rank2Bankroll) / startBankroll * 100
                            // positive if player won, negative if lost
  timestamp: number
}

function createMatchHistory(storage?: MatchStorage): {
  saveResult(entry: MatchHistoryEntry): void
  getRecent(count: number): MatchHistoryEntry[]
  getStats(): { wins: number; games: number }
  clear(): void
}
```

- localStorage key: `scalpr_match_history`
- Stores max 20 entries (oldest trimmed)
- Default storage: `localStorage`, injectable for tests
- Read/write only — no game logic here

#### `src/game/difficulty-manager.ts`

Pure functions that calculate difficulty from match history.

```typescript
function calculateDifficulty(history: MatchHistoryEntry[]): number
  → returns 0.0 - 1.0

function applyDifficulty(
  personality: BotPersonality,
  modifier: number
): BotPersonality
  → returns NEW personality with adjusted params (immutable)
```

**Modifier mapping:**

| Player State | Modifier | Bot Effect |
|-------------|----------|------------|
| First match ever (empty history) | 0.50 | Bot plays slightly below average — winnable but not a pushover |
| 3+ loss streak | 0.35 | Bot makes mistakes |
| 2 loss streak | 0.45 | Bot slightly weaker |
| Balanced (mixed W/L) | 0.55 | Default |
| 2 win streak | 0.65 | Bot plays tighter |
| 3+ win streak | 0.75 | Bot plays strong |
| 3+ wins by >30% margin | 0.80 | Bot near-optimal |

**What modifier adjusts on each bot personality:**

```typescript
trendFollowRate  = clamp(base * (0.5 + modifier), 0, 0.95)
                   // 0.30 → 0.65x base (worse reads)
                   // 0.75 → 1.25x base (better reads, capped at 0.95)

takeProfitMax    = base * (1.5 - modifier)
                   // 0.30 → 1.2x (holds too long, gives back profit)
                   // 0.75 → 0.75x (takes profit faster, efficient)

cutLossMax       = base * (0.5 + modifier)
                   // 0.30 → 0.8x (cuts too early, misses recoveries)
                   // 0.75 → 1.25x (holds losers longer, but better entries)

sizingWeights    = shift toward smaller at low modifier, larger at high
```

All three bots get the same modifier applied to their base personality — Ace stays aggressive relative to Sage, but all scale with difficulty.

---

### B. Chart Pacer (Flow State)

#### `src/game/chart-pacer.ts`

Controls chart readability rhythm. **Separate from burst system** — pacer adjusts baseline noise/momentum, bursts still fire on their own timer.

```typescript
class ChartPacer {
  constructor(seed: number, difficultyModifier: number)

  getSignalStrength(matchTimeMs: number): number
    → returns 0.0 - 1.0

  getCurrentPhase(): PacingPhase
    → 'WARMUP' | 'OPPORTUNITY' | 'CHAOS' | 'VOLATILITY' | 'CLIMAX'
}
```

Uses seedable PRNG (from `seed`) for phase boundary jitter randomization.

**Pacing phases for 120s match:**

```
0:00 - 0:20   WARMUP        signal: 0.6   Low vol, mild trends, player orients
0:20 - 0:45   OPPORTUNITY   signal: 0.8   Clear trend, readable
0:45 - 1:05   CHAOS         signal: 0.3   Choppy, hard to read
1:05 - 1:25   OPPORTUNITY   signal: 0.8   Second chance, different direction
1:25 - 1:45   VOLATILITY    signal: 0.4   Burst events + noise
1:45 - 2:00   CLIMAX        signal: 0.5→0.7  Final chances, urgency
```

Phase boundaries have ±3s jitter (randomized at construction).

**DDA integration:** Loss streak → more opportunity windows (40% of match, up from 30%). Win streak → more chaos windows (40%).

**What signalStrength controls in ChartGenerator:**

| Parameter | High Signal (0.8) | Low Signal (0.3) |
|-----------|-------------------|-------------------|
| Momentum decay | 0.98 (trends persist) | 0.85 (trends die fast) |
| Mean reversion | 0.001 (weak pull) | 0.004 (strong pull) |
| Noise multiplier | 0.3 (low noise) | 0.8 (high noise) |

---

### C. Rubber-Band Volatility

#### `src/game/rubber-band.ts`

Amplifies volatility when player-vs-leader gap is large. Creates comeback potential without cheating direction. **External to ChartGenerator** — GameplayScreen passes multiplier via `tick()`.

```typescript
class RubberBand {
  update(deltaMs: number, playerBankroll: number, botBankrolls: number[]): void
    → checks every 2s internally, caches result

  getMultiplier(): number
    → returns cached 1.0 - 2.5
}
```

**Gap calculation: player vs leader (not global spread).**

```typescript
// When player is trailing:
gap = (leaderBankroll - playerBankroll) / STARTING_BANKROLL

// When player is leading:
gap = (playerBankroll - secondPlaceBankroll) / STARTING_BANKROLL
```

This ensures bot-vs-bot gaps don't trigger rubber band. Only the player's position matters.

**Trigger thresholds:**

| Bankroll Gap | Multiplier | Effect |
|-------------|-----------|--------|
| < 20% | 1.0 | Close match, no intervention |
| 20-40% | 1.3 | Slightly more volatile |
| 40-60% | 1.8 | Noticeable swings |
| > 60% | 2.5 | Maximum drama — comeback territory |

- **15s cooldown** after multiplier > 1.0 triggers, prevents constant volatility
- Does NOT favor either side — just amplifies variance
- Uses `update(deltaMs, ...)` + `getMultiplier()` pattern (like BotAI's `accumulatedMs` throttle)

---

### D. Realistic Chart Patterns

#### D1/D2: `src/game/price-levels.ts` — Support/Resistance + SFP

Tracks swing highs/lows, creates S/R levels with bounce/breakout/SFP behavior. **Owned internally by ChartGenerator**, constructed with offset seed (`seed + 1000`).

```typescript
class PriceLevels {
  constructor(rng: () => number, config: MarketStructureConfig)

  update(price: number, time: number): void
    → detects swings, manages level lifecycle
    → called once per generated point (inside tick's while loop), not per frame

  getInfluence(price: number): PriceLevelInfluence | null
    → returns { type: 'bounce' | 'breakout' | 'sfp', strength: number, direction: 1 | -1 }
    → or null if price isn't near any level

  setSFPRatio(ratio: number): void
    → DDA adjustment (called once at match start, not per tick)

  getActiveLevels(): readonly SRLevel[]
    → for debugging/visualization (future)
}
```

**Swing detection:** Price changed direction by >0.5% from running extreme → marks swing high/low. Tracked via single running variable (not buffer scan).

**S/R behavior when price approaches a level (within 0.3%):**

All probability rolls use the injected `rng` function — never `Math.random()`.

| Outcome | Default Prob | Effect |
|---------|-------------|--------|
| Bounce | 60% | Price reverses at level |
| Breakout | 25% | Price pushes through with momentum |
| SFP | 15% | Pierce through, grab liquidity, reverse sharply |

**DDA integration — probability redistribution (must sum to 1.0):**

| Player State | Bounce | Breakout | SFP | Rationale |
|-------------|--------|----------|-----|-----------|
| Loss streak (easy) | 65% | 15% | 20% | More bounces = clearer S/R reads for player |
| Balanced | 60% | 25% | 15% | Default |
| Win streak (hard) | 45% | 30% | 25% | More breakouts + SFPs = harder to read, fakeouts punish |

**Emergent patterns:** Double tops/bottoms, triangles, channels — all from this single mechanic.

**Level lifecycle:**
- Max 5 swing highs + 5 swing lows tracked
- Levels decay after 60s (based on generator's internal `this.time`, not wall clock)
- Levels expire after 3 touches
- Oldest level removed when at capacity

**SFP mechanics:** When triggered, reversal speed is 2.5x normal momentum for 4 ticks. The "snap back" feels violent and real.

#### D3: `src/game/market-structure.ts` — Trend State Machine

**Owned internally by ChartGenerator**, constructed with offset seed (`seed + 2000`).

```typescript
type TrendState = 'UPTREND' | 'DOWNTREND' | 'RANGING' | 'TRANSITION'

class MarketStructure {
  constructor(rng: () => number)

  update(price: number, time: number): void
    → tracks HH/HL/LH/LL, detects BOS
    → called once per generated point, not per frame

  getState(): TrendState
  getMomentumBias(): number
    → -0.3 to +0.3, slight directional bias based on trend
  isBreakOfStructure(): boolean
    → true for ~5-10 ticks after BOS (transition period)
  reset(): void
}
```

**State transitions:**
- **UPTREND:** HH + HL pattern. Lasts 15-30s. Momentum bias +0.1 to +0.3.
- **DOWNTREND:** LH + LL pattern. Lasts 15-30s. Momentum bias -0.1 to -0.3.
- **RANGING:** Swing highs/lows within a band. Lasts 10-20s. No bias.
- **TRANSITION:** BOS just happened. High volatility. Lasts 5-10s. This is where volatility bursts align.

**Break of Structure (BOS):** In an uptrend, if price makes a lower low (breaks below previous swing low) → BOS → TRANSITION.

**Integration with ChartPacer:** Signal strength controls structure clarity:
- High signal → clean trends with clear HH/HL
- Low signal → structure breaks frequently, fakeouts

#### D4: Volatility Clustering

Simple GARCH-like clustering added directly to ChartGenerator as a new instance variable:

```typescript
private rollingVolatility = 1.0

// Inside generatePoint():
this.rollingVolatility = this.rollingVolatility * 0.93 + Math.abs(lastChange) * 0.07
noise *= this.rollingVolatility
```

- Compression phase: vol decays → range narrows → triangle forms
- Expansion phase: breakout triggers → vol spikes → big moves
- Natural cycle: compress (8-15s) → expand (3-8s) → compress

---

## Config Constants

```typescript
export const DIFFICULTY_CONFIG = {
  FIRST_MATCH_MODIFIER: 0.50,
  DEFAULT_MODIFIER: 0.55,
  MIN_MODIFIER: 0.30,
  MAX_MODIFIER: 0.80,
  HISTORY_SIZE: 5,           // look at last 5 matches
  MAX_STORED: 20,            // max entries in localStorage
} as const

export const CHART_PACING = {
  PHASE_JITTER_MS: 3000,     // ±3s on phase boundaries
  // Phase durations for 120s match (in ms):
  WARMUP_END: 20_000,
  OPPORTUNITY_1_END: 45_000,
  CHAOS_END: 65_000,
  OPPORTUNITY_2_END: 85_000,
  VOLATILITY_END: 105_000,
  // Remaining → CLIMAX until 120s
} as const

export const MARKET_STRUCTURE_CONFIG = {
  SWING_THRESHOLD: 0.005,    // 0.5% to confirm swing
  SR_PROXIMITY: 0.003,       // 0.3% to trigger S/R logic
  SR_MAX_LEVELS: 5,          // per side (high/low)
  SR_DECAY_MS: 60_000,       // levels expire after 60s
  SR_MAX_TOUCHES: 3,         // level expires after 3 touches
  BOUNCE_PROB: 0.60,
  BREAKOUT_PROB: 0.25,
  SFP_PROB: 0.15,
  SFP_REVERSAL_MULT: 2.5,   // reversal momentum multiplier
  SFP_REVERSAL_TICKS: 4,    // how long SFP reversal lasts
  LIQUIDITY_ZONE_OFFSET: 0.004, // 0.4% beyond swing
  TREND_DURATION_MIN_MS: 15_000,
  TREND_DURATION_MAX_MS: 30_000,
  RANGE_DURATION_MIN_MS: 10_000,
  RANGE_DURATION_MAX_MS: 20_000,
  TRANSITION_DURATION_MS: 7_000,
  VOL_CLUSTERING_DECAY: 0.93,
  VOL_CLUSTERING_IMPACT: 0.07,
  MOMENTUM_BIAS_MIN: 0.1,
  MOMENTUM_BIAS_MAX: 0.3,
} as const

export const RUBBER_BAND_CONFIG = {
  CHECK_INTERVAL_MS: 2000,
  COOLDOWN_MS: 15_000,
  GAP_THRESHOLDS: [
    { gap: 0.20, multiplier: 1.0 },
    { gap: 0.40, multiplier: 1.3 },
    { gap: 0.60, multiplier: 1.8 },
    { gap: 1.00, multiplier: 2.5 },
  ],
} as const
```

---

## ChartGenerator Modifications

The public `tick()` method changes to accept optional external parameters. `generatePoint()` stays **private**.

```typescript
interface GenerationParams {
  readonly signalStrength?: number       // 0-1, from ChartPacer
  readonly volatilityMultiplier?: number // 1-2.5, from RubberBand
}

// Public API:
tick(deltaMs: number, params?: GenerationParams): void

// Private (unchanged visibility):
private generatePoint(params?: GenerationParams): void
```

**Internal ownership — ChartGenerator creates sub-modules with offset seeds:**

```typescript
constructor(seed: number) {
  this.rng = createRNG(seed)
  this.priceLevels = new PriceLevels(createRNG(seed + 1000), MARKET_STRUCTURE_CONFIG)
  this.marketStructure = new MarketStructure(createRNG(seed + 2000))
  this.rollingVolatility = 1.0
  // ... existing init ...
}
```

Offset seeds (`+1000`, `+2000`) avoid RNG correlation between chart noise, S/R decisions, and trend state.

**Internal changes to `generatePoint(params?)`:**

1. Read `signalStrength` (default 0.5) and `volatilityMultiplier` (default 1.0) from params
2. **Signal strength** adjusts momentum decay, mean reversion, noise floor
3. **MarketStructure** provides momentum bias based on trend state
4. **PriceLevels** consulted for S/R bounce/break/SFP — can override momentum direction
5. **Volatility clustering** applied as final noise scaling
6. **Volatility multiplier** (rubber band) scales final change
7. **Existing burst system** remains unchanged — bursts layer on top of everything

**`reset(seed)` must also reset PriceLevels and MarketStructure:**

```typescript
reset(seed: number): void {
  // ... existing reset logic ...
  this.priceLevels = new PriceLevels(createRNG(seed + 1000), MARKET_STRUCTURE_CONFIG)
  this.marketStructure = new MarketStructure(createRNG(seed + 2000))
  this.rollingVolatility = 1.0
}
```

**Backward compatibility:** When `params` is undefined (or fields are undefined), defaults to `signalStrength=0.5`, `volatilityMultiplier=1.0`. Existing tests pass without changes.

---

## GameplayScreen Wiring

```typescript
constructor(seed?: number, gameLayer?: Container) {
  // ... existing setup ...

  // Phase 4: Adaptive AI
  const matchHistory = createMatchHistory()
  const history = matchHistory.getRecent(DIFFICULTY_CONFIG.HISTORY_SIZE)
  const difficultyModifier = calculateDifficulty(history)

  // Apply difficulty to all bot personalities
  this.bots = BOT_PERSONALITIES.map((p, i) => {
    const adjusted = applyDifficulty(p, difficultyModifier)
    return new BotPlayer(s + i + 1, adjusted)
  })

  // Chart pacer (separate from burst system)
  this.chartPacer = new ChartPacer(s + 100, difficultyModifier)

  // Rubber band (external to chart generator)
  this.rubberBand = new RubberBand()

  // Store match history ref for saving at match end
  this.matchHistory = matchHistory
}

update(dt: number): void {
  const dtMs = (dt / 60) * 1000

  // ... existing timer update ...

  // Get pacer signal strength
  const signal = this.chartPacer.getSignalStrength(this.matchTime)

  // Update rubber band (throttled internally to every 2s)
  this.rubberBand.update(dtMs, this.playManager.getBankroll(),
    this.bots.map(b => b.getBankroll()))
  const rbMultiplier = this.rubberBand.getMultiplier()

  // Pass params to chart generator
  this.chartGen.tick(dtMs, { signalStrength: signal, volatilityMultiplier: rbMultiplier })

  // ... rest of update unchanged ...
}

private handleMatchEnd(currentPrice: number): void {
  // ... existing match end logic ...

  // Save to match history
  const playerBankroll = this.playManager.getBankroll()
  const rank2Bankroll = participants[1]?.bankroll ?? GAME_CONFIG.STARTING_BANKROLL
  this.matchHistory.saveResult({
    won: playerRank === 1,
    marginPercent: ((playerBankroll - rank2Bankroll) / GAME_CONFIG.STARTING_BANKROLL) * 100,
    timestamp: Date.now(),
  })
}
```

---

## Home Screen Stats

`HomeScreen` reads match history on construction:

```typescript
import { createMatchHistory } from '../game/match-history'

constructor() {
  const stats = createMatchHistory().getStats()
  this.statsText = new Text({
    text: `Wins: ${stats.wins}  |  Games: ${stats.games}`,
    style: CAPTION_STYLE,
  })
}
```

---

## Match Duration & Buffer Changes

```typescript
// config.ts
MATCH_DURATION_S: 120       // was 60
CHART_MAX_POINTS: 300       // was 200 (120s match = 240 points, need headroom)

// Bot play counts scaled for 120s (2x of 60s values):
ace:  { minPlays: 16, maxPlays: 24 }   // was 8-12
sage: { minPlays: 8,  maxPlays: 14 }   // was 4-7
nova: { minPlays: 10, maxPlays: 20 }   // was 5-10
```

**Ripple effects checked:**
- `CHART_MAX_POINTS` increase: only affects preallocated buffer size (+100 `MutablePricePoint` slots, trivial memory)
- Timer urgency (final 30s): stays at `remainingSeconds < 30` — 25% of 120s match, appropriate
- Circular buffer wraparound: works the same at 300
- Tutorial: unaffected (tutorial has its own pacing)

---

## Build Sequence (7 Stages)

### [DONE] Stage 1: Foundation (config + types + match duration)
**Files:** `config.ts`, `types.ts`
- Add all new config constants (`DIFFICULTY_CONFIG`, `CHART_PACING`, `MARKET_STRUCTURE_CONFIG`, `RUBBER_BAND_CONFIG`)
- Add `MatchHistoryEntry` type
- Change `MATCH_DURATION_S` to 120, `CHART_MAX_POINTS` to 300
- Scale bot play counts for 120s
- **No dependencies — can start immediately**

### [DONE] Stage 2: Match History (TDD)
**Files:** `match-history.ts`, `match-history.test.ts`
- `createMatchHistory(storage?)` with injectable storage
- `saveResult()`, `getRecent()`, `getStats()`, `clear()`
- Test: save/load, max 20 entries, empty history, stats calculation
- Tests use in-memory Map instead of mocking localStorage
- **Depends on:** Stage 1 (types)

### [DONE] Stage 3: Difficulty Manager (TDD)
**Files:** `difficulty-manager.ts`, `difficulty-manager.test.ts`
- `calculateDifficulty()` — modifier from history
- `applyDifficulty()` — adjust bot personality (returns NEW object)
- Test: all streak scenarios, modifier bounds, personality adjustment math, trendFollowRate cap at 0.95
- **Depends on:** Stage 1 (config)

### [DONE] Stage 4: Chart Pacer (TDD)
**Files:** `chart-pacer.ts`, `chart-pacer.test.ts`
- `getSignalStrength()` — signal from match time + difficulty
- `getCurrentPhase()` — for debugging/testing
- Test: signal values at each phase, jitter boundaries, DDA-adjusted phase durations
- **Depends on:** Stage 1 (config)

### [DONE] Stage 5: Rubber Band (TDD)
**Files:** `rubber-band.ts`, `rubber-band.test.ts`
- `update(deltaMs, playerBankroll, botBankrolls)` + `getMultiplier()`
- Player-vs-leader gap calculation (not global spread)
- 15s cooldown, 2s check interval
- Test: all gap thresholds, cooldown timer, player-leading vs player-trailing scenarios
- **Depends on:** Stage 1 (config)

### [DONE] Stage 6: Realistic Patterns (TDD) — split into 6a/6b/6c
**Stage 6a:** `price-levels.ts` + `price-levels.test.ts`
- Swing detection, S/R levels, bounce/breakout/SFP with seeded RNG
- `setSFPRatio()` for DDA integration
- Level lifecycle (decay, max touches, capacity)
- **Standalone — testable in isolation**

**Stage 6b:** `market-structure.ts` + `market-structure.test.ts`
- Trend state machine (UPTREND/DOWNTREND/RANGING/TRANSITION)
- BOS detection, momentum bias
- **Standalone — testable in isolation**

**Stage 6c:** Modify `chart-generator.ts` + update `chart-generator.test.ts`
- Integrate PriceLevels + MarketStructure (internal ownership, offset seeds)
- Add volatility clustering
- Accept `GenerationParams` in `tick()`
- Verify existing tests still pass with default params
- **Depends on:** Stage 6a + 6b

### [DONE] Stage 7: Integration + Home Screen
**Files:** `gameplay-screen.ts`, `home-screen.ts`
- Wire DifficultyManager in GameplayScreen constructor
- Wire ChartPacer + RubberBand in update loop
- Save match results to history at match end (`marginPercent` = player vs rank2)
- Home screen reads and displays real stats
- **Depends on:** ALL previous stages

---

## Testing Strategy

All 6 new files are pure logic with seedable PRNG → fully deterministic tests.

| File | Key Test Cases |
|------|---------------|
| `match-history` | Save/load with in-memory storage, max entries trim, empty history, stats count, clear |
| `difficulty-manager` | All streak combos, first match (empty), blowout detection, personality adjustment bounds, trendFollowRate cap |
| `chart-pacer` | Signal at each phase boundary, phase transitions, jitter range, DDA-adjusted durations |
| `rubber-band` | All gap thresholds, cooldown timer, player-leading scenario, player-trailing scenario, 2s check interval |
| `price-levels` | Swing detection, S/R proximity trigger, bounce/breakout/SFP ratios with seeded RNG, level decay, max touches, SFP reversal momentum, DDA ratio adjustment |
| `market-structure` | HH/HL → UPTREND, LH/LL → DOWNTREND, BOS detection, TRANSITION duration, momentum bias values, RANGING detection |

Target: 80%+ coverage on all logic files.

---

## Architecture Notes (from review)

1. **`tick()` is public API, `generatePoint()` stays private** — callers pass `GenerationParams` via `tick()`, which forwards internally
2. **RubberBand is external to ChartGenerator** — GameplayScreen owns it, passes multiplier via `tick()` params
3. **PriceLevels + MarketStructure are internal to ChartGenerator** — owned, constructed with offset seeds to avoid RNG correlation
4. **Injectable storage for match-history** — `createMatchHistory(storage?)` accepts `{ getItem, setItem }` interface, defaults to `localStorage`
5. **S/R probability redistribution fully specified** — all 3 probs sum to 1.0 at every DDA level
6. **`CHART_MAX_POINTS` bumped to 300** — 120s match generates 240 points, buffer needs headroom for full-match pattern visibility
7. **PriceLevels.update() called once per generated point** — inside `tick()`'s while loop, not per frame. O(10) scan per point is trivial.
8. **`reset()` resets all sub-modules** — PriceLevels, MarketStructure, and rollingVolatility reset alongside existing burst state

---

## Future Extension: AI-Driven Behavioral Adaptation (v1.1+)

> **Intent:** Phase 4 adapts based on win/loss streaks (simple). Future versions should adapt based on *how* the player plays — recognizing behavioral patterns and generating chart patterns that challenge their specific style. Different player journeys get different experiences.

### Behavioral Signals to Track

| Signal | What It Reveals | Example |
|--------|----------------|---------|
| Avg hold duration | Patient vs impulsive | Patient player holds 20s+, impulsive closes <5s |
| Entry timing relative to trends | Trend follower vs counter-trader | Do they enter WITH momentum or AGAINST it? |
| Sizing distribution | Conservative vs aggressive | Always 10% = conservative. Frequent all-ins = degen |
| Entries during chaos vs opportunity phases | Pattern reader vs random | Good players wait for opportunity windows |
| Exit behavior at S/R levels | S/R aware vs unaware | Do they close near resistance? Or hold through? |
| Play frequency | Active vs selective | 20 plays/match = hyperactive. 5 plays = selective |
| Behavior after losses | Tilter vs disciplined | Do they immediately all-in after a loss? |
| Response to bot drama | Reactive vs independent | Do they enter right after "Ace went big"? |

### Player Archetypes (AI-classified)

```
                  Reads Patterns        Ignores Patterns
                  ──────────────        ────────────────
Active Player     Scalper               Gambler
                  (fast, pattern-aware)  (fast, random entries)

Selective Player  Sniper                Spectator
                  (waits for setups)     (barely plays, scared)
```

### How It Feeds Into Chart Generation

| Player Type | Chart Adaptation | Why |
|------------|-----------------|-----|
| Scalper | More SFPs, faster trend reversals | Challenge their reads — they're too good at bounces |
| Gambler | More opportunity windows, cleaner trends | Help them accidentally learn pattern reading |
| Sniper | Longer chaos windows between setups | Test their patience — make them wait longer |
| Spectator | Shorter matches (90s?), gentler volatility | Reduce anxiety, more warmup time |

### Architecture Hook (Phase 4 already supports this)

```
Phase 4 (current):
  matchHistory (W/L) → calculateDifficulty() → modifier → chart params

Future:
  matchHistory (W/L)  ──┐
  behaviorProfile     ──┼→ AI classifier → player archetype → chart params
  playPatterns        ──┘                                    → bot personality
                                                             → pacing profile
                                                             → S/R probabilities
```

**What Phase 4 builds that enables this:**
- `ChartPacer` already accepts `difficultyModifier` — future: accepts `pacingProfile` instead
- `PriceLevels.setSFPRatio()` already adjustable per match — future: set by archetype
- `MarketStructure` trend durations already configurable — future: vary by player type
- `applyDifficulty()` already adjusts bot personality — future: `applyArchetype()` does more nuanced tuning

**What v1.1 would add:**
1. `src/game/behavior-tracker.ts` — collects per-play behavioral signals during match
2. `src/game/player-profile.ts` — aggregates signals across matches (localStorage), classifies archetype
3. Replace `calculateDifficulty(history)` with `calculateAdaptation(history, profile)` — returns richer params than a single modifier
4. Optional: server-side ML model for classification (if multiplayer added)

**Key principle:** The player should never feel the game is "reading" them. Adaptation should feel like natural chart variety, not targeted manipulation.

---

## Kill Criteria

- If DDA feels patronizing → reduce range to 0.45-0.65
- If chart pacing feels scripted → increase jitter to ±8s, randomize phase order
- If rubber-band feels unfair to leader → cap at 1.8x
- If S/R levels feel "magnetic" → reduce bounce probability to 45%
- If SFPs feel predictable → randomize liquidity zone width (0.2-0.8%)
- If patterns too clean → increase noise floor, reduce trend duration
- If 120s matches feel too long → revert to 90s

---

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| ChartGenerator becomes god object | High | PriceLevels + MarketStructure are separate classes, generator delegates to them |
| Too many params to tune | Medium | All constants in config.ts, one place to adjust |
| Performance: PriceLevels scanning levels each tick | Low | Max 10 levels, O(10) scan once per 500ms tick, trivial |
| 120s matches feel too long | Medium | Kill criteria: revert to 90s if playtesting shows drop-off |
| DDA + rubber band + pacer all active = too much manipulation | Medium | Each system independently toggleable via config |
| Breaking existing chart-generator tests | Medium | Default params = current behavior, existing tests unchanged |
| S/R time tracking uses generator time, not wall clock | Low | At 2x speed, levels decay faster — acceptable (faster chart = faster cycling) |
