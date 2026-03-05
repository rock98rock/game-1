---
type: idea
status: active
industry: gaming
confidence: high
stage: pre-production
date: 2026-03-04
tags: [project, gaming, scalpr, ui, chart, position-markers, volatility, garch, phase-3.5]
---
c
# Position Markers + Chart Volatility Fix

> Two features in one pass: (A) show player position execution on the chart (scrolling entry, P&L fill, fading exit markers), and (B) replace the core noise engine with GARCH+Jump Diffusion for realistic volatility from tick 1. Plus move chart zoom to Phase 4.5.

## Goals

1. **Entry marker scrolls with chart** — dot + dashed line moves left, horizontal price line persists even after dot scrolls off
2. **Live P&L fill** — green/red shading between entry price and chart line
3. **Exit markers** — green/red dot with P&L at close point, fades over ~10s
4. **Realistic volatility from tick 1** — GARCH clustering + Poisson jumps + Gaussian noise
5. **No more flat starts** — vol starts at unconditional level, consistent throughout match

## Scope

### In Scope
- GARCH(1,1) volatility engine replacing linear vol clustering
- Box-Muller Gaussian noise replacing uniform noise
- Poisson jump diffusion for random spikes
- Log-return price updates (multiplicative, not additive)
- Entry marker scrolling via PricePoint.time tracking
- P&L fill polygon
- Exit marker pool with fade-out
- ChartRenderer coordinate methods for markers
- Chart zoom moved to Phase 4.5 (doc change only)

### Out of Scope
- Bot markers on chart
- Real market data replay
- Chart zoom implementation
- Multiple simultaneous positions

---

## Part A: GARCH + Jump Diffusion Chart Engine

### Problem

The current `ChartGenerator.generatePoint()` uses:
- **Uniform noise** `(rng() - 0.5) * 2` — flat distribution, no fat tails
- **Linear vol clustering** `prev * 0.93 + abs(change) * 0.07` — starts at 1.0, ramps slowly
- **Additive changes** `prevPrice + change` — compounds incorrectly at large moves
- **Timer-based bursts** — no spikes in first 12-25s

This produces flat early charts and escalating late volatility.

### Solution

Replace the core noise generation while keeping all game layers (PriceLevels, MarketStructure, ChartPacer, RubberBand) on top.

#### 1. Box-Muller Gaussian Noise

```typescript
// Replace: (this.rng() - 0.5) * 2
// With:
const u1 = this.rng()
const u2 = this.rng()
const z = Math.sqrt(-2 * Math.log(u1 + 1e-10)) * Math.cos(2 * Math.PI * u2)
// z ~ N(0,1) — proper bell curve with fat-ish tails
```

#### 2. GARCH(1,1) Volatility

```typescript
// Replace: this.rollingVolatility = prev * 0.93 + abs(change) * 0.07
// With:
this.sigma2 = GARCH_OMEGA + GARCH_ALPHA * this.lastReturn * this.lastReturn + GARCH_BETA * this.sigma2
const sigma = Math.sqrt(this.sigma2)

// Initialize sigma2 at unconditional variance (NOT 1.0):
// sigma2_0 = omega / (1 - alpha - beta) ≈ 0.00057
```

Parameters (tuned for BTC-like feel at 500ms ticks):
```
GARCH_OMEGA = 0.000004    // long-run variance floor
GARCH_ALPHA = 0.08        // shock reactivity
GARCH_BETA  = 0.85        // persistence (alpha + beta = 0.93)
```

This starts at a realistic variance level immediately — no ramp-up needed.

#### 3. Poisson Jumps

```typescript
// Each tick, small probability of a sudden spike:
let jump = 0
if (this.rng() < JUMP_LAMBDA) {
  const jz = boxMuller(this.rng(), this.rng())
  jump = JUMP_MEAN + JUMP_VOL * jz
}
// JUMP_LAMBDA = 0.004 (~1 jump per 250 ticks = ~2 min)
// JUMP_VOL = 0.012 (~1.2% spike)
```

This replaces the timer-based burst system for core noise. Keep the burst system as an additional game-pacing layer controlled by ChartPacer.

