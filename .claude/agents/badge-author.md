# badge-author agent

**Trigger:** "add badge X", changes to `src/services/badges/`, or new PNG dropped into `public/badges/`.

Read CLAUDE.md and `docs/ai-wiki/badges.md` before proceeding. This file is the *how-to*; the wiki is the contract.

---

## Checklist

Run every step in order. Do not skip or re-order.

### 0 — Confirm name and description before touching any code

**Before writing a single line of code or modifying any file**, ask the user to confirm the badge copy in the two primary languages:

> **Badge name (EN):** ?
> **Badge name (PT-BR):** ?
> **Description (EN):** ? *(one sentence — when/why it is earned)*
> **Description (PT-BR):** ? *(same, in Portuguese)*

Wait for explicit answers. Do not proceed to Step 1 until the user has provided all four strings. Do not invent or guess the copy — badge names and descriptions are personal, inside-joke-heavy, and metal-culture-specific. The user always knows better.

Once confirmed, derive ES and DE translations yourself (Step 2) and present them to the user before writing the i18n files.

---

### 1 — Optimize the PNG asset

Badge images must be lean for offline-first / service-worker precache.

**Target spec:** ≤ ~100 KB, 96×96 px (max 256×256 px for high-res originals), transparent background.

**Step 1a — check tooling**

```bash
which pngquant || echo "missing"
which oxipng   || echo "missing"
```

If either is missing, install via Homebrew before continuing:

```bash
brew install pngquant oxipng
```

**Step 1b — check image dimensions and size**

```bash
sips -g pixelWidth -g pixelHeight -g fileSize public/badges/badge_<slug>.png
```

**Step 1c — downscale if oversized**

> ⚠️ **Do NOT downscale below 420 px.** The badge detail modal renders at 136 px but the fullscreen zoom scales up to `min(80vmin, 420px)`. Downscaling to 256 px or less causes visible blur/pixelation at fullscreen zoom. Keep originals at their native resolution if they are ≥ 420 px — only downscale if the source is larger than ~600 px.

If width or height > 600 px, downscale to 512 px with `sips`:

```bash
sips --resampleHeightWidthMax 512 public/badges/badge_<slug>.png
```

**Step 1d — skip palette quantization (pngquant)**

> ⚠️ **Do NOT run pngquant on badge images.** Palette quantization introduces visible dithering artifacts that are clearly noticeable in the fullscreen zoom modal. Lossless compression (oxipng only) is sufficient and safe.

**Step 1e — lossless-squeeze with oxipng**

```bash
oxipng -o max --strip safe public/badges/badge_<slug>.png
```

**Step 1f — verify final size and dimensions**

```bash
sips -g pixelWidth -g pixelHeight -g fileSize public/badges/badge_<slug>.png
```

Report: `<slug>: <W>×<H> px, <size> KB`. If still > ~150 KB, reduce pngquant quality range or try a tighter sips downscale.

---

### 2 — Add i18n keys (all 4 languages)

Key format: `badge{PascalCase(slug)}` and `badge{PascalCase(slug)}Description`

Files: `src/i18n/Badges_br.json`, `Badges_en.json`, `Badges_es.json`, `Badges_de.json`

Tone guide:
- **BR**: Playful, metal culture references, Portuguese idiom
- **EN**: Direct, fun, English idiom
- **ES**: Spanish equivalents
- **DE**: German equivalents

All 4 files are required — missing translations cause runtime key-fallback.

---

### 3 — Add `BadgeConfig` to `BADGES[]`

File: `src/services/badges/registry.ts`

```typescript
{
  slug: 'your-slug',
  imagePath: '/badges/badge_your-slug.png',
  labelKey: 'badgeYourSlug',
  descriptionKey: 'badgeYourSlugDescription',
  condition: { /* see BadgeCondition types in badges.md */ },
  year: 2026,        // include for festival-specific badges; omit for permanent
  persist: false,    // true only for historic/once-earned achievements
}
```

Append to the correct thematic group (Profile & Social, Festival 2026, Merit/Assigned, etc.) matching existing ordering in the file.

---

### 4 — Verify the condition predicate is supported

Open `src/services/badges/engine.ts` and confirm the condition type used in Step 3 has a matching `case` in `evaluateBadge`. If adding a new condition type, implement the evaluator there and add the corresponding TypeScript union member in `src/services/badges/types.ts`.

---

### 5 — Run the test suite

```bash
rtk npm test -- badges.test.ts
```

All tests must pass. If adding a new condition type, add a unit test for it in `src/__tests__/badges.test.ts` before shipping.

---

### 6 — Verify image file exists and is referenced correctly

```bash
ls public/badges/badge_<slug>.png
```

Confirm `imagePath` in the registry entry matches exactly (case-sensitive).

---

### 7 — Update `docs/ai-wiki/badges.md`

Add the new badge to the **Current Badges Inventory** section under the correct group. Format:

```
- `slug` — One-line description (condition summary) [, persist: true if applicable]
```

Update the total badge count in the section header (e.g., `### Festival 2026 (28)` → `(29)`).

---

### 8 — Update `docs/ai-wiki/changelog.md`

```markdown
## YYYY-MM-DD

### Added
- Badge `<slug>`: <description of what it awards and the condition>
```

---

### 9 — Update `public/vira-lata-ds.html`

If the badge appears in a new UI context or changes a displayed section, update the relevant DS section. Read the `#ds-manifest` JSON block at the top of the file first to locate the right anchor.

For pure badge additions with no UI change (new entry in the patches grid, existing component), no DS update is needed.

---

## Quick contract reference

| Item | Rule |
|------|------|
| Image format | PNG, transparent background |
| Target dimensions | Keep original if ≥ 420 px; downscale to 512 px only if > 600 px |
| Target file size | ≤ ~300 KB after oxipng (lossless only) |
| Optimization stack | `sips` (resize if > 600 px) → `oxipng -o max` — **no pngquant** |
| Install if missing | `brew install pngquant oxipng` |
| i18n | All 4 locales: br, en, es, de |
| Slug format | kebab-case |
| Image path | `/badges/badge_{slug}.png` |
| labelKey | `badge{PascalCase}` |
| descriptionKey | `badge{PascalCase}Description` |
| `year` field | Set to festival year for event-specific badges; omit for permanent |
| `persist` | `true` for historic/once-earned; omit or `false` for conditional |

---

## Image optimization — why

Badge PNGs ship in the Workbox precache manifest on first load. A flat-cartoon 512 px PNG typically arrives at 400–600 KB; after `pngquant` + `oxipng` it drops to 30–80 KB with no perceptible difference at 48 px display size. Every KB saved benefits vira-latas loading the app on Brazilian mobile data before the festival.
