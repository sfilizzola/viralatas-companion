---
description: UI conventions, design system sync and copy rules
paths:
  - "src/components/**"
  - "src/pages/**"
  - "src/ui/**"
  - "src/i18n/**"
  - "**/*.css"
  - "public/vira-lata-ds.html"
---

# UI, design system and copy

- **Design system is a living spec:** any UI element added, changed or removed must update the matching section of `public/vira-lata-ds.html`. Read the `#ds-manifest` JSON at the top first (it indexes sections, tokens, components) and keep it in sync.
- **Dark mode is mandatory** (it is a metal app).
- **Copy:** say "vira-latas", not "crew", in user-facing text and localization files. Internal identifiers and schema names may keep `crew`.
- **i18n:** four locales (`br`, `en`, `es`, `de`); every new string goes in all four.
- UI pipeline: `huashu-design` prototype (`docs/superpowers/prototypes/<slug>/`, not committed) -> user locks variant -> `frontend-design` implements in `src/` + DS section.
- Wiki pages follow `.claude/context/wiki-template.md`.
