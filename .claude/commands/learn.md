# Learn — Extract Reusable Patterns

Analyze the current session and extract patterns worth saving for future sessions.

## When to Run

Run `/learn` when you've solved a non-trivial problem during the session — a debugging technique, PixiJS workaround, performance fix, or game design pattern.

## What to Extract

1. **PixiJS v8 Patterns** — API quirks, rendering tricks, performance fixes
2. **Game Logic Patterns** — State machine techniques, P&L edge cases, bot AI patterns
3. **Build/Config Fixes** — Vite config, tsconfig, dependency resolution
4. **Performance Insights** — What caused frame drops, what fixed them
5. **Testing Patterns** — Vitest tricks for game logic, seedable test patterns

## Process

1. Review the session for the most valuable/reusable insight
2. Draft a pattern file
3. Ask the user to confirm before saving
4. Save to project memory

## Output Format

Create a note at `~/.claude/skills/learned/[pattern-name].md`:

```markdown
# [Descriptive Pattern Name]

**Extracted:** YYYY-MM-DD
**Context:** Voltik — [which system this applies to]

## Problem
[What problem this solves — be specific]

## Solution
[The pattern/technique/workaround]

## Example
[Code example from the session]

## When to Use
[Trigger conditions — what should activate this pattern]
```

## What NOT to Extract

- Simple typo fixes or syntax errors
- One-time issues (specific version conflict resolved)
- Patterns already documented in `.claude/rules/`
- Obvious PixiJS usage documented in the v8 API

## Focus On

- Patterns that will save >10 minutes next time
- PixiJS v8 gotchas (lots of API changes from v7)
- Game-specific tricks (deterministic testing, state machine edge cases)
- Performance optimizations with measured impact
