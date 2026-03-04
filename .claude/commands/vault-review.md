---
name: vault-review
description: Audit vault health and suggest improvements
---

# Vault Review Skill

Audit the vault for organizational health and suggest improvements.

## Process

1. **Scan the entire vault structure**
2. **Check for issues:**
   - Orphan notes (no incoming or outgoing links)
   - Notes in `00-Inbox/` older than 7 days (need processing)
   - Missing or outdated index.md files
   - Notes without proper frontmatter
   - Broken `[[wiki-links]]`
   - Ideas with status `active` but no recent updates (stale)

3. **Generate health report:**
   - Total notes by folder
   - Notes needing attention (orphans, stale, unprocessed)
   - Tag usage summary
   - Most/least connected notes

4. **Suggest improvements:**
   - Notes that should be linked together
   - Ideas that could be merged or split
   - Research gaps (ideas without supporting research)
   - Archive candidates (inactive for 30+ days)

5. **Fix what you can:**
   - Update stale index.md files
   - Add missing frontmatter where the type is obvious
   - Suggest (but don't execute) note moves and merges

Present findings as a clear, actionable checklist.
