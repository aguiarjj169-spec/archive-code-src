---
name: dsn-imgui-theming
description: "Build a theme layer for ImGui: tokenized colors, style presets, font loading and theme switching across the whole UI."
---

# ImGui Theming Systems

Don't scatter ImGui::PushStyleColor calls. Define a Theme struct (tokens), apply it to ImGuiStyle and custom widgets once, and let presets (dark, midnight, contrast) switch by swapping tokens.

**Category:** Design & UI

## When to use

- The job touches: Build a theme layer for ImGui: tokenized colors, style presets, font loading and theme switching across the whole UI.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Define ThemeTokens: bg0 (window), bg1 (surface), bg2 (raised), border, text, textMuted, accent, accentHover, success, warning, danger.
2. Write ApplyTheme(tokens) that sets ImGuiStyle colors and metrics (rounding, padding, spacing, border sizes) in one place.
3. Expose a theme selector in settings; persist theme name and font scale in config.
4. For custom-drawn widgets (toggles, pills, keybinds), read colors from the active theme, never hard-coded ImU32 literals.
5. Preview full menu in each preset and verify contrast/readability; include a high-contrast option.

## Technical playbook

- **Token naming:** Layer names (bg0/bg1/bg2) + semantic names (accent, danger) avoid ambiguity and make themes easy to author.
- **Alpha layers:** Window bg can use ~0.94 alpha; child cards slightly opaque lighter layer to suggest elevation without heavy borders.
- **Metrics as tokens:** Rounding, padding, item spacing are part of the theme; compact vs comfortable presets change spacing together.
- **Font scale:** Load fonts at size * scale and rebuild atlas when scale changes; don't scale ImGui window size separately.
- **Preset persistence:** Store theme name + font scale in config; unknown preset falls back to default with log.

## Quality gates

- [ ] Theme switch updates every widget including custom-drawn ones.
- [ ] No hard-coded color literals outside theme definitions.
- [ ] Contrast checked for text and active controls in all presets.
- [ ] Font scale reload works without artifacts.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-imgui-layout` - ImGui Layout Patterns
- `dsn-color-systems` - Color Systems & Palettes
- `dsn-typography-dark` - Typography for Dark UIs
