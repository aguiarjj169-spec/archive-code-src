---
name: dsn-typography-dark
description: "Pick fonts, sizes, weights and line-heights that stay crisp in ImGui and web dark interfaces."
---

# Typography for Dark UIs

Dark interfaces make thin fonts look broken and small text hard to read. Use a clean UI sans at 14-16px body, medium weight for labels, monospace for numbers/code, and avoid excessive font sizes.

**Category:** Design & UI

## When to use

- The job touches: Pick fonts, sizes, weights and line-heights that stay crisp in ImGui and web dark interfaces.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Choose a UI font with good dark-mode hinting and clean numerals (Inter, Segoe UI Variable, SF Pro, DejaVu Sans).
2. Set a type scale: caption 12px, body 14px, label 15-16px, section title 18-20px, page title 24-28px.
3. Use font weight/color (not size alone) to create hierarchy; keep body text at normal/medium weight for readability on dark.
4. Use tabular/monospace numerals for stats/debug values (FPS, coordinates, distances).
5. Load fonts at exact pixel sizes for ImGui; ensure font atlas includes needed glyph ranges (Latin, symbols).

## Technical playbook

- **Sizes on dark:** Thin weight at 12px on dark looks blurry; prefer regular/medium >=13-14px for body.
- **Line height:** 1.4-1.5x font size for multi-line text; 1.2 for compact labels.
- **Contrast hierarchy:** Primary text #E6E9EF, secondary #A7AEBB, muted #7C8494 - use color tiers before shrinking size.
- **Font atlas:** ImGui 1.92 dynamic fonts or classic atlas with explicit ranges; GlyphRangesDefault misses symbols/bullets.
- **Numbers alignment:** Tabular numerals in stat tables avoid jitter when values change each frame.

## Quality gates

- [ ] Type scale documented and used consistently in menus and mockups.
- [ ] Body text readable on dark at 100% and 125% scaling.
- [ ] Symbols/glyphs render (no '?' boxes) in ImGui atlas.
- [ ] Changing numbers don't shift layouts (tabular numerals or fixed widths).
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-color-systems` - Color Systems & Palettes
- `dsn-iconography` - Iconography & Asset Pipeline
- `dsn-design-tokens` - Design Tokens & Systems
