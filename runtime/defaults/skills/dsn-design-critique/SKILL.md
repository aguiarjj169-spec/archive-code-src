---
name: dsn-design-critique
description: "Review UI work systematically: consistency, hierarchy, accessibility, state coverage, performance and parity against the design."
---

# Design Critique & QA

Critique is a checklist plus evidence. Review screenshots at target sizes and DPI, verify tokens and component usage, check color contrast, keyboard access, loading/error/empty states and pixel parity with the mockup.

**Category:** Design & UI

## When to use

- The job touches: Review UI work systematically: consistency, hierarchy, accessibility, state coverage, performance and parity against the design.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Capture screenshots of every screen/state at 100%, 125% and target resolutions (720p/1080p).
2. Check consistency: tokens used, spacing on scale, icon family, typography scale, terminology and capitalization.
3. Check hierarchy and affordance: primary action obvious, states visible, no clipped text or misaligned rows.
4. Check accessibility: contrast ratios, keyboard path, labels for icons, color not sole indicator of status.
5. Record issues with severity (blocker/major/minor) and screenshot evidence; re-review after fixes.

## Technical playbook

- **Token audit:** Grep for raw hex/px values in UI code; every remaining value should be justified.
- **State coverage:** Every control checked in default, hover, active, disabled, error states; every page in empty/loading/error.
- **Contrast:** Measure text/background pairs with a contrast tool; below 4.5:1 body is a blocker.
- **Pixel parity:** Overlay or side-by-side compare implementation vs design at same dimensions.
- **Copy review:** Consistent tone, sentence case headers, no truncated labels at 125% scale.

## Quality gates

- [ ] Issue list with severity, screenshot evidence and file/line references.
- [ ] All blockers fixed and re-verified with new screenshots.
- [ ] Token and state coverage checks pass.
- [ ] Sign-off recorded with reviewed resolutions/DPI list.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-theme-engine` - Theme Engine Architecture
- `dsn-ui-ux-fundamentals` - UI/UX Fundamentals for Utility Tools
- `dsn-imgui-layout` - ImGui Layout Patterns
