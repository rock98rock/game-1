---
type: idea
status: active
industry: gaming
confidence: medium
stage: pre-production
date: 2026-03-03
tags: [project, gaming, prediction-gaming, mvp, scope, bankroll-battle, competitive, pvp]
---

# SCALPR — MVP Scope (Continuous Chart Model)

> **Game Name:** SCALPR (working title) | **Project Codename:** Bankroll Battle
> Following the [[MVP-Scoping-Framework-Competitive-Multiplayer-Game]] from `03-Frameworks/`

---

## Key Decisions

| Decision | Choice |
|----------|--------|
| Engine | PixiJS v8 + GSAP + Howler.js (TypeScript, Vite, WebGL, tree-shakeable ~490KB) |
| Timeline | 4 weeks |
| Chart data | Simulated (GARCH + jump diffusion + S/R levels + market structure) |
| Opponents | 3 named bots (Ace, Sage, Nova) with adaptive difficulty |
| Player count | 1 player + 3 bots (4-player mode) |
| Match format | 3 minutes, richest wins |
| Chart style | Line chart (continuous, never stops) |
| Interaction | Two-thumb zones — HOLD to charge play size, release to enter |
| Play modes | ONE SHOT (single play) / TRADER (add-on + partial close) |
| Play exit | Player-controlled — TAP TO CLOSE anytime |
| Open plays | 1 (ONE SHOT) / multi-entry max 20 (TRADER) |
| Opponent visibility | Live sorted bankroll leaderboard visible during match. Direction + P&L hidden until match end. |
| Onboarding | 3-round guided tutorial (adapted for continuous) |
| Progression | None in MVP (Player Style Badge on match result) |
| Skin | Neutral (no cultural markers) |
| Monetization | None in MVP |

---

## Phase 0: Pre-Scoping Validation — COMPLETE

Already done: competitive landscape (34 competitors), 10-persona simulation, 4-agent stress test, SWOT, riskiest assumptions identified. See [[Bankroll-Battle]] for full details.

---

## Phase 1: Game Pillars + Core Loop

### Game Pillars (4)

**1. Play Sizing is the Skill**
Choosing *how much* and *when to enter/exit* is as important as choosing direction.

**2. Fast and Addictive**
Continuous chart = always something to play on. No waiting. Session length is player-controlled.

**3. Racing Tension (Live Leaderboard)**
Bankrolls visible via live sorted leaderboard — see yourself rise and fall in real-time. Direction + P&L hidden until match end. Creates constant "am I winning?" pressure.

**4. Anyone Can Play**
Hold UP/DOWN to play. Line charts, not candlesticks. Learn in 3 rounds. "Pattern prediction game."

### Core Loop

```
WATCH continuous chart →
  HOLD UP or DOWN zone to charge play size →
    RELEASE = play goes LIVE at current price →
      WATCH your P&L tick in real-time →
        TAP TO CLOSE when ready (take profit or cut loss) →
          Coins settle → watch, wait, enter again

Meanwhile: live leaderboard shows all bankrolls ranked. See opponents entering, holding, closing (but not their direction or P&L).

3-minute match → final bankrolls + directions revealed → richest wins
```

### Skill Dimensions
- **Entry timing** — when to enter (reading chart setups)
- **Exit timing** — when to close (greed vs safety)
- **Charge timing** — hold longer = bigger play, but chart keeps moving
- **Patience** — choosing NOT to play is a skill
- **Opponent reading** — big play = confident or desperate? Fast close = took profit or cut loss?

---

## Phase 2: Feature Prioritization (MoSCoW)

### MUST-HAVE (31 features)

**Core Gameplay (12)**
1. Continuous line chart renderer (animated, never stops)
2. Two-thumb UP/DOWN zones
3. Hold-to-charge play sizing (10% → 25% → 50% → ALL IN thresholds)
4. Release-to-enter mechanic
5. Open play display (your direction, size, entry price, live P&L)
6. TAP TO CLOSE mechanic (player-controlled exit)
7. Simulated chart generator (continuous)
8. Match timer (3 minutes)
9. Your bankroll display (always visible, updates on close)
10. Win/loss coin settlement on close
11. Match end — bankroll reveal + winner announcement
12. All-in mechanic (hold to max charge)

**Bot (2)**
13. Bot opponent (enters/exits plays with variable timing and sizing)
14. Bot decision delay (realistic timing, not instant)

**Onboarding (2)**
15. 3-round interactive tutorial (adapted for continuous + two-thumb)
16. First-launch auto-trigger

**Opponent Visibility (3)**
17. Opponent "entered X% play" notification
18. Opponent "holding..." status
19. Opponent "closed" notification (bankroll hidden until match end)

**Screens (4)**
20. Home screen
21. Pre-match screen
22. Gameplay screen (core)
23. Match result screen (the reveal + stats + Player Style Badge)

**Audio SFX (5)**
24. Play entry sound (snap/lock on release)
25. Chart movement ambient (subtle)
26. Close/cash-out sound
27. Coin win SFX
28. Match end reveal fanfare

**Visual (3)**
29. Entry marker on chart (your plays)
30. Live P&L counter (your own, ticking in real-time)
31. ~~Chart zoom — 3 levels via +/- buttons~~ → moved to Phase 4.5

### RICE Top 12 SHOULDs (build if time allows)
- Charge threshold vibration/haptic (at 25%, 50%, ALL IN)
- Screen shake on big profit close
- Coin burst animation on profitable close
- Opponent "entered big play" dramatic notification
- Timer urgency shift in final 30 seconds (color, sound)
- All-in charge glow effect
- Chart speed/volatility variation during match
- Match loss sound
- Victory music sting
- Opponent "charging" visual indicator
- "Play Again" button pulse
- Bankroll gap indicator (only on match result reveal)

### Kano — 3 Delighters
1. Screen shake on big profitable close
2. Coin burst animation on close
3. Charge threshold haptic feedback (phone vibrates at 25/50/ALL IN)

### WON'T-HAVE (explicit)
Real-time multiplayer, 4-player mode, matchmaking, candlestick charts, ranked/Elo, progression/XP, battle pass, cultural skins, IAP, social features, replay, spectator, leaderboard, multiple bot difficulties, responsible gaming suite (no real money), localization, analytics, account system, cloud save, anti-cheat, tournaments, preset play size buttons (replaced by hold-to-charge), round-based mode

