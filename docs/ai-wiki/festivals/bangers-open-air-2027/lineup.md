# Bangers Open Air 2027 — Announcement Lineup

## Purpose

Official named Bands for **bangers-open-air-2027** before stages and set times exist. The official page groups acts by day, but this remains an **Announcement Lineup** and stores no day or slot fields in the database.

## Festival

- **Dates:** 24–25 April 2027
- **Location:** Memorial da América Latina, São Paulo, Brazil
- **Timezone:** `America/Sao_Paulo`
- **Lineup era:** Announcement Lineup (`features.running_order = false`)
- **Official site:** [bangersopenair.com](https://bangersopenair.com/)
- **Tickets:** [Clube do Ingresso](https://www.clubedoingresso.com/evento/bangersopenair2027)

## Official Source Snapshot

- **Checked:** 2026-12-14
- **Primary:** [official lineup page](https://bangersopenair.com/lineup/)
- **Festival details:** [official information page](https://bangersopenair.com/informacoes/)
- **Official status:** 43 announced acts (22 Saturday, 21 Sunday; 11 → 43); partial lineup
- **Running order:** Not published. Day columns exist, but there are no stage assignments or set times.

## Announced Bands

| Band | Band | Band |
|------|------|------|
| Allen Key | Amon Amarth | Angelus Apatrida |
| Beast In Black | Blaze Bayley | Children Of Bodom |
| Claustrofobia | Cultura Tres | Edguy |
| Edu Falaschi | Eluveitie | Emperor |
| Enforcer | Floor Jansen | Gargant |
| HammerFall | Imminence | John Bush |
| Kanonenfieber | King Diamond | KK's Priest |
| Lacuna Coil | Loss | Madzilla LV |
| Metal Church | Mindflow | Pain Of Salvation |
| Paradise Inc | Phornax | Quiet Riot |
| Rhegia | Rivetskull | Rygel |
| Soen | Soilwork | Taurus |
| The Ocean | The Other | Throw Me To The Wolves |
| Tuatha de Danann | Twilight Force | W.E.T. |
| Ynys Wydryn |  |  |

**Count:** 43.

### Official day buckets (reference only)

- **Saturday 24 April (22):** Edguy, Children Of Bodom, HammerFall, Lacuna Coil, KK's Priest, Quiet Riot, Floor Jansen, Beast In Black, Pain Of Salvation, Soen, John Bush, The Ocean, W.E.T., Twilight Force, The Other, Mindflow, Rivetskull, Allen Key, Rhegia, Phornax, Paradise Inc, Madzilla LV.
- **Sunday 25 April (21):** King Diamond, Amon Amarth, Emperor, Imminence, Kanonenfieber, Soilwork, Eluveitie, Metal Church, Blaze Bayley, Edu Falaschi, Enforcer, Angelus Apatrida, Claustrofobia, Tuatha de Danann, Taurus, Throw Me To The Wolves, Cultura Tres, Rygel, Loss, Ynys Wydryn, Gargant.

These day buckets are not persisted on untimed Band rows. They become slots only after a **Schedule Lineup** exists (day, time, and stage).

## Scope Notes

- Names for the 32 acts added on 2026-12-14 are derived from the official page's card link slugs (the page shows names only inside card images). Spellings such as `Madzilla LV`, `Paradise Inc` and `Cultura Tres` (no accent invented) are unverified; correct them in the seed if the organizers' copy differs.

- This is the São Paulo festival formerly branded Summer Breeze Open Air Brasil, not Summer Breeze Open Air in Germany.
- Twisted Sister and Fear Factory have been discussed as possible returns but are not on the official 2027 lineup page; they are excluded.
- Old artist pages and the site's stale 2026 banner are not evidence of a 2027 booking.

## Relevant Source Files

- `supabase/seed/announcement-festivals-2027.ts` — catalog metadata and 43 untimed Band rows
- `supabase/migrations/20260904000000_announcement_lineup.sql` — nullable slot fields
- `docs/ai-wiki/add-festival-ops.md` — seed (additive) runbook

## Database Preparation

```bash
npm run seed:announcement-festivals-2027 -- --festival bangers-open-air-2027
npm run seed:announcement-festivals-2027 -- --festival bangers-open-air-2027 --plan     # read-only DB diff
npm run seed:announcement-festivals-2027 -- --festival bangers-open-air-2027 --apply
```

Dry-run is default (offline). `--plan` is a read-only diff against the live Festival. `--apply` creates the Festival and inserts Bands when its band set is empty; when Bands already exist it adds names missing from the DB (matched by normalized name, so Band ids and picks are kept) and patches `image_url`. It refuses if the DB holds a Band the seed lacks, and never deletes Bands or picks.

## Promotion to Schedule Lineup

When organizers publish a complete **Schedule Lineup** (day, time, **and** stage), create `stages.md`, replace this flat list with day × stage tables, and use the Phase 49 laptop name-match workflow (`seed:bands:sync`) so Band ids and picks survive. Do **not** persist the day buckets below as `start_time` or `slot_id` until that shape exists. Do **not** rerun `seed:announcement-festivals-2027`. Godlike flips **Lineup era** after verification; the seed never flips era.

## Cross-links

- [Add Festival (Ops)](../../add-festival-ops.md) — seed (additive)
- Not [Summer Breeze Open Air 2026](../summer-breeze-2026/lineup.md) (Germany)
- Sibling 2027 Announcement Lineups: [Wacken](../wacken-2027/lineup.md), [ROCKHARZ](../rockharz-2027/lineup.md), [Epic Fest](../epic-fest-2027/lineup.md)

## Edge Cases & Gotchas

- Official day columns are **Lineup wiki** footnotes only. Untimed Band rows have null `slot_id` / `stage` / `start_time` / `end_time`.
- Rumored returns (Twisted Sister, Fear Factory) and stale 2026 site chrome are not bookings.
- Timezone is `America/Sao_Paulo`, not `Europe/Berlin`.
- One normalized name per Festival; duplicates are an operator error.

## Open Questions

- Stage names for Memorial da América Latina 2027 are unpublished; do not invent them.

**Last updated:** 2026-09-04 — Phase 49 Announcement Lineup (11 named Bands).
