# Refactor Clean

Safely identify and remove dead code with test verification at every step.

## Step 1: Detect Dead Code

```bash
npx knip                    # Unused exports, files, dependencies
npx depcheck                # Unused npm packages
npx ts-prune                # Unused TypeScript exports
```

If tools aren't installed, use Grep to find exports and verify imports.

## Step 2: Categorize Findings

| Tier | Examples | Action |
|------|----------|--------|
| **SAFE** | Unused utils, internal functions, test helpers | Delete with confidence |
| **CAUTION** | Exported types, game config values, event names | Verify no dynamic usage |
| **DANGER** | PixiJS callbacks, ticker functions, Howler refs | Don't touch without deep investigation |

### Scalpr-Specific Cautions
- Ticker callbacks registered via `app.ticker.add()` — look unused but aren't
- PixiJS event handlers registered via `.on('pointerdown', ...)` — dynamically bound
- GSAP callbacks — registered at runtime
- Audio sprite keys — referenced by string in Howler

## Step 3: Safe Deletion Loop

For each SAFE item:
1. Run `npx vitest run` — establish baseline (all green)
2. Delete the dead code
3. Re-run tests — verify nothing broke
4. Re-run `npx tsc --noEmit` — verify build
5. If anything fails — `git checkout -- <file>` and skip this item
6. If passes — move to next item

## Step 4: Consolidate Duplicates

After removing dead code:
- Near-duplicate utility functions → merge into one
- Redundant type definitions → consolidate
- Wrapper functions that add no value → inline

## Step 5: Summary

```
Dead Code Cleanup
──────────────────────────────
Deleted:   X unused functions
           Y unused files
           Z unused dependencies
Skipped:   N items (tests failed or dynamic usage)
Bundle:    Before XXkB → After YYkB
──────────────────────────────
All tests passing ✅
Build succeeds ✅
```

Use the **refactor-cleaner** agent for automated detection.
Never remove during active feature development.