---

## Phase 3: User Story Mapping + Player Journey

### Player Journey
```
OPEN APP → TUTORIAL (first time) → TAP PLAY → 3-MIN MATCH → THE REVEAL → PLAY AGAIN or EXIT
```

### Vertical Slices

**Slice 1 (Week 1-2): Core loop playable**
- Continuous chart renders and animates
- Two-thumb zones work (hold to charge, release to enter)
- Open play shows on chart with live P&L
- Tap to close works
- Bot enters/exits plays with variable timing
- Opponent actions visible (entered, holding, closed — no direction/bankroll)
- 3-min timer
- Match end: bankrolls revealed, winner shown

**Slice 2 (Week 3): Tutorial + juice**
- 3-round tutorial for continuous model
- Charge haptic feedback
- Screen shake on big close
- Coin burst animation
- Entry/close sound effects
- Timer urgency in final 30s
- Player Style Badge on result screen

**Slice 3 (Week 4): Polish + test**
- Playtest with 5-10 people
- Bug fixes from testing
- Edge cases (zero bankroll, close at exact match end)
- Performance pass
- Local persistence (win/loss count)

### User Stories (10)

| ID | Story | Done When |
|----|-------|-----------|
| US-01 | New player learns via 3-round tutorial | Understands hold-to-charge, direction, and tap-to-close in <2 min |
| US-02 | Player starts match in <5 seconds | Home → chart running in ≤5s |
| US-03 | Player holds UP/DOWN zone to charge play size | Size grows visually (10→25→50→ALL IN), haptic at thresholds |
| US-04 | Player releases to enter a play at current price | Entry marker appears on chart, live P&L starts ticking |
| US-05 | Player watches their own P&L in real-time | +/- counter updates as chart moves, green/red color |
| US-06 | Player taps to close and settle coins | Bankroll updates, entry cleared, zones reactivate |
| US-07 | Player sees opponent actions (not direction/P&L) | "Bot entered 10% play", "Bot holding", "Bot closed" |
| US-08 | Bot feels like a real opponent | Variable timing, variable sizing, realistic entry/exit patterns |
| US-09 | Match ends after 3 min with bankroll reveal | Both bankrolls revealed, winner announced, stats + Style Badge |
| US-10 | Player immediately plays again | "Play Again" → new match in ≤3s |

### Player Style Badge
```
                   High Accuracy    Low Accuracy
High Avg Play      Shark            Degen
Low Avg Play       Grinder          Turtle
```
Accuracy = % of plays closed in profit. Avg Play = average play size as % of bankroll.

---

## Phase 3.5: Excitement & Tension Overhaul

> **Problem:** The game is mechanically correct but emotionally flat. Playtesting shows the core loop doesn't produce heart-pumping moments. The chart is too smooth, audio is placeholder, the bot is invisible, and closing is risk-free. This phase addresses **why a player's heart should be racing**.

### Root Causes

| Problem | Why It Kills Excitement |
|---------|------------------------|
| Chart is a gentle random walk | Mean reversion + low noise = predictable wobble. No sudden spikes or crashes. No "oh shit" moments. |
| Audio is placeholder dev tones | Sound is ~50% of what makes gambling/trading apps addictive. The game is emotionally mute. |
| Bot is a text status line | "Bot: playing 25%..." is invisible. No psychological pressure from the opponent. |
| Close is instant and risk-free | Tap = instant execution at exact price. Zero uncertainty = zero tension in the close itself. |
| 60s matches are too short | Only 2-4 plays per match. No comeback arc, no momentum shift, no mid-game crisis. Original 180s spec was correct. |
| P&L numbers just... change | No visual amplification. Numbers update but don't create visceral impact. |

### Fixes — Tier 1 (Highest Impact, Do First)

**T1-1. Volatility Events in Chart Generator**
Every 15-30 seconds (randomized), the chart enters a "burst" — 2-3 seconds where noise multiplies 3-5x. Price suddenly spikes or crashes. Creates the moments where open plays swing wildly.

| Parameter | Normal | Burst |
|-----------|--------|-------|
| Price movement per tick | ±0.5% | ±2-3% |
| Duration | — | 4-6 ticks (2-3 seconds) |
| Frequency | — | Every 15-30s (randomized) |
| Predictability | — | No visual warning. Sudden onset. |

Implementation: Add a `volatilityMultiplier` to `ChartGenerator`. A hidden timer triggers bursts. Multiplier ramps from 1x → 4x → 1x over the burst duration.

**T1-2. Audio Overhaul — The Emotional Backbone**

Sound design is not "juice" — it IS the excitement. Every state needs a soundscape:

| State | Sound | Effect |
|-------|-------|--------|
| Play open (idle P&L) | Low heartbeat/pulse loop | Gets faster as |P&L| grows. Louder = bigger exposure. Constant tension reminder. |
| Chart burst event | Rising whoosh/tension drone | Alerts player something volatile is happening — act or brace. |
| Final 10 seconds | Countdown beeps (tick... tick... tick) | Urgency beyond just red text. Audio pressure to decide NOW. |
| Bot enters big play (>30%) | Deep bass thud / dramatic hit | The opponent just got aggressive — psychological pressure. |
| Bot closes big win | Brief negative sting | Opponent scored. You need to respond. |
| Big loss close (>15% bankroll) | Gut-punch low tone | Should sting. Current close_loss is too gentle. |
| All-in charge (holding at 100%) | Sustained high-tension drone | Everything is on the line. Audio reflects the stakes. |
| Match-end auto-close | "TIME!" slam effect | Getting caught with an open play should feel like you ran out of time, not a clean exit. |

**T1-3. Restore 180-Second Matches**

Change `MATCH_DURATION_S` back to 180. 60s only allows 2-4 plays — not enough for:
- Early cautious plays (feeling out the chart)
- Mid-game momentum shift ("I'm down 3000, do I go all-in?")
- Comeback arcs
- Final 30s panic with real stakes
- A proper story with beginning/middle/end

### Fixes — Tier 2 (Amplifiers)

**T2-1. Bot Drama Notifications**

When bot enters a big play (>30%): flash screen edges briefly, show larger animated notification with impact sound. Not just a text line — make it feel like the opponent just made a bold move.

