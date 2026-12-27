---
name: ov-external-overlay
description: "Create a transparent, click-through, topmost external overlay window aligned to the game window for ESP/menus without injection."
---

# External Overlay Window

An external overlay is a separate process owning a layered, transparent, topmost window that tracks the game's client rect and draws with GDI/Direct2D/D3D11. No injection means much smaller anti-cheat surface.

**Category:** Overlay & Client UX

## When to use

- The job touches: Create a transparent, click-through, topmost external overlay window aligned to the game window for ESP/menus without injection.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Overlay & Client UX` stage.

## Workflow

1. Create a popup window (WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW).
2. Use D3D11/D2D render target or UpdateLayeredWindow for per-pixel transparency; composition via DirectComposition or DWM.
3. Track game window with GetClientRect + ClientToScreen each frame; hide overlay when game minimized/unfocused if desired.
4. Make click-through when menu closed; when menu open, toggle WS_EX_TRANSPARENT off and accept input (or use a separate input window).
5. Use SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE) if capture exclusion is needed (Windows 10 2004+); clean exit.

## Technical playbook

- **Layered styles:** WS_EX_TRANSPARENT passes mouse clicks through; removing it lets you interact with the menu.
- **DWM composition:** DWM must be active for transparency; check DwmIsCompositionEnabled on older Windows.
- **Fullscreen exclusive:** True exclusive fullscreen covers other windows; borderless/windowed works with topmost overlays.
- **DPI awareness:** Set process DPI awareness (PerMonitorV2) and compute client rect in physical pixels to avoid offset.
- **Capture exclusion:** WDA_EXCLUDEFROMCAPTURE hides from screenshots/capture; the overlay may show as black in captures.

## Quality gates

- [ ] Overlay tracks game window across move, resize, borderless fullscreen.
- [ ] Click-through works when menu closed; menu clicks work when open.
- [ ] DPI scaling 100-150% alignment verified.
- [ ] External process uses no injected code in game.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ov-dx11-imgui` - DX11 ImGui Overlay
- `ov-capture-exclusion` - Capture Exclusion & Stealth Windows
- `ov-menu-config` - Cheat Menu & Config System