#### 4. Log-Return Price Updates

```typescript
// Replace: newPrice = prevPrice + change
// With:
const logReturn = drift + sigma * z + jump + ouPull + momentum
const newPrice = prevPrice * Math.exp(logReturn)
```

Naturally prevents negative prices and compounds correctly.

### Config Additions

```typescript
export const GARCH_CONFIG = {
  OMEGA: 0.000004,
  ALPHA: 0.08,
  BETA: 0.85,
  BASE_VOL: 0.70,         // annualized volatility

  JUMP_LAMBDA: 0.004,     // jumps per tick
  JUMP_MEAN: 0,           // symmetric
  JUMP_VOL: 0.012,        // ~1.2% spike

  MOMENTUM_DECAY: 0.92,
  MOMENTUM_SCALE: 0.30,
  MEAN_REV_SPEED: 0.0008,
} as const
```

### Modified Files

| File | Change |
|------|--------|
| `src/game/chart-generator.ts` | Replace noise gen, vol clustering, price update in `generatePoint()`. Add Box-Muller helper. Change `rollingVolatility` to `sigma2` (GARCH state). Init `sigma2` at unconditional variance. |
| `src/game/config.ts` | Add `GARCH_CONFIG` constants. Keep existing `VOLATILITY` for burst timing (still used by ChartPacer integration). |
| `src/game/__tests__/chart-generator.test.ts` | Update tests for new noise distribution and GARCH behavior. Seed-deterministic. |

### What Stays the Same

- PriceLevels (S/R, bounce/breakout/SFP)
- MarketStructure (trend state machine, BOS)
- ChartPacer (signal strength phases) — still modulates momentum decay and noise weight
- RubberBand (volatility multiplier from bankroll gap)
- Burst system — kept as game-pacing overlay, but base noise is now realistic without it

---

## Part B: Position Execution Markers

### Architecture (from review)

```
ChartRenderer (Container)
  background (Graphics)
  maskedContent (Container) ← mask = mask_ Graphics
    chartLine (Graphics)
    pnlFill (PnlFill)       ← NEW — clipped by same mask
  mask_ (Graphics)
  glowDot (Graphics)
  yLabels (Text[])

GameplayScreen
  ├── chartRenderer
  ├── entryMarker            ← REWORKED — time-based tracking
  ├── exitMarkerPool         ← NEW — pooled fading dots
  └── (pnlFill lives inside chartRenderer's maskedContent)
```

**Critical design decision:** Track `PricePoint.time` instead of buffer index. The circular buffer wraps at 300 points — raw array indices become invalid after ~150s. Time values are unique and monotonically increasing.

### B1. ChartRenderer Additions

```typescript
/** Convert a PricePoint time to screen X. Returns NaN if off-screen. */
timeToScreenX(pointTime: number): number

/** Get current buffer length (to record entry time). */
getBufferLength(): number

/** Get visible chart segment from a start time to current head.
 *  Writes into preallocated buffer — no allocation. */
getVisibleSegment(fromTime: number): { length: number }
```

Also: restructure internals to use a `maskedContent` Container so PnlFill can share the clip mask.

### B2. EntryMarker Rework

**Changes:**
- `show(entryPrice, entryTime)` — stores time + price, no screen coords
- `updatePosition(chartRenderer)` — called every frame:
  - Gets screen X from `timeToScreenX(entryTime)`
  - Gets screen Y from `priceToScreenY(entryPrice)`
  - If on-screen: shows dot + dashed vertical line + label
  - If off-screen: hides dot, keeps **horizontal price line** across full chart width
- Throttles redraw: only when X changes by >0.5px

### B3. PnlFill (New File: `src/ui/pnl-fill.ts`)

~80 lines. Single Graphics object, child of ChartRenderer's `maskedContent`.

Each frame while play is open:
1. Get entry screen X (clamp to left edge if off-screen)
2. Get entry price Y
3. Build polygon: follow chart line from entry to current point, close back at entry Y
4. Fill green (alpha 0.15) for profit, red (alpha 0.15) for loss
5. Direction-aware: UP play + price above entry = green, DOWN = reversed

