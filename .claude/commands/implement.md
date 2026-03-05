---
description: Execute the next pending task from the plan — the core coding workflow
---

# Implement

Execute implementation tasks for Scalpr.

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
8. **Update the plan file** — see Plan Progress Tracking below
9. Run TaskList again — if more tasks are unblocked, **immediately continue** to the next task. Do NOT ask "Continue?" — just proceed. Print a brief one-line status (e.g., "Task 1 done. Moving to Task 2: [name]") and keep going until all tasks are complete or you hit a blocker.

## Plan Progress Tracking

After completing a task, update the active plan file in `docs/plan/` to reflect progress:

1. **Find the active plan:** Read the most recent `.md` file in `docs/plan/`
2. **Mark the completed task:** Change the task heading or add a status marker:
   - Add `[DONE]` prefix to the task heading: `### Task N: Name` → `### [DONE] Task N: Name`
   - If the task heading already has `[DONE]`, skip
3. **Update the plan status line** at the top if all tasks are complete:
   - Change `> **Status:** Approved` → `> **Status:** Complete`
4. **Keep it minimal** — don't rewrite task content, just mark status

Example:
```markdown
### [DONE] Task 1: Stage Layer Split    ← completed
### [DONE] Task 2: IScreen.onEnter()    ← completed
### Task 3: Sound Manager               ← next up
```

## Rules

- **One task at a time, but auto-continue.** Implement tasks sequentially without pausing for confirmation.
- **No scope creep.** Only build what the task description says.
- **Test as you go.** If a Vitest test file exists for the module, run it after changes.
- **If blocked:** Don't guess. Create a new task describing the blocker and ask the user.

## If no tasks exist

Say:
> "No tasks found. Run `/plan [feature name]` first to create a plan."
