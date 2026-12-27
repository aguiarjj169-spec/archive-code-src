---
name: dsn-visual-hierarchy
description: "Engineer hierarchy with size, weight, contrast, spacing and grouping so users instantly see what matters and what is clickable."
---

# Visual Hierarchy & Affordance

Hierarchy tells the eye where to go first. Use one primary emphasis per view, group related controls with proximity, make interactive elements obviously interactive (hover/press states), and remove competing visual noise.

**Category:** Design & UI

## When to use

- The job touches: Engineer hierarchy with size, weight, contrast, spacing and grouping so users instantly see what matters and what is clickable.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. For each screen, label elements P1 (primary), P2 (secondary), P3 (tertiary); ensure only one P1 per section.
2. Create hierarchy with contrast and spacing before size changes: surface elevation, muted labels, grouping gaps.
3. Make affordances explicit: buttons with fill/border, hover/pressed states, cursor/hint, sliders with handle, toggles with visible knob and ON/OFF label.
4. Remove noise: drop redundant borders, reduce background saturation, align columns and consistent icon usage.
5. Run a blur test: squint/blur screenshot - the intended P1 should still stand out and groups should remain distinct.

## Technical playbook

- **Elevation:** bg0 window, bg1 cards, bg2 interactive controls: each level slightly lighter avoids heavy borders.
- **Grouping:** Related controls inside cards with 16-20px gap; 8px within group, 24px between sections.
- **Muted labels:** Labels describe, values pop: label text-muted, value/control text-primary.
- **State clarity:** Active tab has accent underline/fill; enabled toggle accent; disabled 45% opacity and no hover.
- **Click targets:** Minimum 24px height for interactive rows; give sliders wide clickable area.

## Quality gates

- [ ] Squint test shows the intended primary element first on each screen.
- [ ] Interactive vs static elements are distinguishable without hover.
- [ ] Consistent grouping and spacing across sections.
- [ ] No redundant borders/colors competing with primary actions.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-responsive-scaling` - Responsive & Multi-Resolution Scaling
- `dsn-marketing-assets` - Screenshot & Marketing Assets
- `dsn-frontend-implementation` - Frontend Implementation
