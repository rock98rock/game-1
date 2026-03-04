---
description: "Coding style: immutability, file organization, naming, error handling"
alwaysApply: true
---

# Coding Style

## Immutability

ALWAYS create new objects, NEVER mutate existing ones — except in hot paths (ticker callbacks) where preallocated mutable objects are required for performance.

```typescript
// WRONG: Mutation
function updateEconomy(economy: Economy, bankroll: number) {
  economy.bankroll = bankroll  // MUTATION!
  return economy
}

// CORRECT: Immutable update
function updateEconomy(economy: Economy, bankroll: number): Economy {
  return { ...economy, bankroll }
}

// EXCEPTION: Hot path — reuse preallocated object
const _tempPos = { x: 0, y: 0 }
ticker.add(() => {
  _tempPos.x = sprite.x  // mutation is OK here (performance)
  _tempPos.y = sprite.y
})
```

## File Organization

MANY SMALL FILES > FEW LARGE FILES:
- High cohesion, low coupling
- 200-400 lines typical, 800 max
- Organize by feature/domain (follows `src/` structure: core, game, bot, ui, screens)
- One class/module per file

## Naming

- Files: `kebab-case.ts` (e.g., `chart-engine.ts`, `play-manager.ts`)
- Classes/Types: `PascalCase` (e.g., `ChartEngine`, `PlayState`)
- Functions/variables: `camelCase` (e.g., `calculatePnL`, `matchTimer`)
- Constants: `SCREAMING_SNAKE_CASE` (e.g., `STARTING_BANKROLL`, `MATCH_DURATION_S`)
- Prefixed underscore for preallocated temp objects: `_tempPos`, `_tempColor`

## Error Handling

Handle errors explicitly:
- Game logic: guard state transitions, validate inputs, fail loudly in dev
- UI layer: graceful degradation (show fallback, don't crash)
- Never silently swallow errors
- Use `console.warn` for recoverable issues, `throw` for logic bugs (dev only)

## Code Quality Checklist

Before marking work complete:
- [ ] Functions are small (<50 lines)
- [ ] Files are focused (<800 lines)
- [ ] No deep nesting (>4 levels)
- [ ] No hardcoded values (use `GAME_CONFIG` constants)
- [ ] No mutation outside hot paths
- [ ] State transitions are guarded
- [ ] No `any` type — use `unknown` and narrow
