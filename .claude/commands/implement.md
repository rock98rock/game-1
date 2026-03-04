---
description: Execute the next pending task from the plan — the core coding workflow
---

# Implement

Execute implementation tasks for Voltik.

## Your Task

1. Run TaskList to see all pending tasks
2. Find the **lowest-ID unblocked pending task** (no blockedBy, or all blockedBy completed)
3. Run TaskGet on that task to read full description and acceptance criteria
4. Mark it `in_progress` with TaskUpdate
5. **Implement the task:**
   - Read existing code that this task depends on
   - Write/edit the code following the rules in `.claude/rules/`
   - Follow PixiJS v8 patterns (tree-shake imports, reuse Graphics, shallow containers)
   - Follow game logic rules (explicit state transitions, consistent P&L math)
   - Follow performance rules (no `new` in ticker, object pooling, circular buffers)
6. After implementation, run a quick self-check:
   - `npm run typecheck` — must pass
   - Scan your changes against the code-reviewer checklist mentally
7. Mark the task `completed` with TaskUpdate
8. Run TaskList again — if more tasks are unblocked, ask:
   > "Task [name] done. Next up: [next task name]. Continue?"

## Rules

- **One task at a time.** Don't batch multiple tasks.
- **No scope creep.** Only build what the task description says.
- **Test as you go.** If a Vitest test file exists for the module, run it after changes.
- **If blocked:** Don't guess. Create a new task describing the blocker and ask the user.

## If no tasks exist

Say:
> "No tasks found. Run `/plan [feature name]` first to create a plan."
