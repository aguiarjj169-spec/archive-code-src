---
name: dsn-brand-identity
description: "Create a coherent brand identity: logo mark, wordmark, palette, typography, voice and usage rules for a cheat/tool brand."
---

# Logo & Brand Identity

A brand is a recognition system: mark + wordmark, 2-3 colors, one type family and consistent voice. In this space, a sharp, technical, slightly underground identity fits better than generic corporate gradients.

**Category:** Design & UI

## When to use

- The job touches: Create a coherent brand identity: logo mark, wordmark, palette, typography, voice and usage rules for a cheat/tool brand.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Write brand attributes (e.g., sharp, technical, fast, no-nonsense) and a one-line positioning statement.
2. Sketch logo concepts: monogram/mark built on a simple geometric idea that works at 16px favicon and as overlay watermark.
3. Pair wordmark typography with the mark: custom spacing, optional glyph replacement; test in white on dark and accent variants.
4. Define brand assets: primary palette, accent, neutrals, dark surface; typography; icon style; voice rules (short, confident, technical).
5. Export SVG masters + PNG sizes + usage rules (clear space, min size, don't recolor/rotate) into a brand folder.

## Technical playbook

- **Mark simplicity:** A mark should read at 16px and in one color; avoid fine details that vanish in small overlay watermarks.
- **Wordmark consistency:** Use the same font as UI or a close geometric sans; avoid mixing 3 type families.
- **Color discipline:** 2-3 brand colors max in logos; accents can expand in UI.
- **Voice:** Define 3 do's and 3 don'ts for copy tone so UI/site/docs stay consistent.
- **Usage rules:** Clear space = mark height/2, min size 16px, approved backgrounds dark/light; preserve SVG masters.

## Quality gates

- [ ] Logo works at 16px, 32px, 128px and in one-color variant.
- [ ] Brand sheet includes palette, typography, voice and usage rules.
- [ ] SVG masters + PNG exports exist and are used consistently across UI/site.
- [ ] No off-brand colors/fonts in product or showroom assets.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-landing-showcase` - Landing & Product Showcase
- `dsn-motion-design` - Motion & Micro-interactions
- `dsn-responsive-scaling` - Responsive & Multi-Resolution Scaling
