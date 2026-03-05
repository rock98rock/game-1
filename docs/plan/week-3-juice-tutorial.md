# Week 3 Plan: Juice + Tutorial

> **Status:** Complete
> **Date:** 2026-03-04
> **Scope:** MVP Week 3 — Visual juice, audio, haptics, tutorial overlay
> **Prerequisites:** Weeks 1-2 complete (core loop, bot AI, match result)

---

## TDD Progress

Logic-layer tests written and passing before implementation begins. Rendering-layer tasks are visual-only (tested via `/playtest`).

| Task | Testable Logic | Status | Tests |
|------|---------------|--------|-------|
| Task 7 (Haptics) | `detectThresholdCrossing()`, `getHapticDuration()` | **Done** | 14 tests in `src/utils/__tests__/haptics.test.ts` |
| Task 10 (Tutorial) | `TutorialStateMachine` state transitions | **Done** | 12 tests in `src/game/__tests__/tutorial-state.test.ts` |
| Task 10 (Chart slowdown) | `ChartGenerator.setTickMultiplier()` | **Done** | 7 tests in `src/game/__tests__/chart-generator.test.ts` |
| Tasks 1-6, 8-9, 11-12 | Visual/audio/rendering only | **Skip** | Tested via `/playtest` |

**New files created:**
- `src/utils/haptics.ts` — threshold crossing detection + `triggerHaptic()` vibration wrapper
- `src/game/tutorial-state.ts` — tutorial state machine (pure logic, zero PixiJS)

**Verify:** PASS (166/166 tests, TypeScript clean, bundle 364KB)

---

## Architecture Prerequisites

Before any juice features, two structural changes are needed:

1. **Stage layer split** — Split `app.stage` into `gameLayer` + `overlayLayer` containers
   - Screen shake targets `gameLayer` only (tutorial overlay unaffected)
   - Tutorial overlay mounts to `overlayLayer`

2. **IScreen.onEnter()** — Add optional lifecycle hook to `IScreen` interface
   - Called after `resize()` in `ScreenManager.changeScreen()`
   - Needed for ambient audio start/stop

---

## Phase A: Juice (Tasks 1-9)

### [DONE] Task 1: Stage Layer Split

**Files:** `src/main.ts`, `src/core/screen-manager.ts`

Split `app.stage` into two containers:

```
app.stage
├── gameLayer (Container)  ← screens mount here, shake target
└── overlayLayer (Container)  ← tutorial mounts here
```

- `ScreenManager` adds/removes screens from `gameLayer` instead of `app.stage`
- Export `gameLayer` and `overlayLayer` references for other systems

**Done when:** Existing game renders identically with layered stage.

---

### [DONE] Task 2: IScreen.onEnter()

**Files:** `src/core/screen-manager.ts`

Add optional `onEnter?(): void` to `IScreen` interface. Call it in `changeScreen()` after `resize()`.

```typescript
export interface IScreen {
  readonly view: Container
  update(dt: number): void
  resize?(width: number, height: number): void
  onEnter?(): void   // NEW
  destroy(): void
}
```

**Done when:** `onEnter()` fires on screen transition.

---

### [DONE] Task 3: Sound Manager

**New files:** `src/audio/sound-manager.ts`, `src/audio/dev-tones.ts`

Howler.js wrapper singleton with lazy-loaded sounds:

```typescript
type SoundId = 'entry' | 'close_win' | 'close_loss' | 'match_end' | 'tick' | 'chart_ambient'

class SoundManager {
  private sounds = new Map<SoundId, Howl>()
  private muted = false

  load(configs: Record<SoundId, SoundConfig>): void
  play(id: SoundId): void
  stop(id: SoundId): void
  setMuted(muted: boolean): void
  isMuted(): boolean
  destroy(): void
}

export const soundManager = new SoundManager()
```

