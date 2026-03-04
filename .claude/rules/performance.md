---
description: "Performance rules: 60fps target, memory management, mobile optimization"
alwaysApply: true
---

# Performance Rules

## Target: 60fps on Mobile

Every frame budget is ~16.6ms. Game loop must complete well within this.

## Hard Rules

1. **No `new` in ticker callbacks** — preallocate all objects
2. **No string concatenation in hot paths** — template literals are fine for display updates
3. **No `console.log` in game loop** — use conditional debug flags
4. **No unbounded arrays** — all data buffers must have max size
5. **No synchronous file/network operations** during gameplay

## Object Pooling

For anything created/destroyed frequently (particles, markers):
```typescript
class Pool<T> {
  private available: T[] = []

  acquire(factory: () => T): T {
    return this.available.pop() ?? factory()
  }

  release(item: T): void {
    this.available.push(item)
  }
}
```

## Chart Data Buffer

Use a circular buffer, not an ever-growing array:
```typescript
const MAX_POINTS = 200
const prices: number[] = new Array(MAX_POINTS).fill(0)
let writeIndex = 0

function addPrice(price: number) {
  prices[writeIndex] = price
  writeIndex = (writeIndex + 1) % MAX_POINTS
}
```

## GSAP Cleanup

Kill tweens when transitioning states:
```typescript
// On state exit
gsap.killTweensOf(targetElement)
```

## Mobile-Specific

- Touch target minimum: 44x44 CSS pixels
- Avoid layout thrashing — batch DOM reads/writes (for any HTML overlay)
- Use `will-change: transform` sparingly
- Test on throttled CPU (Chrome DevTools: 4x slowdown)
