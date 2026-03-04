---
type: idea
status: active
industry: gaming
confidence: medium
stage: pre-production
date: 2026-03-03
tags: [project, gaming, prediction-gaming, mvp, scope, bankroll-battle, competitive, pvp]
---

# VOLTIK — MVP Scope (Continuous Chart Model)

> **Game Name:** VOLTIK (working title) | **Project Codename:** Bankroll Battle
> Following the [[MVP-Scoping-Framework-Competitive-Multiplayer-Game]] from `03-Frameworks/`

---

## Key Decisions

| Decision | Choice |
|----------|--------|
| Engine | PixiJS v8 + GSAP + Howler.js (TypeScript, Vite, WebGL, tree-shakeable ~490KB) |
| Timeline | 4 weeks |
| Chart data | Simulated (continuous generation) |
| Opponents | Bots first |
| Player count | 1v1 |
| Match format | 3 minutes, richest wins |
| Chart style | Line chart (continuous, never stops) |
| Interaction | Two-thumb zones — HOLD to charge play size, release to enter |
| Play exit | Player-controlled — TAP TO CLOSE anytime |
| Open plays | One at a time |
| Opponent visibility | Actions + play size visible. Direction + bankroll + P&L HIDDEN until match end. |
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

**3. Visible Opponents (Actions, Not Cards)**
See opponent's actions (entered, play size, holding, closed) but NOT their direction or bankroll. Like poker — see the chips, not the cards.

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

Meanwhile: see opponent entering, holding, closing (but not their direction or P&L)

3-minute match → bankrolls revealed → richest wins
```

### Skill Dimensions
- **Entry timing** — when to enter (reading chart setups)
- **Exit timing** — when to close (greed vs safety)
- **Charge timing** — hold longer = bigger play, but chart keeps moving
- **Patience** — choosing NOT to play is a skill
- **Opponent reading** — big play = confident or desperate? Fast close = took profit or cut loss?

---

## Phase 2: Feature Prioritization (MoSCoW)

### MUST-HAVE (30 features)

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

**Visual (2)**
29. Entry marker on chart (your plays)
30. Live P&L counter (your own, ticking in real-time)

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

## Phase 4: Low-Fidelity Wireframes

### Screen 1: Home
```
+-----------------------------+
|                              |
|          VOLTIK              |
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
| Bot: watching...            |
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

## Phase 5: MVP Spec (GDD/PRD Hybrid)

### Simulated Chart Engine (Continuous)
- Generate chart data in real-time (not pre-generated segments)
- Smooth line, new data point every ~0.5-1 second
- Varied patterns: trends, choppy, breakouts, reversals
- Difficulty mix: some readable setups, some noise
- No predictable cycle — chart should feel organic
- Price range: arbitrary units (no real currency needed)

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

## Phase 6: Build Plan (4 Weeks)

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

### Week 4: Test + Harden
- Playtest with 5-10 people
- Key questions: Is hold-to-charge intuitive? Is exit timing fun? Does the bot feel real?
- Fix bugs, tune bot difficulty, tune charge speed
- Edge case handling (zero bankroll, match-end auto-close)
- Performance pass
- Local persistence (win/loss count)
- PWA deploy for testers (Capacitor for APK if needed)
- **Deliverable:** Polished MVP ready for wider playtesting.

---

## Phase 7: Pre-Production Checklist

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
