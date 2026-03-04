---
description: Review game code for performance, correctness, and PixiJS best practices
---

# Game Code Review

Review the following for game-specific issues: $ARGUMENTS

## Your Task

### 1. Identify Files to Review
If `$ARGUMENTS` is empty, review all files changed since last commit:
```bash
git diff --name-only HEAD
```
If no commits yet, review all `.ts` files in `src/`.

### 2. Run Review Checks
Use the `code-reviewer` agent. Focus areas in priority order:

1. **Game-breaking bugs** — Wrong P&L calculation, broken state machine, match logic errors
2. **Performance killers** — Object allocation in game loop, missing object pooling, unnecessary redraws
3. **PixiJS anti-patterns** — Full library imports, wrong container hierarchy, texture leaks
4. **Touch input issues** — Missing pointer event cleanup, wrong hit areas, multitouch conflicts
5. **TypeScript issues** — `any` types, missing null checks

### 3. Output Format

```
## Game Review: [scope]

### Issues Found: X

[For each issue, use code-reviewer format:]
## [SEVERITY] Issue Title
**File:** path:line | **Confidence:** HIGH | **Impact:** Performance/Correctness/Memory/UX
Description + fix suggestion.

### Summary
- Critical: X | Warning: X | Info: X

### Next Step
[If issues found]: Fix issues, then run `/verify`
[If clean]: Ready for `/playtest` or `/commit`
```
