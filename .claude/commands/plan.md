---
description: Plan a feature implementation for Voltik — creates trackable tasks
---

# Plan Feature

Plan the implementation for: $ARGUMENTS

## Your Task

1. Read the MVP scope from **both** locations (try each):
   - `./MVP-Scope.md` (local copy in project root)
   - `/Users/rock/Documents/mindcave/rock-mindcave/04-Projects/Voltik/MVP-Scope.md` (vault)
2. Identify which user story (US-01 → US-10) and which week (1-4) this belongs to
3. **Scope guard:** If feature is in WON'T-HAVE list, stop and say so. If SHOULD-HAVE, flag priority.
4. Check existing code in `src/` to understand what's already built
5. Break the feature into ordered, testable tasks (each <2 hours)
6. Identify dependencies and blockers
7. **Create tasks** using TaskCreate for each implementation step — this is critical for tracking
8. Set task dependencies using TaskUpdate with `addBlockedBy` where needed

## Output Format

For each task, create a TaskCreate with:
- **subject**: Imperative task name with size tag, e.g. "Build chart price buffer (S)"
- **description**: What to build, acceptance criteria, which files to create/modify
- **activeForm**: Present continuous, e.g. "Building chart price buffer"

Then provide a summary:
```
## Plan: [Feature Name]
**User Story:** US-XX | **Week:** X | **Total tasks:** N

### Task Sequence
1. [Task name] (S) — blocked by: none
2. [Task name] (M) — blocked by: #1
...

### Next Step
Run `/implement` to start executing these tasks in order.
```
