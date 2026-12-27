---
name: dsn-ui-ux-fundamentals
description: "Apply usability fundamentals to cheats, trainers and utility tools: task flow, discoverability, feedback, error prevention and speed."
---

# UI/UX Fundamentals for Utility Tools

Utility tools are used under pressure (mid-match) and in setup sessions. Optimize for fast recognition, few clicks for frequent actions, obvious state and forgiving errors. Every screen answers: where am I, what is on, what happens next.

**Category:** Design & UI

## When to use

- The job touches: Apply usability fundamentals to cheats, trainers and utility tools: task flow, discoverability, feedback, error prevention and speed.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. List the top user tasks (toggle aimbot, change FOV, save config, panic) and the steps each takes today.
2. For each task, reduce to the shortest path: one hotkey or one click where possible; surface the top 5 controls on the first screen.
3. Add visible state for every toggle, clear section labels and confirmation feedback for destructive actions (reset config).
4. Prevent errors: clamp sliders, disable dependent controls, never require typing raw numbers for common values.
5. Run a 5-task usability pass with keyboard only and with mouse only; fix any task over 3 steps.

## Technical playbook

- **Recognition over recall:** Show current value/keybind next to the control instead of requiring the user to remember it.
- **Progressive disclosure:** Common controls up front; advanced tuning in collapsible subsections.
- **Immediate feedback:** Every toggle/apply shows state immediately; hotkeys show a brief on-screen indicator.
- **Forgiving errors:** Clamp ranges in UI, confirm resets, keep backup/undo for config changes.
- **Speed matters:** In-game menus should be usable in under 2 seconds for core toggles; avoid modal dialogs for routine actions.

## Quality gates

- [ ] Top 5 tasks each reachable in <=2 interactions or 1 hotkey.
- [ ] Every control shows current state and value.
- [ ] Destructive actions require confirmation and support undo/backup.
- [ ] Keyboard-only and mouse-only walkthroughs both complete all tasks.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-design-critique` - Design Critique & QA
- `dsn-imgui-layout` - ImGui Layout Patterns
- `dsn-imgui-theming` - ImGui Theming Systems
