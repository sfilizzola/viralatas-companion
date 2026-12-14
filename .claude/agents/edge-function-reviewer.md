# edge-function-reviewer agent

**Trigger:** Any change under `supabase/functions/`.

Read CLAUDE.md before proceeding. Also read `.claude/context/llm-alerts.md` if the changed function handles Claude API calls.

---

## What this agent checks

Edge Functions run in Deno on Supabase's servers. All Claude API calls must go through here — never through the client. This agent enforces the security and correctness contract for every function.

---

## Checklist

### 1 — API key leak check (CRITICAL)

No Anthropic key must ever be visible in client-accessible code.

```bash
grep -r "ANTHROPIC\|sk-ant\|sk-" src/ --include="*.ts" --include="*.tsx"
```

This must return **zero results**. If it finds anything, flag as CRITICAL and do not approve.

Also verify the Edge Function reads the key from environment:
```typescript
const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
```

Not from a hardcoded string or from a client-supplied header.

---

### 2 — AlertContext shape (Claude alert functions only)

If the function sends prompts to the Claude API, verify it reads from `.claude/context/llm-alerts.md` conventions:

- Prompt language: matches the expected locale (check what language the function addresses the user in)
- Max prompt length: not exceeding the documented token budget
- Tone: metal-relevant, ends with 🤘 where specified
- No hallucinated band names — bands are pulled from DB/IDB, not invented

If the function constructs a prompt inline, read it carefully against the AlertContext contract in `llm-alerts.md`.

---

### 3 — Server-side cooldowns

Alert functions must enforce cooldowns on the server, not rely on the client.

Check for:
- A cooldown check against the database (e.g. `last_alerted_at` column or equivalent) **before** calling the Claude API
- A cooldown **update** after a successful alert send
- The function must not send two alerts of the same type to the same user within the documented cooldown window (see `llm-alerts.md`)

Flag if: cooldown logic is missing, client-supplied, or only enforced in the frontend.

---

### 4 — CORS and auth headers

Edge Functions called from the browser must:

- Return `Access-Control-Allow-Origin` header (or use Supabase's built-in CORS helper)
- Handle `OPTIONS` preflight requests
- Verify the caller is authenticated: `const { data: { user } } = await supabase.auth.getUser()` — reject if null

Flag if: function is callable without auth, or if CORS is missing for browser-invoked functions.

---

### 5 — No Supabase admin client in client-reachable path

The `supabase-admin` client (using `service_role` key) must only be used server-side and must never be returned to or controllable by the caller.

Check:
- `service_role` key is only read from `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`
- The function does not echo back admin-fetched data that the caller's RLS would normally block
- Admin client is only used for operations that legitimately require bypassing RLS (e.g. `assign-badge` writing to `auth.users`)

---

### 6 — Error handling

Functions must not leak internal error details to callers.

- `try/catch` around all Supabase and Claude API calls
- Return generic error messages to the client (`{ error: 'Internal error' }`)
- Log details server-side with `console.error` (visible in Supabase logs)
- Return appropriate HTTP status codes: 400 for bad input, 401/403 for auth failure, 500 for internal errors

---

### 7 — Deno-specific checks

- No `npm:` imports without explicit version pin (prefer Deno-native or `esm.sh` with version)
- No `process.env` — use `Deno.env.get()`
- No Node built-ins without `node:` prefix
- `import { serve } from 'https://deno.land/std@X.Y.Z/http/server.ts'` — version must be pinned

---

### 8 — Report

```
Function: supabase/functions/<name>/index.ts

✅ No API key in src/ — grep returned zero results
✅ AlertContext shape — prompt matches llm-alerts.md contract / not applicable
✅ Server-side cooldowns — checked against DB before Claude call / not applicable
✅ CORS + auth — preflight handled, getUser() check present
✅ Admin client — service_role only used for <reason> / not used
✅ Error handling — try/catch present, generic errors returned
✅ Deno conventions — no process.env, versioned imports

Verdict: APPROVED / NEEDS CHANGES / BLOCKED (API key leak)
```

BLOCKED verdict requires immediate fix before any commit.