When bot closes a big win: briefly show `"Bot: +1,850"` with a screen tint. The opponent just scored and you need to respond.

**T2-2. P&L Visual Amplification**

| Trigger | Visual Effect |
|---------|---------------|
| P&L crosses ±500, ±1000, ±2000 | Number pulses/scales up briefly |
| P&L swinging fast (>100/s) | Slight text shake |
| |P&L| > 20% of bankroll | P&L text physically grows larger |
| Play card overall | Subtle glow (green/red) matching P&L sign, intensity scales with magnitude |

**T2-3. Close Slippage (200-500ms execution delay)**

When player taps "CLOSE", add a 200-500ms delay where the price keeps moving before execution. This tiny window of uncertainty is where tension lives:
- Tap close at +500, executes at +430 or +580
- Now closing itself is a micro-skill (timing matters)
- Creates "almost had it" and "lucky close" moments
- Display: button shows "CLOSING..." during the delay with a brief progress flash

**T2-4. Comeback/Deficit Awareness**

Subtle ambient indicator of match momentum without revealing exact bot bankroll:
- Screen edge ambient glow: faint green tint if your plays are trending well, faint red if not
- Based on your own play history this match (win rate + net P&L), NOT bot's actual bankroll
- Creates ambient stress: "I think I'm behind, should I push harder?"

### Fixes — Tier 3 (Polish)

**T3-1. All-In Terror Mode**

When player holds charge to 100%:
- Screen edges darken (vignette effect)
- Heartbeat sound becomes prominent and fast
- Brief camera zoom toward the chart (subtle 5% scale)
- The resulting play card pulses with intensity
- Everything feels HEAVY — this is the moment of maximum commitment

**T3-2. Streak Heat**

After 2+ profitable closes in a row:
- Charge bar gains a subtle fire/glow overlay
- Optional: streak counter appears ("🔥 x3")
- Creates "I'm on a streak, should I push harder?" — the gambler's dilemma
- Resets on any losing close

**T3-3. Match-End Auto-Close Punishment**

If player has an open play at T=0:
- Different sound: a "TIME!" slam, not the normal close sound
- Auto-close text: "FORCED CLOSE" instead of normal close animation
- Brief red flash overlay
- Should feel like you got caught — not a clean exit
- Incentivizes active play management over "set and forget"

### Implementation Priority

```
Week 3.5 (3-4 days):
Day 1: T1-3 (restore 180s) + T1-1 (volatility events in chart generator)
Day 2: T1-2 (audio overhaul — heartbeat, countdown, bot stings)
Day 3: T2-1 (bot drama) + T2-2 (P&L amplification) + T2-3 (close slippage)
Day 4: T2-4 (deficit glow) + T3-1 (all-in terror) + T3-2 (streak heat) + T3-3 (forced close)
```

### Success Criteria for Phase 3.5

1. **Playtesters say "oh shit" at least once per match** — volatility events creating surprise moments
2. **Players hesitate before pressing close** — slippage delay adds real tension to exit decisions
3. **Players react to bot notifications** — opponent feels like a threat, not a background process
4. **Audio removed = game feels hollow** — sound is carrying emotional weight, not decorative
5. **Players report "one more match" impulse** — the 180s arc creates satisfying story beats
6. **All-in plays feel different from 10% plays** — stakes escalation is viscerally communicated

### Kill Criteria

- If slippage feels unfair (>50% complaints) → reduce delay to 100-200ms or make it visual-only (show price moving but execute at tap price)
- If volatility events feel random/punishing → add a 0.5s visual warning (chart line briefly brightens before burst)
- If audio is annoying rather than tense → reduce volume, remove heartbeat loop, keep only event-based stings

---

## Phase 4: Adaptive AI — Keep Every Match Winnable

> **Goal:** No player should get crushed 3 times in a row, and no player should coast to easy wins. Every match should feel competitive — close enough to be tense, uncertain enough to be exciting. All rule-based, zero LLM, runs locally on the game ticker.

### A. Dynamic Difficulty Adjustment (DDA) — The Bot Adapts

A `difficultyModifier` (0.0 to 1.0) controls how hard the bot plays. It adjusts **between matches** based on the player's recent results, stored in `localStorage`.

**Inputs (tracked per session):**

| Metric | Stored Where | Purpose |
|--------|-------------|---------|
| Last 5 match results (W/L) | `localStorage` | Detect win/loss streaks |
| Last 5 margin of victory (%) | `localStorage` | Detect blowouts vs close matches |
| Total matches played | `localStorage` | First-match detection |

**Difficulty Modifier Mapping:**

| Player State | `difficultyModifier` | Bot Behavior Changes |
|-------------|---------------------|---------------------|
| First match ever (`matchCount === 0`) | 0.30 | Bot plays poorly — enters against trends, holds too long, small sizes. Player should win. |
| 3+ loss streak | 0.35 | Bot makes "mistakes" — 1-2 bad entries per match, slower reaction to TP/SL |
| 2 loss streak | 0.45 | Bot slightly weaker — accuracy drops, sizing more conservative |
| Balanced (mixed W/L) | 0.55 | Default behavior — current bot settings |
| 2 win streak | 0.65 | Bot plays tighter — higher trend-follow rate, better TP timing |
| 3+ win streak | 0.75 | Bot plays strong — accuracy up, sizes more aggressively, faster entries |
| Player won last 3 by >30% margin | 0.80 | Bot plays near-optimally — pushes player to their limit |

**What the modifier adjusts (applied to `BotPersonality` at match start):**

```
trendFollowRate  = personality.trendFollowRate * (0.5 + difficultyModifier)
                   // 0.30 mod → 0.65x base rate (worse reads)
                   // 0.75 mod → 1.25x base rate (better reads, capped at 0.95)

takeProfitMax    = personality.takeProfitMax * (1.5 - difficultyModifier)
                   // 0.30 mod → 1.2x (holds winners too long, gives back profit)
                   // 0.75 mod → 0.75x (takes profit faster, more efficient)

cutLossMax       = personality.cutLossMax * (0.5 + difficultyModifier)
                   // 0.30 mod → 0.8x (cuts loss too early, misses recoveries)
                   // 0.75 mod → 1.25x (holds losers longer, but also has better entries)

sizingWeights    = shifted toward smaller sizes at low modifier, larger at high
```

