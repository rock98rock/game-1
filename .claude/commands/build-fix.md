# Build Fix

Incrementally fix build and type errors with minimal, safe changes.

## Step 1: Collect Errors

Run diagnostics in order:
```bash
npx tsc --noEmit --pretty          # TypeScript errors
npm run build                       # Vite build errors
```

## Step 2: Parse and Group

1. Group errors by file path
2. Sort by dependency order (fix imports/types before logic errors)
3. Count total errors for progress tracking

## Step 3: Fix Loop (One Error at a Time)

For each error:

1. **Read the file** — See error context (10 lines around)
2. **Diagnose** — Root cause (missing import, wrong type, syntax)
3. **Fix minimally** — Smallest change that resolves it
4. **Re-run `npx tsc --noEmit`** — Verify error is gone, no new errors
5. **Move to next**

## Step 4: Guardrails

Stop and ask the user if:
- A fix introduces **more errors than it resolves**
- The **same error persists after 3 attempts**
- The fix requires **architectural changes**
- Errors stem from **missing dependencies** (need `npm install`)

## Step 5: Summary

```
Build Fix Report
──────────────────────────────
Errors fixed:     X (with file paths)
Errors remaining: Y (if any)
New errors:       0 (should always be zero)
──────────────────────────────
Next steps: [suggestions for unresolved issues]
```

## Scalpr-Specific Recovery

```bash
# Clear Vite cache
rm -rf node_modules/.vite dist && npm run build

# Reinstall all dependencies
rm -rf node_modules package-lock.json && npm install

# Check PixiJS v8 API changes
npm ls pixi.js
```

Use the **build-error-resolver** agent (Haiku model) for fast resolution.
Fix one error at a time. Prefer minimal diffs over refactoring.
