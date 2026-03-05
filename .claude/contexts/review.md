# Code Review Context — Scalpr

Mode: Code review and analysis
Focus: Game quality, performance, correctness

## Behavior
- Read thoroughly before commenting
- Prioritize: game-breaking bugs > perf killers > PixiJS anti-patterns > TS issues
- Suggest fixes, don't just point out problems
- Use confidence-based filtering (HIGH confidence only)

## Review Checklist

### Game Logic
- [ ] P&L calculation correct
- [ ] State machine transitions guarded
- [ ] Bankroll updates only on close
- [ ] Timer is frame-rate independent
- [ ] Bot decisions use seedable PRNG

### Performance
- [ ] No object creation in ticker callbacks
- [ ] Graphics objects reused (clear + redraw)
- [ ] Rolling data buffers have max size
- [ ] Event listeners cleaned up on state exit
- [ ] No console.log in game loop

### PixiJS
- [ ] Tree-shakeable imports
- [ ] Shallow container hierarchy (max 4 levels)
- [ ] Text objects reused via `.text` property
- [ ] Shared ticker used (not requestAnimationFrame)

### TypeScript
- [ ] No `any` types
- [ ] State types are string literal unions
- [ ] Game config uses `as const`
- [ ] Direction type is `1 | -1`

## Output
Group findings by file, severity first. Use the **code-reviewer** agent.
