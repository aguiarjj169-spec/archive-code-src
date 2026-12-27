---
name: dsn-theme-engine
description: "Architect a runtime theme engine: theme registry, token resolution, live switching, persistence and custom user themes."
---

# Theme Engine Architecture

A theme engine makes visuals pluggable: themes are data (token maps), a resolver applies defaults/overrides, and the UI re-renders live when the active theme changes. Keep theme definitions separate from code and validate user-provided themes.

**Category:** Design & UI

## When to use

- The job touches: Architect a runtime theme engine: theme registry, token resolution, live switching, persistence and custom user themes.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Define theme data model: name, extends/base, colors map, metrics map, optional font/fontScale.
2. Implement registry loading built-in themes from embedded data plus optional user JSON themes from the config directory.
3. Write resolver: merge base dark theme -> theme extends chain -> overrides; validate keys and value formats; ignore unknown keys with log.
4. Emit a change event after theme switch so ImGui style, custom widgets, overlay renderers and web CSS variables update live.
5. Persist selected theme in config; expose 'reload themes' and a preview grid in settings.

## Technical playbook

- **Data-only themes:** User themes are colors/metrics JSON, never code; no script evaluation in theme files.
- **Validation:** Check hex format, numeric ranges, known keys; fallback per missing key to base value.
- **Extends chains:** Allow theme B to extend A with deltas; prevent cycles with visited set.
- **Live propagation:** Single ThemeManager with listeners/observer; widgets read resolved tokens by semantic key.
- **Previews:** Render a swatch/row preview in settings per theme without applying first; apply on click.

## Quality gates

- [ ] Switching theme updates menu, overlays and custom widgets live.
- [ ] Invalid user theme falls back safely and logs specific error.
- [ ] Theme inheritance resolves correctly and cycles are rejected.
- [ ] Selected theme persists across restarts.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-frontend-implementation` - Frontend Implementation
- `dsn-design-critique` - Design Critique & QA
- `dsn-ui-ux-fundamentals` - UI/UX Fundamentals for Utility Tools
