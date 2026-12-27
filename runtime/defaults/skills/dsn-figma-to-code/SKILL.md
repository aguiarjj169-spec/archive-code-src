---
name: dsn-figma-to-code
description: "Turn Figma designs into accurate ImGui or web code: inspect specs, export tokens/assets, implement with a checklist and verify pixel parity."
---

# Figma-to-Code Workflow

The job is translation: pull layout values (auto-layout gaps, paddings, sizes), typography and colors from Figma, map them to design tokens, then implement and diff screenshots against the frame.

**Category:** Design & UI

## When to use

- The job touches: Turn Figma designs into accurate ImGui or web code: inspect specs, export tokens/assets, implement with a checklist and verify pixel parity.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Inspect each Figma frame: note auto-layout direction, padding, gap, fixed/fill widths, corner radius, font sizes/weights and color variables.
2. Map Figma variables to existing tokens; flag any raw values that lack a token and add tokens first.
3. Export icons/images as PNG at 1x/2x (and SVG for web); export component states if documented.
4. Implement with the component library, referencing tokens for every value; keep text verbatim.
5. Screenshot the implementation at the Figma frame size and overlay/diff against the design; fix deviations until aligned.

## Technical playbook

- **Measure, don't eyeball:** Read exact paddings/gaps from Figma inspect panel; 2px spacing drift is visible in dense tool UIs.
- **Tokens first:** If a color/size is not in tokens, add it consciously instead of hard-coding; Figma variables map 1:1.
- **Fonts:** Check family/weight availability in the target runtime (ImGui needs font files; web needs webfont loading).
- **Responsive behavior:** Note constraints (fill container, min/max width) and translate; fixed mockup widths break at other resolutions.
- **Verification:** Pixel diff at 100% is the acceptance test; small anti-aliasing diffs on text are acceptable, layout shifts are not.

## Quality gates

- [ ] Implementation uses tokens/components with no unexplained raw values.
- [ ] Screenshot diff against Figma frame reviewed, layout deviations fixed.
- [ ] Assets exported at correct densities and wired.
- [ ] Responsive constraints tested at 2+ sizes.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-component-library` - Component Library Patterns
- `dsn-wireframing` - Wireframing & Prototyping
- `dsn-dashboard-design` - Dashboard Design
