---
name: dsn-wireframing
description: "Plan information architecture and flows with low-fidelity wireframes before styling a menu, dashboard or showcase site."
---

# Wireframing & Prototyping

Wireframes settle structure before pixels. Sketch screens as boxes with hierarchy, decide navigation and content, then test the flow against top tasks before committing to visual design or code.

**Category:** Design & UI

## When to use

- The job touches: Plan information architecture and flows with low-fidelity wireframes before styling a menu, dashboard or showcase site.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Write the screen list and user flow: entry -> main screen -> subpages -> settings; mark decision points.
2. Sketch low-fidelity wireframes (paper/Figma grayscale) with boxes for header, nav, content sections and key controls.
3. Mark hierarchy: what is primary, secondary, what is hidden behind advanced disclosure.
4. Walk through the top 5 tasks on the wireframe and count clicks; revise until each is short and obvious.
5. Export flow diagram + wireframe frames as the spec for high-fidelity design and implementation.

## Technical playbook

- **One primary action per screen:** Each screen should have an obvious main job; competing primary buttons confuse.
- **Navigation model:** Decide sidebar vs tabs vs top nav based on number of sections; keep location indicator consistent.
- **Empty/loading states:** Wireframe them too: empty list, no game attached, loading config.
- **Density:** Utility tools can be dense, but group controls into cards and keep breathing room via spacing tokens.
- **Feedback:** Design state indicators for toggles, errors and confirmations in wireframe stage.

## Quality gates

- [ ] Flow diagram and wireframes cover all main screens and states.
- [ ] Top tasks reviewed against wireframes with click counts.
- [ ] Empty/loading/error states represented.
- [ ] Wireframes approved as the basis for visual design.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-figma-to-code` - Figma-to-Code Workflow
- `dsn-dashboard-design` - Dashboard Design
- `dsn-landing-showcase` - Landing & Product Showcase
