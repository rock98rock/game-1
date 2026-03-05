---
description: "Security rules: input validation, secret management, client-side safety"
alwaysApply: true
---

# Security Rules

## Client-Side Game Security

Scalpr is a client-side game — all game logic runs in the browser. Security priorities:

1. **No hardcoded secrets** — API keys, tokens, or credentials never in source code
2. **Input sanitization** — Validate all external data (future: multiplayer, leaderboards)
3. **No eval or innerHTML** — Never execute dynamic strings
4. **CSP-safe code** — No inline scripts, no dynamic script injection
5. **Safe dependencies** — Audit npm packages before adding

## Secret Management

```typescript
// NEVER: Hardcoded secrets
const apiKey = "sk-xxxxx"

// ALWAYS: Environment variables (for any future API integration)
const apiKey = import.meta.env.VITE_API_KEY

if (!apiKey) {
  throw new Error('VITE_API_KEY not configured')
}
```

## Before ANY Commit

- [ ] No hardcoded secrets (API keys, passwords, tokens)
- [ ] No `eval()`, `Function()`, or dynamic code execution
- [ ] No `innerHTML` with user/external data
- [ ] Dependencies are from trusted sources
- [ ] `.env` files are in `.gitignore`
- [ ] No sensitive data in `console.log` statements

## PWA/Capacitor Security (Future)

When adding PWA or Capacitor:
- Enforce HTTPS
- Set proper Content-Security-Policy headers
- Validate any data from localStorage/IndexedDB
- Sanitize any data displayed from external sources (leaderboards, usernames)

## If Security Issue Found

1. STOP immediately
2. Use **security-reviewer** agent for analysis
3. Fix before continuing
4. Check for similar patterns elsewhere in codebase
