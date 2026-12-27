---
name: dsn-marketing-assets
description: "Produce clean product screenshots, hero compositions, feature GIFs and social banners with consistent framing and branding."
---

# Screenshot & Marketing Assets

Marketing assets should show the product at its best: clean captures, readable UI, composited context (game background) and consistent brand framing. Prepare a capture setup so every asset looks like the same product.

**Category:** Design & UI

## When to use

- The job touches: Produce clean product screenshots, hero compositions, feature GIFs and social banners with consistent framing and branding.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Define asset list: hero screenshot (1920x1080 or 2560x1440), 3 feature shots, 2-4 social banners (1200x630, 1080x1080, 1500x500), optional GIF/MP4.
2. Set up a clean capture scene: known background/out-of-focus game frame, menu at default theme, representative features enabled, no personal data.
3. Capture at 2x resolution where possible; use a consistent window size and alignment.
4. Compose with brand background (dark gradient/glow), logo and short captions; keep text large and few words.
5. Export optimized PNG/WebP sizes and keep editable source files in design/marketing/.

## Technical playbook

- **Consistent framing:** Same background treatment, padding and logo placement across all assets builds recognition.
- **Readable UI in thumbnails:** Crop to the most telling area; tiny full-menu screenshots read as noise on social feeds.
- **Real visuals:** Use actual screenshots of the product; fake UI or stock photos erode trust.
- **Compression:** WebP/AVIF for web, PNG for exact UI, keep 2x for retina; target <300KB per web image.
- **Captions:** 1 short benefit line per image max; put text in HTML on landing page, baked text only on social banners.

## Quality gates

- [ ] Asset checklist covered with exact dimensions per platform.
- [ ] Screenshots use the current UI theme and representative features.
- [ ] Brand framing (background, logo, type) consistent across all assets.
- [ ] Files optimized and source files retained for edits.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-visual-hierarchy` - Visual Hierarchy & Affordance
- `dsn-frontend-implementation` - Frontend Implementation
- `dsn-theme-engine` - Theme Engine Architecture
