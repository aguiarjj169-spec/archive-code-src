---
name: hook-dxgi-swapchain
description: "Work with DXGI factory, swapchain and window presentations to integrate an overlay or capture-safe window."
---

# DXGI SwapChain & Overlay Integration

DXGI sits between D3D and the desktop. Understanding factory/swapchain creation and window association lets you inject overlay windows, redirect presentation and avoid capture.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Work with DXGI factory, swapchain and window presentations to integrate an overlay or capture-safe window.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Identify swapchain creation path: DXGIFactory::CreateSwapChain / CreateSwapChainForHwnd / CreateSwapChainForComposition.
2. For external overlay: set window WDA_EXCLUDEFROMCAPTURE before show, make layered/transparent, and match the game's client rect each frame.
3. For internal rendering: obtain the swapchain by hooking creation or enumeration, then use its back buffer and device.
4. Handle fullscreen exclusive vs borderless: windowed overlays cannot sit over true exclusive fullscreen.
5. Verify with a screenshot tool whether overlay appears in capture or not (expected behavior depends on WDA flag).

## Technical playbook

- **WDA_EXCLUDEFROMCAPTURE:** Windows 10 2004+ flag makes window invisible to screen capture APIs while still visible on screen; check OS support.
- **Layered window:** WS_EX_LAYERED + WS_EX_TRANSPARENT + WS_EX_TOPMOST + WS_EX_NOACTIVATE for click-through overlay in a separate process.
- **Client coordinates:** Position overlay using GetClientRect + ClientToScreen, and re-align on WM_MOVE/WM_SIZE.
- **DXGI flip model:** Modern swapchains use FLIP_DISCARD; GetFrameLatencyWaitableObject / composition paths differ.
- **Capture exclusion caveat:** Exclusion is per-window; BitBlt of desktop may still show black rectangle instead of game, which itself is a signal.

## Quality gates

- [ ] Overlay aligned to game client area across move/resize/fullscreen toggle.
- [ ] Capture behavior tested with Snipping Tool / OBS and documented.
- [ ] Window styles verified click-through and no-activate.
- [ ] Compatibility with OS version recorded.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-d3d-present` - DirectX Present Hook
- `hook-vulkan-opengl` - Vulkan & OpenGL Overlay Hooks
- `hook-wndproc-input` - WndProc & Input Hooking
