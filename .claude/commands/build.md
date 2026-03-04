---
description: Build and verify the production bundle
---

# Build

Build the Voltik production bundle.

## Your Task

1. Run `npm run typecheck` — fix any TypeScript errors
2. Run `npm run build` — fix any build errors
3. Check bundle size: `ls -lh dist/assets/*.js`
4. Report total JS bundle size (target: <500KB gzipped)
5. If over target, identify largest modules and suggest tree-shaking

## Size Budget
- PixiJS (tree-shaken): ~200-300KB
- GSAP: ~30KB
- Howler.js: ~10KB
- Game code: <100KB
- **Total target: <500KB gzipped**
