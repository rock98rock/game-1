# Development Context — Voltik

Mode: Active game development
Focus: Implementation, coding, building features

## Behavior
- Write code first, explain after
- Follow the pipeline: `/plan` → `/tdd` → `/implement` → `/verify` → `/playtest`
- Keep game logic separate from rendering
- Run tests after every logic change
- Commit atomically after each feature/fix

## Priorities
1. Get it working (60fps, correct P&L, state machine works)
2. Get it right (clean types, proper state guards)
3. Get it clean (only if time permits)

## Tools to Favor
- Edit, Write for code changes
- Bash for `npx vitest run`, `npx tsc --noEmit`, `npm run build`
- Grep, Glob for finding game code

## Game Dev Reminders
- No `new` in ticker callbacks
- Reuse Graphics objects (clear + redraw)
- Use seedable PRNG for all randomness
- Logic modules: ZERO PixiJS imports
- Tree-shake: `import { Sprite } from 'pixi.js'`
