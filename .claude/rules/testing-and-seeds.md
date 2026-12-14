---
description: Test commands, seed scripts and manual test recipes
paths:
  - "src/__tests__/**"
  - "supabase/seed/**"
  - "vitest.config.ts"
---

# Testing and seed scripts

Conventions and coverage: `docs/ai-wiki/testing.md`.

- `npm test` / `npm run test:coverage` (vitest, tests in `src/__tests__/`).
- `npm run lineup:check-official`: fetch wacken.com JSON, diff vs the festival lineup wiki (exit 0/1/2). `--lineup` writes the wiki; `--complete` also patches `bands.ts`. Then `seed:bands:sync`.
- `npm run seed:bands:sync`: non-destructive lineup sync (dry run by default, `--apply` to write).
- `npm run seed:test-users` / `seed:test-users:delete`: disposable test vira-latas.
- `npm run seed:live-now`: time-shift bands for live preview testing.
- Destructive scripts (`seed:bands`, `festival:reset`): see `supabase.md` rule; never against prod without confirmation.

Manual checks:
- **Offline:** DevTools -> Network -> Offline -> browse schedule -> check picks.
- **Realtime:** two browser windows; pick in one, count updates in the other within ~3 s.
- **Announcement sync:** post online, go offline, refresh; it must still show from IndexedDB.
