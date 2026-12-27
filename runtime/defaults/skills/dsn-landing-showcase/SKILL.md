---
name: dsn-landing-showcase
description: "Design a high-converting showcase or landing page for a tool/product: clear hero, proof, feature sections, screenshots and a single CTA."
---

# Landing & Product Showcase

A landing page is a pitch in scroll order: what it is (hero), why believe it (proof/screenshots), what it does (features), how to start (CTA/FAQ). Keep one primary CTA repeated, strong typography and real product visuals.

**Category:** Design & UI

## When to use

- The job touches: Design a high-converting showcase or landing page for a tool/product: clear hero, proof, feature sections, screenshots and a single CTA.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Write the hero copy: product name, one-line value proposition, primary CTA button and one supporting visual (app screenshot or composited overlay).
2. Layer the sections: logos/stats/proof row -> 3 feature cards with icons -> detailed feature blocks (text + real screenshot) -> FAQ -> final CTA.
3. Pick palette from the product theme (dark, accent), set a modular type scale and a 1200px content max width.
4. Design imagery from real screenshots: clean crop, subtle glow/backdrop, readable at mobile widths; avoid stock photos.
5. Add motion tastefully: hero entrance, subtle hover lifts, scroll reveal once; respect prefers-reduced-motion.

## Technical playbook

- **Hero:** Above the fold: headline <=10 words, subhead <=20 words, CTA visible without scrolling, product visual.
- **Proof:** Counts, reviews, benchmarks or live-looking screenshots; avoid vague 'trusted by' with fake logos.
- **Feature cards:** Icon + title + 1-2 lines, 3 per row desktop, 1 per row mobile; consistent card padding.
- **CTA:** One action repeated (Download/Buy/Join); secondary link low emphasis.
- **Performance:** Optimize images (WebP/AVIF), lazy-load below fold, avoid heavy libraries; Lighthouse >=90.

## Quality gates

- [ ] Hero communicates product + value + CTA within 5 seconds.
- [ ] At least 3 real product screenshots integrated, optimized for web.
- [ ] Mobile layout at 390px has no overflow and readable type.
- [ ] Lighthouse performance/accessibility checks pass or deviations noted.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-dashboard-design` - Dashboard Design
- `dsn-brand-identity` - Logo & Brand Identity
- `dsn-motion-design` - Motion & Micro-interactions
