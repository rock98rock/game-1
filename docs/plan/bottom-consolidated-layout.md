---
type: plan
status: complete
date: 2026-03-05
tags: [ui, ux, gameplay, layout]
---

# Bottom-Consolidated Layout for PLAY_OPEN State

## One-Liner
Move all position info + close button from chart overlay to the bottom panel, keeping the chart 100% visible during open positions.

## Problem
When a player has an open position, the `ActivePlayHud` renders a near-full-size dark card (95% alpha) covering the entire chart area. This blocks the price action — exactly when the player needs to see it most to decide when to close.

## Solution
Repurpose the touch zone area (bottom 160px) as a position panel when `PLAY_OPEN`. Chart stays completely unobstructed.

### Layout: IDLE / CHARGING (unchanged)
```
╔════════════════════════════════╗
║  Timer + Leaderboard           ║  100px
╠════════════════════════════════╣
║                                ║
║   CHART                        ║  calculated
║                                ║
╠════════════════════════════════╣
║  [▼ DOWN]      [▲ UP]          ║  160px
╚════════════════════════════════╝
```

### Layout: PLAY_OPEN (new)
```
╔════════════════════════════════╗
║  Timer + Leaderboard           ║  100px
╠════════════════════════════════╣
║                                ║
║   CHART — 100% CLEAN           ║  calculated
║   (entry marker + P&L fill     ║
║    on chart line only)          ║
║                                ║
╠════════════════════════════════╣
║  ▲ UP · +561 (shake/pulse)     ║  Info row
║  Entry: 99.30 · 10,000 (100%)  ║  Detail row
║  ┌────────────────────────┐    ║
║  │  Take profit: +561     │    ║  Close button
║  └────────────────────────┘    ║
╚════════════════════════════════╝
```

## Implementation Plan

### [DONE] Task 1: Rework `ActivePlayHud` layout → compact bottom panel
**File:** `src/ui/active-play-hud.ts`

Redesign internal layout for 152px height (160 - 8 padding):

```
┌─────────────────────────────────────────┐
│  ▲ UP              +561  (28px, shake)  │  Row 1: 40px
│         Entry: 99.30 · 10,000 (100%)    │  Row 2: 20px
│  ┌───────────────────────────────────┐  │
│  │      Take profit: +561            │  │  Row 3: 44px
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
  Padding: 12px top/bottom, 8px between rows
  Total: 12 + 40 + 8 + 20 + 8 + 44 + 12 = 144px ✓
```

Changes:
- **Background**: match touch zone style (`DARK_CARD`, 0.6 alpha, 12px border radius)
- **Row 1**: Direction arrow+label LEFT-aligned (`SUBHEADING_STYLE` 18px), P&L RIGHT-aligned (new 28px mono, not 36px `MONO_LARGE_STYLE`)
- **Row 2**: Entry + size as single line, centered (`CAPTION_STYLE` 12px)
- **Row 3**: Close button full-width, 44px height (unchanged behavior)
- **Keep all animations**: shake, threshold pulse, color intensity on P&L
- **P&L anchor**: right-aligned (anchor 1.0, 0) so shake doesn't clip left edge
- Reduce `SHAKE_MAX_OFFSET` from 3 to 2 for tighter space

### [DONE] Task 2: Update `TouchZones` — hide when PLAY_OPEN
**File:** `src/ui/touch-zones.ts`

- `updateState('PLAY_OPEN')`: `this.visible = false` + `eventMode = 'none'` on both zones
- Other states: `this.visible = true` + restore `eventMode = 'static'`
- `handleMatchEnd` path still works because it calls `updateState('PLAY_OPEN')` which now hides

### [DONE] Task 3: Fix layer order + reposition in `GameplayScreen`
**File:** `src/screens/gameplay-screen.ts`

**Layer order fix** (critical): Move `activePlayHud` to render AFTER `touchZones`:
```typescript
// Current (broken for shared space):
this.view.addChild(this.activePlayHud)  // line 167
...
this.view.addChild(this.touchZones)     // line 171

// Fixed:
this.view.addChild(this.touchZones)     // bottom
this.view.addChild(this.activePlayHud)  // on top when visible
```

**resize()**: Position `activePlayHud` at bottom unconditionally:
```typescript
// Remove old chart-overlay positioning
// this.activePlayHud.position.set(16, HUD_TOTAL_HEIGHT + 16)
// this.activePlayHud.resize(width - 32, chartHeight - 32)

// New: always at bottom, same slot as touch zones
this.activePlayHud.position.set(8, touchZoneY)
this.activePlayHud.resize(width - 16, TOUCH_ZONE_HEIGHT - 8)
```

**Coin burst**: `getCloseButtonWorldPosition()` will naturally return correct bottom position — no code change needed, just verify visually.

## Files Changed
| File | Change Type |
|------|-------------|
| `src/ui/active-play-hud.ts` | Major rework — new compact layout |
| `src/ui/touch-zones.ts` | Minor — hide instead of dim |
| `src/screens/gameplay-screen.ts` | Minor — reposition activePlayHud |

## Scope
### In Scope
- Rework ActivePlayHud to bottom panel layout
- Hide touch zones when PLAY_OPEN
- All existing animations preserved (shake, pulse, color)
- Close button functionality unchanged

### Out of Scope
- Chart renderer changes (entry marker + P&L fill stay as-is)
- HUD/leaderboard changes
- Charge bar changes
- Bot drama positioning
- New animations or effects

## Risks
| Risk | Impact | Mitigation |
|------|--------|------------|
| 160px may feel cramped for info + button | Medium | Tight layout, smaller text for details row |
| P&L shake animation may clip in smaller area | Low | Constrain shake offset to panel bounds |
| Tutorial overlay references ActivePlayHud position | Low | Check tutorial-overlay.ts for position deps |
