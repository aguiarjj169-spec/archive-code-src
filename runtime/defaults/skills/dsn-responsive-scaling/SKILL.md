---
name: dsn-responsive-scaling
description: "Make menus, overlays and showcase pages render correctly from 1280x720 to 4K/ultrawide and at 125-200% DPI scaling."
---

# Responsive & Multi-Resolution Scaling

Scaling breaks when you use hard-coded pixels or assume one resolution. Decide a DPI strategy (per-monitor v2 + font scale), scale layout constants relative to base or use logical sizes, and test a resolution/DPI matrix.

**Category:** Design & UI

## When to use

- The job touches: Make menus, overlays and showcase pages render correctly from 1280x720 to 4K/ultrawide and at 125-200% DPI scaling.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Declare DPI awareness in the manifest or via SetProcessDpiAwarenessContext(PER_MONITOR_AWARE_V2) at startup.
2. Compute a scale factor from monitor DPI (dpi/96) and font settings; scale ImGui font sizes and layout constants through it.
3. For overlays and ESP, derive sizes from screen height (e.g., font/box thickness proportional) and use viewport dimensions from the game.
4. Test at 1280x720, 1920x1080, 2560x1440, 3840x2160 and 150%/200% DPI, plus 21:9 width.
5. Clamp menu width/height to viewport with scrolling; keep close buttons and hotkey hints reachable.

## Technical playbook

- **Per-monitor DPI:** PER_MONITOR_AWARE_V2 handles multi-monitor mixed DPI; older APIs blur on drag between monitors.
- **Font scaling:** ImGui fonts should be loaded at scaled sizes (or ImGui 1.92 dynamic font scaling) for crisp text; tiny atlas fonts look blurry.
- **Layout units:** Multiply padding/width tokens by uiScale; keep minimum hit targets 24px physical.
- **Overlay coordinate space:** Viewport size and DPI affect W2S mapping: compute in game's render resolution, draw in overlay's physical pixels.
- **Ultrawide:** Center UI using actual display work area; don't assume 16:9 for menu centering.

## Quality gates

- [ ] UI verified at 720p, 1080p, 1440p and 4K with no clipping.
- [ ] DPI scaling 100/125/150/200% produces crisp fonts and correct hit areas.
- [ ] Overlay elements align with game at ultrawide aspect ratio.
- [ ] Menu fits vertically with scrolling when viewport is short.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-motion-design` - Motion & Micro-interactions
- `dsn-visual-hierarchy` - Visual Hierarchy & Affordance
- `dsn-marketing-assets` - Screenshot & Marketing Assets
