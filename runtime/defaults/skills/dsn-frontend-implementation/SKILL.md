---
name: dsn-frontend-implementation
description: "Implement designed UIs in HTML/CSS/JS or React with tokens, accessible markup, responsive layout and faithful visual parity."
---

# Frontend Implementation

Design only counts when implemented cleanly. Convert mockups to semantic HTML, CSS variables from tokens, a component structure (or plain JS modules), responsive grid, keyboard/focus support and dark-first styling.

**Category:** Design & UI

## When to use

- The job touches: Implement designed UIs in HTML/CSS/JS or React with tokens, accessible markup, responsive layout and faithful visual parity.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Scaffold the page/project (plain HTML/CSS or Vite + React); define CSS variables for all color/space/typography tokens in :root.
2. Build layout with semantic landmarks (header/nav/main/section/footer) and CSS Grid/Flex; mobile-first breakpoints.
3. Implement components matching the design states (hover/focus/active/disabled) with accessibility attributes (aria-pressed, labels, focus-visible).
4. Use real assets (SVG icons, screenshots WebP) and load web fonts with font-display: swap and local fallback.
5. Verify with screenshots at 390px/768px/1440px, Lighthouse accessibility, keyboard tab order, and no horizontal overflow.

## Technical playbook

- **CSS variables:** Map design tokens to :root custom properties; component CSS references vars so theme switch is one class toggle.
- **Focus visible:** Never remove outlines without a visible replacement; use :focus-visible with accent outline.
- **Images:** Set width/height attributes or aspect-ratio to avoid layout shift; add descriptive alt.
- **Motion:** Wrap animations in @media (prefers-reduced-motion: no-preference).
- **Parity check:** Screenshot at the mockup width and compare side by side; match spacing/type before adding flourishes.

## Quality gates

- [ ] Semantic landmarks and heading order are valid.
- [ ] Layout holds at 390/768/1440 without horizontal scroll.
- [ ] All interactive elements reachable by keyboard with visible focus.
- [ ] Lighthouse accessibility >=90 or reported gaps fixed.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-marketing-assets` - Screenshot & Marketing Assets
- `dsn-theme-engine` - Theme Engine Architecture
- `dsn-design-critique` - Design Critique & QA
