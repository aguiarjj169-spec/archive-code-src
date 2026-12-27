---
name: dsn-color-systems
description: "Design accessible dark-first palettes: layered surfaces, one accent, semantic colors and documented contrast ratios."
---

# Color Systems & Palettes

Dark UIs need layered grays instead of pure black, a single accent hue, and semantic status colors. Build the palette in OKLCH/HSL ramps, check contrast, and keep saturation low for large surfaces.

**Category:** Design & UI

## When to use

- The job touches: Design accessible dark-first palettes: layered surfaces, one accent, semantic colors and documented contrast ratios.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Pick a base hue for neutrals (slightly blue/violet gray reads modern on dark) and build a 9-step ramp from bg to light text.
2. Choose one accent hue (e.g., 250-265 purple or 200-215 cyan) and derive hover/active/pressed steps.
3. Define semantic colors: success green, warning amber, danger red, info blue, each with a low-alpha background tint variant.
4. Check WCAG contrast: body text >= 4.5:1 on surfaces, large text/UI elements >= 3:1; document ratios.
5. Export as tokens (hex/IM_COL32) in a single palette file used by UI, overlays and marketing assets.

## Technical playbook

- **Layered dark:** bg0 #0F1115, bg1 #161A21, bg2 #1E232C, border #2A303B, text #E6E9EF, muted #8B93A1 - example of a coherent ramp.
- **One accent:** Multiple saturated hues fight for attention; keep accent only for active/interactive emphasis.
- **Tints for status:** Use 12-18% alpha fills for badges/alerts with full color text/border, not fully saturated blocks.
- **Do not rely on hue alone:** Pair status color with icon/text (e.g., 'ON' label, checkmark) for colorblind users.
- **Overlay legibility:** Overlay colors over noisy game scenes need borders/shadows or backing panels to stay readable.

## Quality gates

- [ ] Palette file contains every color token used; no orphan hex values.
- [ ] Body text contrast >=4.5:1, large text/controls >=3:1 documented.
- [ ] Status colors paired with label/icon, not color-only.
- [ ] Palette consistent across menu, overlay and screenshots.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-imgui-theming` - ImGui Theming Systems
- `dsn-typography-dark` - Typography for Dark UIs
- `dsn-iconography` - Iconography & Asset Pipeline