- `play()` is a no-op when muted (callers don't check mute state)
- `dev-tones.ts` generates placeholder sounds via Web Audio API oscillators
- Keep oscillator generation separate from SoundManager (delete when real assets arrive)

**Done when:** `soundManager.play('entry')` plays a placeholder tone.

---

### [DONE] Task 4: Wire Audio via EventBus

**Files:** `src/screens/gameplay-screen.ts`

Dedicated audio observer — do NOT call `soundManager` inside game logic methods:

```typescript
private setupAudio(): void {
  this._audioHandlers = {
    onEnter: () => soundManager.play('entry'),
    onClose: (result) => soundManager.play(result.pnl >= 0 ? 'close_win' : 'close_loss'),
    onMatchEnd: () => soundManager.play('match_end'),
  }
  eventBus.on('play:enter', this._audioHandlers.onEnter)
  eventBus.on('play:close', this._audioHandlers.onClose)
  eventBus.on('match:end', this._audioHandlers.onMatchEnd)
}
```

- Ambient audio: start in `onEnter()`, stop in `destroy()`
- Clean up all listeners in `destroy()`

**Done when:** Entry, close, and match-end sounds play at correct moments.

---

### [DONE] Task 5: Screen Shake on Big Win

**Files:** `src/screens/gameplay-screen.ts`, `src/game/config.ts`

GSAP shake on `gameLayer` (not `app.stage`) when closing a play with P&L > threshold:

```typescript
// config.ts
SHAKE_THRESHOLD_PERCENT: 0.15

// Shake params
// 100ms duration, 3-4 oscillations, ±5px
// gsap.killTweensOf(gameLayer.position) before starting new shake
```

- Trigger from `play:close` event when `result.pnl > bankroll * SHAKE_THRESHOLD_PERCENT`
- Kill existing shake tweens before starting new one (back-to-back closes)

**Done when:** Big profitable closes shake the screen. Small wins don't.

---

### [DONE] Task 6: Coin Burst Particles

**New file:** `src/ui/coin-burst.ts`
**Modified:** `src/ui/active-play-hud.ts`, `src/screens/gameplay-screen.ts`

Object-pooled particle burst on profitable close:

- Preallocate 12 `Graphics` circles, add to container once, `visible = false`
- On burst: set `visible = true`, GSAP tween outward (scale up, fade out, radial spread)
- On tween complete: set `visible = false` (no container mutations)
- Burst origin from `ActivePlayHud.getCloseButtonWorldPosition()`
- Particle container lives on `gameLayer`, not inside `ActivePlayHud`

```typescript
// ActivePlayHud addition
getCloseButtonWorldPosition(): { x: number; y: number } {
  return {
    x: this.x + this._closeButton.x,
    y: this.y + this._closeButton.y,
  }
}
```

**Done when:** Gold circles burst outward on profitable close.

---

### [DONE] Task 7: Charge Haptic Feedback

**New file:** `src/utils/haptics.ts` — logic implemented + tested (14 tests)
**Modified:** `src/ui/charge-bar.ts`

Vibration at charge threshold crossings:

```typescript
// src/utils/haptics.ts
const HAPTIC_DURATIONS: Record<number, number> = {
  0.25: 50,   // short pulse
  0.50: 100,  // medium pulse
  1.00: 200,  // strong pulse
}

export function triggerHaptic(threshold: number): void {
  if (!navigator.vibrate) return
  const duration = HAPTIC_DURATIONS[threshold]
  if (duration) navigator.vibrate(duration)
}
```

- Add `_lastThreshold` tracking to `ChargeBar` to detect crossings
- Reset `_lastThreshold` to 0 in `ChargeBar.hide()`
- Feature-detect `navigator.vibrate` — no-op on unsupported devices

**Done when:** Phone vibrates at 25%, 50%, and ALL IN thresholds.

---

### [DONE] Task 8: Timer Urgency Enhancement

**Modified:** `src/ui/hud.ts`, `src/screens/gameplay-screen.ts`

Final 10 seconds (not 30 — too long to watch pulsing):

- **Pulse animation:** GSAP yoyo on `timerText.scale` (1.0 → 1.1, 0.5s, sine.inOut)
- **Tick sound:** Play `'tick'` once per second change (not per frame)
- **GSAP cleanup:** Add `destroy()` to `Hud` that kills urgency tween

```typescript
// Hud addition
private _urgencyTween: gsap.core.Tween | null = null

startUrgencyPulse(): void {
  this._urgencyTween?.kill()
  this._urgencyTween = gsap.to(this.timerText.scale, {
    x: 1.1, y: 1.1, duration: 0.5,
    yoyo: true, repeat: -1, ease: 'sine.inOut',
  })
}

destroy(): void {
  this._urgencyTween?.kill()
}
```

- Drive tick sound from second-change detection in `setTimer()`, not ticker
- Call `this.hud.destroy()` explicitly in `GameplayScreen.destroy()`

**Done when:** Timer pulses and ticks in final 10 seconds.

---

### [DONE] Task 9: Chart Bezier Smoothing + Play Again Pulse

**Modified:** `src/ui/chart-renderer.ts`, `src/screens/match-result-screen.ts`

**Bezier smoothing:** Replace `lineTo` with `quadraticCurveTo` in chart draw loop:

```typescript
for (let i = 1; i < count; i++) {
  const cpX = (prevX + currX) / 2
  const cpY = (prevY + currY) / 2
  g.quadraticCurveTo(prevX, prevY, cpX, cpY)
}
```

Same draw call count, negligible performance impact.

**Play Again pulse:** GSAP yoyo on button scale (1.0 → 1.05, 0.8s, infinite). Kill in `destroy()`.

**Done when:** Chart line is smooth. Play Again button gently pulses.

---

## Phase B: Tutorial (Tasks 10-12)

### [DONE] Task 10: Tutorial Overlay System

**New file:** `src/screens/tutorial-overlay.ts`
**Modified:** `src/ui/touch-zones.ts`, `src/game/chart-generator.ts`

**TDD complete:**
- `src/game/tutorial-state.ts` — state machine logic implemented + tested (12 tests)
- `ChartGenerator.setTickMultiplier()` — implemented + tested (7 tests including reset/clamping)
- Remaining: overlay rendering (`tutorial-overlay.ts`), `TouchZones.getZoneBounds()`

**Critical architecture:** Tutorial is an OVERLAY on `GameplayScreen`, NOT a separate screen.

```
app.stage
├── gameLayer
│   └── GameplayScreen.view  (running, slowed chart)
└── overlayLayer
    └── TutorialOverlay.view  (dim + instructions + highlights)
```

Components:
- **Dim layer:** Semi-transparent black `Graphics` covering full screen
- **Highlight cutout:** `evenOdd` fill rule to create transparent hole over target zone
- **Instruction panel:** Text area at top with current instruction
- **Progress dots:** 3 dots showing current round (●○○ → ●●○ → ●●●)
- **Skip button:** "Skip Tutorial" — calls `destroy()` to clean up listeners

State machine:
```
INTRO → ROUND_1 → ROUND_2 → ROUND_3 → FREE_PLAY → COMPLETE
```

Required additions:
- `TouchZones.getZoneBounds(direction)` — returns `{ x, y, width, height }` for highlight cutout
- ~~`ChartGenerator.setTickMultiplier(factor)` — 0.5 = 2x slower chart for tutorial~~ DONE

Event bus integration — tutorial listens to existing events:
- `charge:start` → detect hold in Round 1
- `play:enter` → advance from Round 1 to 2
- `play:close` → advance from Round 3 to free play

Clean up ALL event listeners on `destroy()` (including skip path).

**Done when:** Overlay renders with dim layer and instruction text over live slowed chart.

---

### [DONE] Task 11: Tutorial Rounds 1-3

**File:** `src/screens/tutorial-overlay.ts`

**Round 1 — Hold to Charge:**
- Highlight DOWN zone
- Prompt: "HOLD to charge your play"
- Wait for player to hold 1s+ and release
- Success: "Great! You charged to X%"
- Advance to Round 2

**Round 2 — Enter & Watch P&L:**
- Highlight UP zone
- Prompt: "Now try UP — hold and release"
- Player enters a play
- Wait 3-5 seconds, highlight P&L display
- "Watch your profit/loss change with the chart"
- Auto-advance to Round 3

**Round 3 — Tap to Close:**
- Highlight close button
- Prompt: "TAP TO CLOSE to lock in your result"
- Player closes the play
- "You made +X coins!"
- Advance to FREE_PLAY state

**Free Play (30s):**
- Remove overlay
- Let GameplayScreen run normally for 30s
- Show brief "Try on your own!" message
- On complete: "Ready! You'll face a bot opponent."
- Navigate to home screen

**Done when:** All 3 rounds + free play work end-to-end.

---

### [DONE] Task 12: Wire Tutorial into Game Flow

**Modified:** `src/screens/home-screen.ts`, `src/main.ts`

- Enable TUTORIAL button on home screen (remove `dimmed: true`)
- TUTORIAL button → start GameplayScreen with tutorial overlay
- First-launch auto-trigger: check `localStorage.getItem('scalpr_tutorial_complete')`
- On tutorial complete: set `localStorage.setItem('scalpr_tutorial_complete', 'true')`
- Navigate to home screen after tutorial

**Done when:** New players see tutorial on first launch. TUTORIAL button works from home.

---

## Files Summary

### Modified Files

| File | Changes |
|------|---------|
| `src/main.ts` | Stage layer split, tutorial navigation |
| `src/core/screen-manager.ts` | `IScreen.onEnter()`, mount to `gameLayer` |
| `src/game/config.ts` | `SHAKE_THRESHOLD_PERCENT` |
| `src/game/chart-generator.ts` | `setTickMultiplier()` |
| `src/screens/gameplay-screen.ts` | Audio observer, shake, particles, tutorial integration |
| `src/screens/match-result-screen.ts` | Play Again pulse + tween cleanup |
| `src/screens/home-screen.ts` | Enable tutorial button |
| `src/ui/hud.ts` | Urgency pulse + `destroy()` |
| `src/ui/charge-bar.ts` | Threshold crossing detection |
| `src/ui/active-play-hud.ts` | `getCloseButtonWorldPosition()` |
| `src/ui/touch-zones.ts` | `getZoneBounds()` |
| `src/ui/chart-renderer.ts` | Bezier curves |

### New Files

| File | Purpose |
|------|---------|
| `src/audio/sound-manager.ts` | Howler.js singleton wrapper |
| `src/audio/dev-tones.ts` | Placeholder oscillator sounds |
| `src/utils/haptics.ts` | Vibration API wrapper |
| `src/ui/coin-burst.ts` | Particle burst effect |
| `src/screens/tutorial-overlay.ts` | 3-round guided tutorial overlay |

---

## Key Architecture Decisions

1. **Tutorial is an overlay, not a screen** — runs on top of live GameplayScreen with slowed chart
2. **Audio wired via eventBus** — not called directly in game logic, preserving logic/render separation
3. **Screen shake targets `gameLayer`** — not `app.stage`, so tutorial overlay isn't affected
4. **All GSAP tweens get explicit cleanup** — `destroy()` methods kill tweens to prevent dangling references
5. **Particles are preallocated + toggled** — `visible = true/false`, never add/remove from container
6. **Match duration stays at 60s** — spec adjusted to match current implementation

---

## Dependency Graph

```
Task 1 (stage split)
├── Task 2 (onEnter) → Task 4 (audio wiring)
├── Task 5 (screen shake)
│   └── Task 6 (coin burst)
└── Task 10 (tutorial overlay)
    └── Task 11 (rounds 1-3)
        └── Task 12 (wire into flow)

Task 3 (sound manager) → Task 4 (audio wiring) → Task 8 (timer urgency)

Task 7 (haptics) — independent
Task 9 (bezier + pulse) — independent
```