**Implementation:**

1. New file: `src/game/difficulty-manager.ts` — pure logic, no PixiJS
   - `calculateDifficulty(matchHistory: MatchResult[]): number` — returns 0.0-1.0
   - `applyDifficulty(personality: BotPersonality, modifier: number): BotPersonality` — returns adjusted personality
2. New file: `src/game/match-history.ts` — localStorage read/write for match results
   - `saveMatchResult(result: MatchResult): void`
   - `getRecentResults(count: number): MatchResult[]`
3. In `GameplayScreen` constructor: read history → calculate modifier → apply to bot personality before match starts

**The player must never know.** No UI indicator. No "easy mode" label. The bot just plays differently.

### B. Flow State Chart — Readability Windows

The chart generator currently produces uniform randomness. This creates a flat experience — every moment feels the same. Real markets (and good games) have **rhythm**: periods of clarity followed by chaos.

**Chart Pacing Structure (for a 180s match):**

```
0:00 - 0:30   WARM-UP     Low volatility, mild trends
                           Player orients, makes first cautious play
                           signalStrength: 0.6 (readable)

0:30 - 1:00   OPPORTUNITY  Clear trend emerges (sustained direction)
                           Player CAN read this if paying attention
                           signalStrength: 0.8 (very readable)

1:00 - 1:30   CHAOS        Choppy, reversals, hard to read
                           Tests patience — entering here is risky
                           signalStrength: 0.3 (noisy)

1:30 - 2:00   OPPORTUNITY  Another clear trend (different direction)
                           Second chance for players who missed first
                           signalStrength: 0.8

2:00 - 2:30   VOLATILITY   Burst events + noise
                           Drama — big swings either way
                           signalStrength: 0.4 (volatile but directional)

2:30 - 3:00   CLIMAX       Signal → burst → signal → end
                           Final chances, urgency, big moves
                           signalStrength: 0.7 → 0.5 → 0.7
```

**What `signalStrength` controls:**

| Parameter | High Signal (0.8) | Low Signal (0.3) |
|-----------|-------------------|-------------------|
| Momentum decay | 0.98 (trends persist) | 0.85 (trends die fast) |
| Mean reversion | 0.001 (weak pull) | 0.004 (strong pull, chops back) |
| Noise multiplier | 0.3 (low noise) | 0.8 (high noise) |
| Trend direction | Sustained for 15-20s | Reverses every 3-5s |

**DDA integration:** When player is on a loss streak, shift the pacing to have **more opportunity windows and fewer chaos windows**:

| Player State | Pacing Adjustment |
|-------------|-------------------|
| Losing streak (3+) | Opportunity windows: 40% of match (up from 30%) |
| Balanced | Default pacing (30% opportunity, 30% chaos, 40% transition) |
| Winning streak (3+) | Chaos windows: 40% of match (up from 30%) — harder to read |

**Implementation:**

1. New file: `src/game/chart-pacer.ts` — pure logic
   - `ChartPacer` class with `getSignalStrength(matchTimeMs: number, difficultyModifier: number): number`
   - Returns 0.0-1.0 signal strength for current moment
   - Internally tracks pacing phases with randomized transitions (±3s jitter on boundaries)
2. Modify `ChartGenerator.generatePoint()` to accept `signalStrength` parameter
   - `momentum = momentum * (0.85 + signalStrength * 0.13)` — higher signal = more persistent trends
   - `meanReversion *= (1.5 - signalStrength)` — higher signal = weaker mean reversion
   - `noiseMultiplier = 0.3 + (1 - signalStrength) * 0.5` — higher signal = less noise
3. In `GameplayScreen` update loop: `chartPacer.getSignalStrength(matchTime, difficulty)` → pass to chart generator

### C. Rubber-Band Volatility — Comebacks Are Always Possible

When one side is dominating (bankroll gap > 40%), trigger increased volatility to create **forced uncertainty**. The losing side gets a chance to recover. The winning side feels their lead is fragile.

**Trigger Conditions:**

| Bankroll Gap | Volatility Multiplier | Effect |
|-------------|----------------------|--------|
| < 20% | 1.0x (normal) | Close match, no intervention needed |
| 20-40% | 1.3x | Slightly more volatile — small swings |
| 40-60% | 1.8x | Noticeable volatility — "anything can happen" |
| > 60% | 2.5x | Maximum drama — big moves create comeback potential |

**What the multiplier affects:**
- `noise` in `ChartGenerator.generatePoint()` is multiplied by this value
- Creates bigger price swings → open plays move faster → bigger wins AND losses
- Does NOT favor either player — both benefit/suffer equally from the volatility
- The leading player's existing position is just as likely to lose value as gain

**Why this works without being unfair:**
- It doesn't change direction or cheat the price
- It amplifies variance — which mathematically benefits the trailing player
- High variance = higher chance of extreme outcomes = higher chance of comeback
- The leading player can still win — they just can't coast

**Cooldown:** After a rubber-band burst, 15-second cooldown before the next check. Prevents constant volatility spam.

**Implementation:**

1. New file: `src/game/rubber-band.ts` — pure logic
   - `calculateRubberBand(playerBankroll: number, botBankroll: number): number` — returns volatility multiplier (1.0-2.5)
   - Includes cooldown tracking (`lastTriggerMs`, `COOLDOWN_MS = 15000`)
2. In `GameplayScreen` update loop: check bankroll gap every 2 seconds → get multiplier → pass to chart generator alongside `signalStrength`
3. Modify `ChartGenerator.generatePoint()` to also accept `volatilityMultiplier`:
   - `const change = (momentum + meanReversion + noise * 0.5) * volatilityMultiplier`

### Combined System Architecture

```
localStorage → DifficultyManager → difficultyModifier (0.0-1.0)
                    │
                    ├──→ BotPersonality adjustments (A)
                    │         ↓
                    │    BotAI.update() — bot plays harder/easier
                    │
                    └──→ ChartPacer (B)
                              ↓
                         signalStrength (0.0-1.0)
                              ↓
                    ChartGenerator.generatePoint(signalStrength, volatilityMultiplier)
                              ↑
                    RubberBand (C)
                         ↑
                    playerBankroll vs botBankroll gap
```

All three systems feed into existing components. No new screens, no new UI. Pure logic layer additions.

