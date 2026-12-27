---
name: dsn-iconography
description: "Design or select a consistent icon set and embedded asset pipeline (PNG/SVG/font icons) for ImGui and web UIs."
---

# Iconography & Asset Pipeline

Icons speed scanning in dense tool UIs. Use one family (Lucide/Phosphor/Tabler or custom), consistent stroke width and size grid, and a single pipeline that embeds them into the binary or loads with fallbacks.

**Category:** Design & UI

## When to use

- The job touches: Design or select a consistent icon set and embedded asset pipeline (PNG/SVG/font icons) for ImGui and web UIs.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. List icon needs: tabs (visuals, aim, misc, settings), actions (save, reset, keybind, close), status (warning, success, danger).
2. Pick a 20-24px grid icon set with consistent 1.5-2px stroke; download SVGs and normalize viewBox/color.
3. Rasterize SVG to PNG at 2x sizes for ImGui (ImGui does not render SVG natively) or embed as font glyphs.
4. Embed assets via byte arrays or load from a single assets folder next to the config; cache textures by name.
5. Verify legibility at small sizes and tint icons with current text color for active/inactive states.

## Technical playbook

- **One family:** Mixing filled and outline icon sets makes UI look stitched together; keep to one family plus custom logo.
- **Raster sizes:** Generate at exactly 20/24/32/48px for crisp rendering; avoid scaling large PNGs down in ImGui.
- **Tint:** Use white/alpha PNG and draw with ImGui::Image tint color for theme-aware states.
- **Fallback:** If texture missing, render text label instead of broken image; log missing asset in dev builds.
- **Pipeline:** Keep source SVGs in design/, generated PNGs/headers in build step; never hand-edit generated pixel data.

## Quality gates

- [ ] Icon set consistent in stroke and optical size across tabs and actions.
- [ ] Icons crisp at 1x and 2x scale and tint correctly per state.
- [ ] Assets embedded or resolved reliably when launched from any cwd.
- [ ] Missing-asset fallback exists and logs in dev mode.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-typography-dark` - Typography for Dark UIs
- `dsn-design-tokens` - Design Tokens & Systems
- `dsn-component-library` - Component Library Patterns
