---
name: dsn-imgui-layout
description: "Structure ImGui menus with tabs, columns, groups and child windows that stay readable at any resolution."
---

# ImGui Layout Patterns

ImGui layout is manual: begin/end pairs, widths, spacings and child regions. Use a consistent grid (sidebar + content, or top tabs + sections), fixed content width, and scrollable children so the menu never runs off-screen.

**Category:** Design & UI

## When to use

- The job touches: Structure ImGui menus with tabs, columns, groups and child windows that stay readable at any resolution.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Choose a shell: sidebar navigation + content pane, or top tab bar; keep width between 680-860px and responsive to viewport height.
2. Create helper builders: SectionHeader, SettingRow (label left, control right), ToggleRow, SliderRow, KeybindRow with consistent widths.
3. Use BeginChild with explicit height/width and borders for scrollable content and grouped settings cards.
4. Use SameLine with computed label column width so controls align vertically across rows.
5. Test with 720p height (content must scroll), long labels and 125-150% DPI; ensure no clipped controls.

## Technical playbook

- **Label column width:** Compute from content region or fixed 220-260px; right-align controls in the remaining space with SetNextItemWidth.
- **Scrollable content:** Wrap page content in BeginChild with flag ImGuiWindowFlags_AlwaysVerticalScrollbar off and let it size; never overflow window.
- **Spacing rhythm:** Consistent pushed spacings: 8px between rows, 16px between sections, 24px page padding.
- **Tabs vs sidebar:** Sidebar for 5+ categories, tabs for 3-4; sidebar scales better with feature growth.
- **Avoid magic numbers:** Store layout constants (sidebar width, label col, padding) in one style/layout struct.

## Quality gates

- [ ] Layout holds at 1280x720 with scrolling enabled for tall pages.
- [ ] Label and control columns align across every section.
- [ ] No clipped/overlapping widgets at 150% DPI or with long labels.
- [ ] Layout constants centralized, no scattered pixel literals.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-ui-ux-fundamentals` - UI/UX Fundamentals for Utility Tools
- `dsn-imgui-theming` - ImGui Theming Systems
- `dsn-color-systems` - Color Systems & Palettes