### New Files

| File | Type | Lines (est.) | Tests Required |
|------|------|-------------|----------------|
| `src/game/difficulty-manager.ts` | Logic | ~80 | Yes — test modifier output for various match histories |
| `src/game/match-history.ts` | Logic + localStorage | ~50 | Yes — test save/load, edge cases (empty history, >5 entries) |
| `src/game/chart-pacer.ts` | Logic | ~100 | Yes — test signal strength at various match times and difficulty levels |
| `src/game/rubber-band.ts` | Logic | ~40 | Yes — test multiplier output for various bankroll gaps, cooldown |

### Modified Files

| File | Change |
|------|--------|
| `src/game/chart-generator.ts` | `generatePoint()` accepts `signalStrength` + `volatilityMultiplier` params |
| `src/game/config.ts` | Add `DIFFICULTY_CONFIG` and `CHART_PACING` constants |
| `src/screens/gameplay-screen.ts` | Wire up DifficultyManager, ChartPacer, RubberBand in constructor and update loop |

### D. Realistic Chart Patterns — Price Memory & Market Structure

The current chart generator is a memoryless random walk — it doesn't "remember" previous price levels. Real markets produce recognizable patterns (triangles, double tops, SFP, head & shoulders) because of two mechanics: **price memory** (support/resistance) and **liquidity** (stop hunts). Adding these makes the chart reward trading knowledge without requiring it.

#### D1. Dynamic Support/Resistance (Price Memory)

Track **swing highs** (local peaks) and **swing lows** (local troughs) as the chart generates. These become levels the chart "respects."

When price approaches a known S/R level:

| Outcome | Probability | What Happens | Pattern Created |
|---------|-------------|-------------|-----------------|
| Bounce | 60% | Price reverses at the level | Double top/bottom, triangle, range |
| Breakout | 25% | Price pushes through with momentum | Breakout continuation |
| SFP (Swing Failure Pattern) | 15% | Price pierces through, grabs liquidity, then reverses sharply | Fake-out — the most satisfying pattern to trade |

Patterns emerge **organically** from this single mechanic — no pre-drawn shapes injected:

| Pattern | How It Emerges |
|---------|---------------|
| Double top/bottom | Price hits same swing high/low twice, bounces both times |
| Ascending triangle | Higher lows + same resistance (bounces repeatedly) |
| Descending triangle | Lower highs + same support (bounces repeatedly) |
| Symmetrical triangle | Both S and R converging (higher lows + lower highs) |
| Channel | Price bounces between parallel S/R levels |
| Head & shoulders | Three swing highs where middle is highest, neckline as support |

