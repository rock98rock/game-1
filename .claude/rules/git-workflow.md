---
description: "Git workflow: commit conventions, branching, PR process"
alwaysApply: true
---

# Git Workflow

## Commit Message Format

```
<type>: <description>

<optional body>
```

Types: `feat`, `fix`, `refactor`, `test`, `perf`, `chore`

Examples:
- `feat: add chart engine with rolling price buffer`
- `fix: correct P&L calculation rounding at match end`
- `perf: reuse Graphics object for chart line rendering`
- `test: add state machine transition tests`
- `refactor: extract charge calculation into pure function`

## Branching

- `main` — always deployable
- `feat/<feature-name>` — feature branches (e.g., `feat/chart-engine`)
- `fix/<bug-description>` — bug fix branches

## Before Committing

1. Run `/verify` — TypeCheck + Tests + Review + Perf scan must pass
2. No `console.log` in committed code
3. No `any` types
4. No hardcoded secrets
5. No TODO comments without a task reference

## Before Pushing

1. All tests pass locally
2. Build succeeds (`npm run build`)
3. Bundle size within 500KB target
4. Review diff: `git diff HEAD~1`
