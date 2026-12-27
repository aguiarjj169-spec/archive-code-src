---
name: ov-imgui-theme
description: "Style ImGui to look like a polished product: palette, rounding, spacing, fonts, custom widgets and consistent dark theme."
---

# ImGui Theme & Styling

Default ImGui looks like a debug tool. A deliberate theme (palette, typography, spacing, accent colors, rounded frames) makes the menu readable and professional, and matching theme tokens keeps every panel consistent.

**Category:** Overlay & Client UX

## When to use

- The job touches: Style ImGui to look like a polished product: palette, rounding, spacing, fonts, custom widgets and consistent dark theme.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Overlay & Client UX` stage.

## Workflow

1. Load a readable font (e.g., Inter/Segoe UI/DejaVu) at proper px size with glyph ranges; set default font before building UI.
2. Define palette tokens: background layers, surface, border, text, muted text, accent, success, warning, danger.
3. Apply ImGuiStyle: WindowRounding, FrameRounding, ItemSpacing, FramePadding, WindowPadding, border sizes and colors from tokens.
4. Create small custom widgets (toggle switch, labeled slider, keybind picker, section header) using ImDrawList for consistent look.
5. Screenshot every tab at 100% and 125% scale; check contrast and alignment; keep debug colors or unused style vars cleaned.

## Technical playbook

- **Contrast:** Body text should reach ~4.5:1 against its surface; muted labels can be lower but stay readable.
- **Spacing rhythm:** Use a 4px/8px spacing scale; consistent FramePadding makes controls feel aligned.
- **Accent restraint:** Use accent color only for active/primary elements (active tab, enabled toggle) to avoid visual noise.
- **Fonts:** Rasterize at exact size; mixing sizes via scaled fonts can look blurry under DPI scaling.
- **Style colors:** Set ImGuiCol_WindowBg with ~0.94 alpha, separate child backgrounds slightly lighter, borders subtle 1px.

## Quality gates

- [ ] Theme applied globally and all widgets inherit palette tokens.
- [ ] Contrast checked on text and controls; no unreadable gray-on-gray.
- [ ] Font loads cleanly and layout holds at 720p/1080p/1440p.
- [ ] Screenshot review shows aligned, consistent spacing across tabs.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ov-menu-config` - Cheat Menu & Config System
- `ov-hotkeys-input` - Hotkeys & Input Handling
- `ov-dx11-imgui` - DX11 ImGui Overlay
