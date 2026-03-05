---
description: Pre-flight checks + launch game for playtesting in browser
---

# Playtest

Launch Scalpr for playtesting with pre-flight checks.

## Your Task

### 1. Pre-flight Checks
Run these before launching — fail fast:

```bash
npm run typecheck
```
If TypeScript errors exist, report them and stop. Say "Fix these first, or run `/verify`."

### 2. Launch Dev Server
Check if already running:
```bash
tmux has-session -t scalpr 2>/dev/null && echo "RUNNING" || echo "NOT RUNNING"
```

If not running:
```bash
tmux new-session -d -s scalpr "cd $(pwd) && npm run dev"
```
Wait 2 seconds, then verify it started:
```bash
tmux capture-pane -t scalpr -p | tail -5
```

### 3. Report

```
## Playtest Ready

**URL:** http://localhost:5173
**Server:** Running in tmux session `scalpr`

### Quick Test Checklist
- [ ] Chart renders and animates continuously
- [ ] Touch zones respond (hold UP/DOWN)
- [ ] Charge bar fills on hold
- [ ] Play enters on release
- [ ] P&L ticks in real-time
- [ ] Tap to close works
- [ ] Bot enters/exits plays
- [ ] Timer counts down
- [ ] Match end reveals bankrolls

### Useful Commands
- Attach to server logs: `tmux attach -t scalpr`
- Chrome mobile emulation: Cmd+Shift+M
- Kill server: `tmux kill-session -t scalpr`

### After Playtesting
Run `/verify` to check for issues, or `/commit` when satisfied.
```
