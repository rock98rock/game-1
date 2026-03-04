---
description: Run full verification — typecheck + tests + review in one pass
---

# Verify

Run the full verification loop for Voltik.

## Your Task

Run these checks **in order** — stop on first failure:

### 1. TypeScript Check
```bash
npm run typecheck
```
If errors: fix them, then re-run. Do not proceed until clean.

### 2. Unit Tests (if they exist)
```bash
npm run test -- --run 2>/dev/null || echo "No tests configured yet"
```
If tests fail: fix them or flag to user.

### 3. Game Code Review
Run the `code-reviewer` agent on all files changed since last commit:
```bash
git diff --name-only HEAD
```
Focus on HIGH confidence issues only. Report using the code-reviewer output format.

### 4. Performance Scan
Run the `perf-analyzer` agent on any files in `src/game/` or `src/core/` that were changed.
Only flag issues that would cause frame drops on mobile.

### 5. Bundle Size Check (optional, if build is set up)
```bash
npm run build 2>/dev/null && ls -lh dist/assets/*.js 2>/dev/null || echo "Build not configured yet"
```

## Output

```
## Verify Results

| Check        | Status | Notes |
|-------------|--------|-------|
| TypeScript  | PASS/FAIL | [details] |
| Tests       | PASS/FAIL/SKIP | [details] |
| Code Review | X issues | [summary] |
| Performance | X issues | [summary] |
| Bundle Size | XXX KB | [vs 500KB target] |

### Issues to Fix
1. [issue] — [file:line]

### Verdict: PASS / NEEDS FIXES
```

If PASS: suggest `/playtest` or `/commit`.
If NEEDS FIXES: list exactly what to fix, then say "Fix these, then run `/verify` again."
