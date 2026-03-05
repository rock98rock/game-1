---
paths:
  - "**/*.ts"
  - "**/*.tsx"
description: "TypeScript patterns: strict typing, imports, game-specific conventions"
alwaysApply: false
---

# TypeScript Rules for Scalpr

## Strict Typing

- `strict: true` in tsconfig — no exceptions
- Never use `any` — use `unknown` and narrow with type guards
- Prefer `interface` for object shapes, `type` for unions/intersections
- Use `as const` for game config objects

```typescript
// GOOD
export const GAME_CONFIG = {
  STARTING_BANKROLL: 10_000,
  MATCH_DURATION_S: 180,
} as const

// BAD
const config: any = { ... }
```

## Import Conventions

```typescript
// Tree-shakeable PixiJS imports
import { Application, Container, Graphics, Text } from 'pixi.js'

// GSAP
import gsap from 'gsap'

// Howler
import { Howl } from 'howler'

// Internal — use relative paths within same layer
import { calculatePnL } from './play-manager'
import { GAME_CONFIG } from '../utils/constants'
```

Never:
- `import * as PIXI from 'pixi.js'` — imports entire library
- `import * as anything` — breaks tree shaking
- Default exports — use named exports only

## Type Patterns for Game Code

### State Types
```typescript
type PlayState = 'IDLE' | 'CHARGING' | 'PLAY_OPEN'
type MatchState = 'PRE_MATCH' | 'PLAYING' | 'MATCH_END' | 'RESULT'
type Direction = 1 | -1  // UP = 1, DOWN = -1
```

### Event Bus Types
```typescript
interface GameEvents {
  'play:enter': { direction: Direction; size: number; price: number }
  'play:close': { pnl: number }
  'match:end': { playerBankroll: number; botBankroll: number }
}
```

### Guard Functions
```typescript
function isValidTransition(from: PlayState, to: PlayState): boolean {
  const valid: Record<PlayState, PlayState[]> = {
    IDLE: ['CHARGING'],
    CHARGING: ['PLAY_OPEN', 'IDLE'],
    PLAY_OPEN: ['IDLE'],
  }
  return valid[from].includes(to)
}
```

## Console.log

- No `console.log` in production code
- Use a debug flag for development logging:
```typescript
const DEBUG = import.meta.env.DEV
if (DEBUG) console.log('Chart tick:', price)
```

## No Barrel Exports

Don't create `index.ts` files that re-export everything. Import directly from source files.
