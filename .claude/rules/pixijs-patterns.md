---
description: "PixiJS v8 patterns: rendering, containers, textures, display list management"
alwaysApply: true
---

# PixiJS v8 Patterns

## Imports

Always use tree-shakeable imports:
```typescript
// GOOD
import { Application, Container, Graphics, Text, Sprite } from 'pixi.js'

// BAD — imports entire library
import * as PIXI from 'pixi.js'
```

## Application Setup

```typescript
const app = new Application()
await app.init({
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: 0x0a0a0a,
  antialias: true,
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
})
```

## Container Hierarchy

Keep it shallow. Max 4 levels deep:
```
app.stage
├── backgroundLayer
├── chartLayer
│   ├── gridLines (Graphics)
│   └── priceLine (Graphics)
├── uiLayer
│   ├── hud (Container)
│   └── playInfo (Container)
└── overlayLayer
```

## Graphics Reuse

Never create new Graphics objects in the game loop:
```typescript
// Create once
const chartLine = new Graphics()
chartContainer.addChild(chartLine)

// Update every frame
function drawChart() {
  chartLine.clear()
  chartLine.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    chartLine.lineTo(points[i].x, points[i].y)
  }
  chartLine.stroke({ width: 2, color: 0x00ff88 })
}
```

## Text Updates

Reuse Text objects, update `.text` property:
```typescript
const bankrollText = new Text({
  text: '10,000',
  style: { fontSize: 24, fill: 0xffffff, fontFamily: 'monospace' }
})

// Update — don't recreate
bankrollText.text = formatCoins(newValue)
```

## Event Handling

Always clean up listeners on state exit:
```typescript
// Add
zone.on('pointerdown', onPointerDown)
zone.on('pointerup', onPointerUp)

// Clean up
zone.off('pointerdown', onPointerDown)
zone.off('pointerup', onPointerUp)
```

## Ticker Usage

Use the shared ticker. Never use raw requestAnimationFrame:
```typescript
app.ticker.add((ticker) => {
  const dt = ticker.deltaTime  // frame-rate independent
  updateChart(dt)
  updatePnL()
  updateBot(dt)
})
```
