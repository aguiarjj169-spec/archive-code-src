---
name: dsn-component-library
description: "Design a small reusable widget/component library (toggle, slider row, select, keybind, badge, card) with consistent states and APIs."
---

# Component Library Patterns

A component library stops the UI from drifting. Each component has a clear API (label, value ref, callback, disabled, tooltip), defined states (hover, active, disabled, error) and consistent metrics from tokens.

**Category:** Design & UI

## When to use

- The job touches: Design a small reusable widget/component library (toggle, slider row, select, keybind, badge, card) with consistent states and APIs.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Inventory repeated widgets in the menu/site and define a component list with variants (Toggle, Slider, Dropdown, Keybind, Button, Badge, Card, SectionHeader).
2. Specify each API and states; implement stateless render functions taking state + onChange callback.
3. Use theme tokens for all sizes/colors; provide disabled and tooltip support uniformly.
4. Add a preview/demo page showing every component in every state for visual QA.
5. Document usage snippets per component in a components README or style guide.

## Technical playbook

- **API shape:** Component(Toggle)(label, bool* value, onChange, tooltip, disabled) - one obvious call signature per widget.
- **States:** Hover, active/pressed, focused, disabled, error; disabled controls at 40-50% opacity and no interaction.
- **Composition:** SettingRow composes label + control; control doesn't manage layout width itself.
- **Keyboard/focus:** Custom widgets should support keyboard activation and show focus state (outline/underline).
- **Demo page:** A hidden/dev tab rendering every variant catches theme regressions before users do.

## Quality gates

- [ ] Every repeated control implemented as a component with consistent states.
- [ ] Component demo page renders all states in all themes.
- [ ] Changing a token updates all components without code edits.
- [ ] Usage snippets documented for each component.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-design-tokens` - Design Tokens & Systems
- `dsn-figma-to-code` - Figma-to-Code Workflow
- `dsn-wireframing` - Wireframing & Prototyping