**Implementation:**
- Track last 5-8 swing highs and 5-8 swing lows
- Swing detection: price changed direction by >0.5% from the extreme
- When price is within 0.3% of a known level, apply S/R logic (bounce/breakout/SFP probabilities)
- S/R levels decay after 60s or 3 touches (levels don't persist forever)

#### D2. Liquidity Pools & SFP Mechanics

Above each swing high (+0.3-0.5% beyond), place an invisible "liquidity zone." Same below swing lows.

```
Price enters liquidity zone above swing high:
  → SFP (40%): wick above, grab stops, reverse DOWN sharply
  → Breakout (60%): push through, liquidity fuels continuation UP

Price enters liquidity zone below swing low:
  → SFP (40%): wick below, grab stops, reverse UP sharply
  → Breakout (60%): push through, continuation DOWN
```

SFP reversal speed: 2-3x normal momentum for 3-5 ticks (the "snap back" feels violent and real).

**DDA integration:** `difficultyModifier` adjusts SFP vs breakout ratio:

| Player State | SFP Rate | Effect |
|-------------|----------|--------|
| Loss streak (easy) | 50% SFP | More fake-outs = more clear reversal entries for the player |
| Balanced | 40% SFP | Default |
| Win streak (hard) | 25% SFP | More breakouts = harder to fade, patterns less reliable |

#### D3. Market Structure (Trend State Machine)

The chart tracks its own trend via higher highs / lower lows:

```
UPTREND:     HH + HL pattern. Momentum bias slightly positive.
             Lasts 20-40s. Player can ride the trend.

DOWNTREND:   LH + LL pattern. Momentum bias slightly negative.
             Lasts 20-40s. Player can ride the trend.

RANGING:     Swing highs and lows stay within a band.
             No clear direction. Tests patience.
             Lasts 15-30s.

TRANSITION:  Break of Structure (BOS) just happened.
             Old uptrend made a Lower Low → structure broke.
             High volatility, new trend forming.
             Lasts 5-10s. This is where Phase 3.5 volatility bursts trigger.
```

**Break of Structure (BOS):** In an uptrend, if price makes a **lower low** (breaks below previous swing low), that's a BOS. Triggers TRANSITION state → volatility burst → new trend or range forms.

This gives each match a **narrative arc**: trends start, persist, break, and reform. Skilled players read the structure. Beginners just see "line going up/down."

**Integration with Phase 4B (Chart Pacer):** The pacer's `signalStrength` now controls how clean the structure is:
- High signal (opportunity window) → clean trends with clear HH/HL, easy to read
- Low signal (chaos window) → structure breaks frequently, fakeouts, hard to read

#### D4. Volatility Clustering

Real markets have volatility clustering — big moves follow big moves, calm follows calm. This creates the compression → expansion cycle that makes triangles resolve into breakouts.

```typescript
// Simple GARCH-like clustering
volatility = volatility * 0.93 + abs(lastPriceChange) * 0.07
noise *= volatility
```

- **Compression phase:** Volatility decays → price range narrows → triangle forms
- **Expansion phase:** A breakout or BOS triggers large move → volatility spikes → big candles
- Natural cycle: compress (10-20s) → expand (5-10s) → compress again

#### D5. What This Creates for Player Skill Depth

| Player Level | What They See | How They Trade | Win Rate |
|-------------|---------------|----------------|----------|
| Beginner | "Line going up" | Press UP on uptrend, press DOWN on downtrend | ~45-50% |
| Intermediate | "Price bounced here twice before" | Trade S/R bounces, better entry timing | ~55-60% |
| Advanced | "SFP — price faked above resistance and reversed" | Fade the fake-out, trade reversals | ~60-65% |
| Expert | "Uptrend BOS, price retesting broken support as resistance" | Read market structure, optimal entries + exits | ~65-70% |

The chart rewards knowledge without requiring it — beginners can still trade direction, but skilled players extract more edge.

#### Implementation

**New files:**

| File | Purpose | Lines (est.) | Tests Required |
|------|---------|-------------|----------------|
| `src/game/price-levels.ts` | Track swing highs/lows, S/R levels, liquidity zones, bounce/breakout/SFP logic | ~150 | Yes — test level detection, bounce/break probabilities with seeded PRNG |
| `src/game/market-structure.ts` | Trend state machine (uptrend/downtrend/range/transition), BOS detection | ~100 | Yes — test structure breaks, trend transitions with known price sequences |

**Modified files:**

| File | Change |
|------|--------|
| `src/game/chart-generator.ts` | Replace pure random walk with S/R-aware generation. `generatePoint()` consults `PriceLevels` for bounce/break logic and `MarketStructure` for momentum bias |
| `src/game/config.ts` | Add `MARKET_STRUCTURE_CONFIG` (S/R decay time, swing threshold, SFP ratio, trend duration ranges, volatility clustering params) |
| `src/game/difficulty-manager.ts` | Add SFP ratio adjustment based on `difficultyModifier` |
| `src/game/chart-pacer.ts` | `signalStrength` now also controls structure clarity (clean trends vs noisy chop) |

### Combined System Architecture (Updated)

```
localStorage → DifficultyManager → difficultyModifier (0.0-1.0)
                    │
                    ├──→ BotPersonality adjustments (A)
                    │         ↓
                    │    BotAI.update() — bot plays harder/easier
                    │
                    ├──→ ChartPacer (B)
                    │         ↓
                    │    signalStrength (0.0-1.0)
                    │         ↓
                    │    Controls: pattern clarity, trend cleanliness
                    │
                    └──→ SFP ratio adjustment (D2)
                              ↓
                    ChartGenerator.generatePoint(signalStrength, volatilityMultiplier)
                         ├── PriceLevels: S/R bounce/break/SFP logic (D1, D2)
                         ├── MarketStructure: trend state + BOS detection (D3)
                         ├── Volatility clustering (D4)
                         └── RubberBand multiplier (C)
                              ↑
                    playerBankroll vs botBankroll gap
```

### New Files (Full Phase 4 Summary)

| File | Type | Lines (est.) | Tests Required |
|------|------|-------------|----------------|
| `src/game/difficulty-manager.ts` | Logic | ~100 | Yes |
| `src/game/match-history.ts` | Logic + localStorage | ~50 | Yes |
| `src/game/chart-pacer.ts` | Logic | ~100 | Yes |
| `src/game/rubber-band.ts` | Logic | ~40 | Yes |
| `src/game/price-levels.ts` | Logic | ~150 | Yes |
| `src/game/market-structure.ts` | Logic | ~100 | Yes |

### Modified Files (Full Phase 4 Summary)

| File | Change |
|------|--------|
| `src/game/chart-generator.ts` | Accept `signalStrength` + `volatilityMultiplier`, integrate PriceLevels + MarketStructure |
| `src/game/config.ts` | Add `DIFFICULTY_CONFIG`, `CHART_PACING`, `MARKET_STRUCTURE_CONFIG` |
| `src/screens/gameplay-screen.ts` | Wire up all systems in constructor and update loop |

### Success Criteria

1. **No player loses 4+ matches in a row** — DDA should intervene by match 3
2. **No player wins 5+ matches without a close game** — bot tightens on win streaks
3. **First match is a win for >80% of new players** — first impression = "I'm good at this"
4. **Comeback happens in >20% of matches where gap exceeds 40%** — rubber-band creates drama
5. **Players don't notice the adaptive systems** — if asked "was the bot easier?", answer should be "no, I just played better"
6. **Recognizable patterns appear 3-5 times per match** — double tops, triangles, SFPs visible in chart replays
7. **Skilled players win more than beginners** — pattern knowledge translates to higher win rate (not capped by DDA)
8. **Players say "I saw that pattern coming"** — chart rewards reading, not just guessing

### Kill Criteria

- If DDA feels patronizing (players notice bot is "letting them win") → reduce adjustment range to 0.45-0.65 (subtle)
- If chart pacing feels scripted → increase jitter on phase boundaries to ±8s, randomize phase order
- If rubber-band feels unfair to leading player (>30% complaints) → cap multiplier at 1.8x instead of 2.5x
- If S/R levels feel "magnetic" or artificial → reduce bounce probability to 45%, increase swing threshold
- If SFPs feel predictable → randomize the liquidity zone width (0.2-0.8% beyond level)
- If patterns are too clean/obvious → increase noise floor, reduce trend duration

---

## Phase 5: Low-Fidelity Wireframes

### Screen 1: Home
```
+-----------------------------+
|                              |
|          SCALPR              |
|          ======              |
|                              |
|   +-----------------------+  |
|   |      PLAY vs BOT      |  |
|   +-----------------------+  |
|                              |
|   +-----------------------+  |
|   |      TUTORIAL         |  |
|   +-----------------------+  |
|                              |
|      Wins: 12 | Games: 23   |
|                          [S] |
+-----------------------------+
```

### Screen 2: Gameplay — Idle (no open play)
```
+-----------------------------+
| T 2:42       You: 11,200    |
+---------+-------------------+
| Bot: watching...   [-] 2x [+]|
|                              |
|        /\      /\            |
|   /\  /  \    /  \           |
|~~/  \/    \  /    \  *      |
|             \/      \/       |
|                              |
|                              |
+-------------+----------------+
|             |                |
|  v DOWN     |    ^ UP        |
|             |                |
|  HOLD to    |  HOLD to       |
|  charge     |  charge        |
|             |                |
+-------------+----------------+
```

### Screen 2b: Gameplay — Charging (holding UP zone)
```
+-----------------------------+
| T 2:38       You: 11,200    |
+---------+-------------------+
| Bot: watching...            |
|                              |
|   (chart keeps moving)       |
|                     *        |
|                              |
|     Charging: 2,800 (25%)    |
|     ########..........       |
+-------------+----------------+
|             |################|
|  v DOWN     |#  ^ UP    ##|
|             |#  25%     ##|
|             |# RELEASE TO #|
|             |# LOCK IN   #|
|             |################|
+-------------+----------------+
```

### Screen 2c: Gameplay — Play Open
```
+-----------------------------+
| T 2:21       You: 11,200    |
+---------+-------------------+
| Bot: playing 10%...         |
|                              |
|        /\      /\    /       |
|   /\  /  \    /  \  / *     |
|~~/  \/    \  /    \/        |
|                ^ 142.30      |
|         (your entry marker)  |
|                              |
| +---------------------------+|
| | YOUR PLAY: UP  +180       ||
| | Entry: 142.30             ||
| | Playing: 2,800 (25%)      ||
| +---------------------------+|
+-----------------------------+
|                              |
|       TAP TO CLOSE           |
|       Take profit: +180     |
|                              |
+-----------------------------+
```

### Screen 3: Match Result (The Reveal)
```
+-----------------------------+
|                              |
|       === TIME'S UP ===     |
|                              |
|  You:  14,320                |
|  ##########################  |
|  Bot:   8,800                |
|  ##############............  |
|                              |
|       YOU WIN!               |
|                              |
|    Style:  SHARK             |
|                              |
|  +----------+--------------+ |
|  | Plays    |  12          | |
|  | Wins     |  8 (67%)     | |
|  | Avg Play |  28%         | |
|  | Best Win |  +3,500      | |
|  | Worst    |  -1,200      | |
|  | Avg Hold |  18s         | |
|  +----------+--------------+ |
|                              |
|  +-----------------------+   |
|  |     PLAY AGAIN        |   |
|  +-----------------------+   |
|         [ Home ]             |
+-----------------------------+
```

---

## Phase 6: MVP Spec (GDD/PRD Hybrid)

### Simulated Chart Engine (Continuous)
- Generate chart data in real-time (not pre-generated segments)
- Smooth line, new data point every ~0.5-1 second
- Varied patterns: trends, choppy, breakouts, reversals
- Difficulty mix: some readable setups, some noise
- No predictable cycle — chart should feel organic
- Price range: arbitrary units (no real currency needed)

### Chart Zoom (3 Levels) — Phase 4.5

> **Deferred to Phase 4.5.** Zoom is more valuable after Phase 4 adds S/R levels and market structure patterns visible on the chart.

Two small buttons (+/-) positioned at the top-right corner of the chart area. Tapping cycles through 3 zoom levels. Default is Normal.

| Level | Name | Visible Points | Time Window | Use Case |
|-------|------|---------------|-------------|----------|
| 1 | Close-up | ~40 points | ~20s | Entry/exit timing, watching P&L tick precisely |
| 2 | Normal (default) | ~70 points | ~35s | Standard gameplay, immediate context |
| 3 | Wide | ~140 points | ~70s | Reading S/R levels, spotting patterns (triangles, H&S), seeing market structure |

**UI Details:**
- Buttons: small `[+]` `[-]` icons, top-right of chart area, 32x32px tap targets
- Current level label between buttons: `1x` / `2x` / `3x`
- Transition: instant (no animation needed — just change visible point count)
- Chart scales Y-axis to fit visible data range at each zoom level
- Entry markers and S/R level indicators scale with zoom
- Buttons available in all play states (IDLE, CHARGING, PLAY_OPEN)
- Does NOT affect chart generation — only the viewport

**Implementation:**
- Add `zoomLevel: 1 | 2 | 3` to chart renderer state
- `VISIBLE_POINTS = [40, 70, 140]` indexed by zoom level
- Modify chart renderer to read `VISIBLE_POINTS[zoomLevel]` instead of hardcoded 70
- Y-axis auto-scales to min/max of visible price range (with 5% padding)
- Two `BorderedButton` instances for +/- positioned in chart UI layer

### Bot AI (Continuous Model)
- Bot watches chart and enters plays with variable timing
- Average 5-10 plays per 3-minute match (similar to human pace)
- Play size: mostly 10-30%, occasionally 50%+
- Hold duration: variable (5-30 seconds typically)
- Accuracy: ~55-60% of plays closed in profit
- Patterns: sometimes enters quickly after closing, sometimes waits 20-30s
- Reacts to chart: more likely to enter on clear trend, less on chop
- Exit logic: takes profit at +15-25% of play, cuts loss at -15-20%
- 1-3 second delay before any action (feels human)

### Game Economy (MVP)

| Parameter | Value |
|-----------|-------|
| Starting bankroll | 10,000 coins each |
| Match duration | 3 minutes |
| Play minimum | 1% of current bankroll |
| Play maximum | 100% (all-in) |
| Win/loss | Price movement x play size (proportional to direction correctness) |
| Charge speed | ~2 seconds to reach ALL IN from 0 |
| Charge thresholds | 10% -> 25% -> 50% -> ALL IN |
| Max open plays | 1 at a time |
| Zero bankroll | Player can't enter new plays, must wait for match end |

### Match Flow
1. Pre-match: "You vs Bot" — tap Start
2. Chart begins running immediately
3. Both players watch and enter/exit plays freely for 3 minutes
4. Timer visible at all times
5. Final 30 seconds: visual urgency (timer color shift)
6. At 0:00: all open plays auto-close at current price
7. THE REVEAL: both bankrolls shown simultaneously
8. Winner announced + stats + Player Style Badge
9. Play Again or Home

### Edge Cases
- **Zero bankroll mid-match:** Player can't enter new plays. Must watch opponent play out remaining time. They lose when match ends.
- **Both players at 10,000:** Tie broken by total profit from winning plays, then number of plays, then coin flip.
- **Open play at match end:** Auto-closed at final price. Counts toward final bankroll.
- **Player doesn't play at all:** Stays at 10,000. If opponent also doesn't play, tie.

---

## Phase 7: Build Plan (5 Weeks)

### Week 1: Chart Engine + Two-Thumb Core
- Set up PixiJS v8 + Vite + TypeScript project (GSAP for tweens, Howler.js for audio)
- Build continuous chart generator + line renderer
- Build two-thumb zone UI (UP/DOWN)
- Build hold-to-charge mechanic (visual fill bar, threshold indicators)
- Build release-to-enter (place entry marker on chart, start tracking P&L)
- Build live P&L display (ticking counter, green/red)
- **Deliverable:** Can hold, charge, enter, and see live P&L on continuous chart.

### Week 2: Close Mechanic + Bot + Match Loop
- Build TAP TO CLOSE (settle coins, clear play, reactivate zones)
- Build bot AI (entry timing, sizing, hold duration, exit logic)
- Build opponent action display ("Bot entered 10%", "Bot holding", "Bot closed")
- Build 3-minute match timer
- Build match end: auto-close open plays → bankroll reveal → winner
- Build match result screen (stats + Player Style Badge)
- Build home screen + pre-match → match → result → home loop
- **Deliverable:** Full 3-minute match playable against bot.

### Week 3: Tutorial + Juice
- Build 3-round tutorial (hold to charge → enter → close → free play)
- Add charge haptic feedback (vibrate at 25/50/ALL IN)
- Add entry/close sound effects
- Add coin burst on profitable close
- Add screen shake on big win
- Add timer urgency in final 30s
- Polish chart animation (smooth curves)
- **Deliverable:** Tutorial works. Game feels good. Core juice in place.

### Week 3.5: Excitement & Tension Pass (3-4 days)
- Restore match duration to 180 seconds
- Add volatility burst events to chart generator (3-5x noise every 15-30s)
- Audio overhaul: heartbeat loop during open plays, countdown beeps final 10s, bot drama stings, all-in tension drone
- Bot drama notifications (visual + audio impact on big plays/closes)
- P&L visual amplification (pulse on milestones, scale with magnitude)
- Close slippage delay (200-500ms execution window)
- Deficit awareness ambient glow
- All-in terror mode (vignette, zoom, heavy audio)
- Streak heat visual (fire overlay on charge bar after 2+ wins)
- Match-end forced close punishment (different sound/visual for auto-close)
- **Deliverable:** Match feels tense. Players say "oh shit" at least once. Hearts pump.

### Week 4: Adaptive AI + Chart Patterns (5-6 days)
- Build `difficulty-manager.ts` — calculate modifier from match history (localStorage)
- Build `match-history.ts` — save/load recent match results
- Build `chart-pacer.ts` — signal strength pacing phases with DDA integration
- Build `rubber-band.ts` — volatility multiplier from bankroll gap
- Build `price-levels.ts` — swing high/low tracking, S/R levels, liquidity zones, bounce/breakout/SFP logic
- Build `market-structure.ts` — trend state machine (uptrend/downtrend/range/transition), BOS detection
- Modify `chart-generator.ts` — integrate PriceLevels, MarketStructure, signalStrength, volatilityMultiplier
- Modify `gameplay-screen.ts` — wire up all systems
- Add volatility clustering (GARCH-like) to chart generator
- DDA controls SFP ratio (loss streak = more clear reversals, win streak = more fakeouts)
- Write tests for all 6 new logic files (seedable PRNG, deterministic)
- First-match scripting: `difficultyModifier = 0.30` when `matchCount === 0`
- **Deliverable:** Bot adapts to player skill. Chart has rhythm, patterns, and structure. Comebacks happen. Skilled players can read S/R, SFPs, and market structure.

### Week 5: Test + Harden
- Playtest with 5-10 people
- Key questions: Is hold-to-charge intuitive? Is exit timing fun? Does the bot feel real? **Does your heart pump?**
- Fix bugs, tune bot difficulty, tune charge speed
- **Tune excitement knobs:** volatility burst intensity, slippage delay, audio volumes
- **Tune adaptive AI:** DDA modifier range, chart pacing phase durations, rubber-band thresholds
- Edge case handling (zero bankroll, match-end auto-close)
- Performance pass
- Local persistence (win/loss count, match history for DDA)
- PWA deploy for testers (Capacitor for APK if needed)
- **Deliverable:** Polished MVP ready for wider playtesting.

---

## Phase 8: Pre-Production Checklist

- [x] Game pillars documented (4 pillars)
- [x] Core loop defined (continuous + two-thumb + player exit)
- [ ] Core loop prototyped and validated as fun
- [x] MoSCoW feature list finalized (30 MUST, 12 promoted SHOULD)
- [x] MVP screens wireframed (Home, Gameplay x3 states, Match Result)
- [x] User stories written with acceptance criteria (10 stories)
- [x] Game economy designed (10K start, 3 min, proportional win/loss)
- [x] Bot AI behavior specified (entry/exit logic)
- [x] Target platform decided (PixiJS v8 + Vite, mobile-first, PWA/Capacitor)
- [x] Success metrics defined (below)
- [x] Out-of-scope list documented
- [ ] Timeline estimated with buffer (4 weeks, should plan for 6-8)
- [ ] Playtest plan ready (5-10 people, Week 4)

### Success Criteria
1. **Do players close plays at varied times?** (If everyone closes at the same duration, exit timing isn't adding skill)
2. **Do players vary their charge sizes?** (If always same %, hold-to-charge isn't working)
3. **Do players play multiple matches?** (Avg >2 per session)
4. **Does the reveal create a reaction?** (The hidden bankroll payoff)
5. **Do players say "one more"?**

### Kill Criteria
- If >50% always charge to same size → hold-to-charge mechanic isn't intuitive
- If players never hold plays (instant close) → exit timing isn't adding value
- If nobody plays a second match → core loop isn't addictive
- If the reveal feels anticlimactic → hidden bankroll isn't worth the tradeoff

---

## v1.1 Roadmap (After MVP validates)

1. Real-time multiplayer (WebSocket, invite codes)
2. 4-player table mode
3. Multiple bot personalities (Shark, Grinder, Degen)
4. Tier 2 analytics (behavioral insights: "You play bigger when trailing")
5. Ranked tiers + season pass
6. Friend rooms + share links
7. Candlestick chart option
8. Cultural skins (发财, Wall Street, Crypto)
9. IAP (cosmetics, battle pass)
10. Round-based mode (as alternative)

---

## Related Notes
- [[Bankroll-Battle]]
- [[Bluff-Predict]]
- [[SWOT-Bankroll-Battle]]
- [[Bankroll-Battle-Simulated-Reviews]]
- [[Bankroll-Battle-Full-Simulation-Results]]
- [[Bankroll-Battle-Competitive-Landscape]]
- [[Competitive-Prediction-Game-Ideas]]
- [[MVP-Scoping-Framework-Competitive-Multiplayer-Game]]