Performance: same cost as drawing the chart line itself. Single `.clear()` + polygon per frame.

### B4. ExitMarkerPool (New File: `src/ui/exit-marker-pool.ts`)

~100 lines. Pool of 5 markers (Graphics + Text each, preallocated).

```typescript
interface ExitMarkerData {
  time: number        // PricePoint.time at exit
  price: number
  pnl: number
  createdAt: number   // matchTime when created
  active: boolean
}
```

- On play close: acquire marker, set data, show colored dot + P&L label
- Each frame: update positions via `timeToScreenX` + `priceToScreenY`
- Alpha: `1 - (matchTime - createdAt) / FADE_DURATION_MS` (10s fade)
- Release when alpha ≤ 0 or off-screen
- Coordinate functions passed as callbacks (decoupled from ChartRenderer)

### B5. GameplayScreen Wiring

- On `releaseCharge()`: record `entryTime = currentPricePoint.time`
- In `update()` while PLAY_OPEN:
  - `entryMarker.updatePosition(chartRenderer)`
  - `pnlFill.redraw(entryScreenY, chartSegment, isProfit)`
- On `closePlay()`:
  - `exitMarkerPool.addExit(exitTime, exitPrice, pnl, matchTime)`
  - `entryMarker.hide()`, `pnlFill.clear()`
- Every frame: `exitMarkerPool.update(matchTime, timeToScreenX, priceToScreenY)`

---

## Part C: Chart Zoom → Phase 4.5

Documentation change to `docs/plan/MVP-Scope.md`:
- Move "Chart zoom — 3 levels via +/- butons" from MUST-HAVE #31 to new Phase 4.5
- Rationale: zoom is more valuable after Phase 4 adds S/R levels and market structure patterns

---

## Implementation Order

```
[DONE] 1. GARCH + Jump Diffusion in chart-generator.ts
   ├── Add Box-Muller helper
   ├── Replace noise generation
   ├── Replace vol clustering with GARCH(1,1)
   ├── Add Poisson jumps
   ├── Switch to log-return price updates
   └── Update config.ts with GARCH_CONFIG

[DONE] 2. Update chart-generator tests
   └── Verify GARCH behavior, jump distribution, seed determinism

[DONE] 3. ChartRenderer: add timeToScreenX, restructure masked container
   ↓ (all markers depend on this)

[DONE] 4. EntryMarker: rework to time-based scrolling + horizontal price line
   ↓ (PnlFill needs entry position)

[DONE] 5. PnlFill: green/red shading

[DONE] 6. ExitMarkerPool: fading exit dots

[DONE] 7. GameplayScreen: wire everything together

[DONE] 8. MVP-Scope.md: move chart zoom to Phase 4.5
```

Steps 5 and 6 can be built in parallel. Steps 1-2 (chart engine) are independent of steps 3-7 (markers) and could be verified separately.

---

## Performance Notes

| Operation | Per-Frame Cost | Concern |
|---|---|---|
| GARCH sigma² update | 3 multiplies + 2 adds | Negligible |
| Box-Muller | 1 log + 1 cos + 1 sqrt | Negligible |
| Poisson jump check | 1 rng() comparison | Negligible |
| `timeToScreenX` scan | O(70) comparisons | Negligible |
| EntryMarker update | Conditional redraw (only when X changes >0.5px) | Low |
| PnlFill polygon | 70-vertex fill, 1 clear+draw per frame | Medium — throttle to every 2nd frame if needed |
| ExitMarkerPool | 5 markers max, position + alpha per frame | Low |

**No new allocations in hot path.** All Graphics preallocated, segment buffer preallocated, pool reused.

---

## Success Criteria

1. Chart feels volatile from tick 1 — no more flat starts
2. Volatility clustering visible (calm periods → sudden bursts → gradual decay)
3. Entry dot visibly scrolls left as chart progresses
4. Horizontal price line persists after entry scrolls off-screen
5. Green/red fill immediately readable as "winning/losing"
6. Exit markers give trade history without cluttering
7. 60fps on mobile maintained
8. All chart-generator tests pass with seed determinism
