---
name: dsn-motion-design
description: "Use timing curves and micro-interactions (hover, toggle, menu open, toast) that feel fast and purposeful without annoying delays."
---

# Motion & Micro-interactions

Motion in tool UIs should explain change, not decorate. Use short durations (80-200ms) for state changes, standard easing, and respect reduced-motion. ImGui needs manual animation with ImGui::GetIO().DeltaTime.

**Category:** Design & UI

## When to use

- The job touches: Use timing curves and micro-interactions (hover, toggle, menu open, toast) that feel fast and purposeful without annoying delays.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. List transitions: hover/press states, toggle slide, menu/tab switch, toast in/out, panel expand.
2. Assign durations/easing: micro 80-120ms ease-out, medium 160-220ms, large 240-300ms; exit slightly faster than enter.
3. Implement stateful animation helper (current += (target-current) * (1 - exp(-speed*dt))) for ImGui custom widgets.
4. Add feedback animations only where they clarify state (toggle knob slides, active tab indicator moves, save toast).
5. Test with animations disabled/reduced and confirm UI remains clear; measure that motion never blocks interaction.

## Technical playbook

- **Durations:** Fast and subtle: hover 80-100ms, toggle 120-160ms, panel expand 180-240ms.
- **Easing:** Ease-out for appearing elements (fast start, smooth stop); exponential smoothing for follow effects.
- **Frame-rate independent:** Always scale by DeltaTime; never per-frame constants.
- **Reduced motion:** Provide a setting to disable animations; accessibility and stability on low FPS benefit.
- **ImGui constraints:** ImGui animates via ImGuiStyle.Alpha or custom lerp + InvisibleButton; plan state per widget.

## Quality gates

- [ ] All animated transitions use DeltaTime-based interpolation.
- [ ] No animation blocks input or delays task completion.
- [ ] Animations disabled setting exists and UI still reads correctly.
- [ ] Durations/easing documented in motion tokens.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-brand-identity` - Logo & Brand Identity
- `dsn-responsive-scaling` - Responsive & Multi-Resolution Scaling
- `dsn-visual-hierarchy` - Visual Hierarchy & Affordance
