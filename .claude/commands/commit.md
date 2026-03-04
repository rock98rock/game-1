---
description: Stage and commit changes with a conventional commit message
---

# Commit

Commit the current changes to git.

## Your Task

1. Run `git status` to see what's changed
2. Run `git diff` to review staged + unstaged changes
3. Run `git log --oneline -5` to see recent commit style (if any commits exist)
4. **Check quality gate:** Has `/verify` been run recently? If unsure, run a quick typecheck:
   ```bash
   npm run typecheck 2>/dev/null || echo "typecheck not configured"
   ```
5. Stage relevant files (specific files, not `git add -A`):
   - Never stage `.env`, credentials, or `node_modules/`
   - Stage source files, tests, config changes
6. Write a conventional commit message:
   - `feat:` — new feature or game mechanic
   - `fix:` — bug fix
   - `refactor:` — code restructure, no behavior change
   - `perf:` — performance optimization
   - `test:` — adding/updating tests
   - `chore:` — config, deps, tooling
   - `style:` — visual/UI polish (not code style)
7. Create the commit

## Commit Message Format
```
type: brief description of what changed

[optional body explaining WHY, not WHAT]

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
```

## After Committing
Report: "Committed: [message]. Next: continue with `/implement` or start a new feature with `/plan`."
