---
name: ov-dx11-imgui
description: "Build a DirectX 11 ImGui overlay inside the game process: hook Present, init Win32/DX11 backends, use a Win32/DX11 default context."
---

# DX11 ImGui Overlay

The classic internal overlay: hook IDXGISwapChain::Present, initialize ImGui with Win32 + DX11 backends, render a menu/ESP each frame. Get device/context from the swapchain, handle resize, and clean up on unload.

**Category:** Overlay & Client UX

## When to use

- The job touches: Build a DirectX 11 ImGui overlay inside the game process: hook Present, init Win32/DX11 backends, use a Win32/DX11 default context.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Overlay & Client UX` stage.

## Workflow

1. Hook Present (vtable index 8 for IDXGISwapChain) and optionally ResizeBuffers using MinHook or vtable hook.
2. On first Present or after resize: get device+context from swapchain, create ImGui context/backends (ImGui_ImplWin32_Init(window), ImGui_ImplDX11_Init(device, context)).
3. Per frame: ImGui_ImplDX11_NewFrame, ImGui_ImplWin32_NewFrame, ImGui::NewFrame, build UI + draw list (ESP), ImGui::Render, ImGui_ImplDX11_RenderDrawData.
4. On ResizeBuffers: invalidate device objects before resize, call original, recreate after (ImGui_ImplDX11_InvalidateDeviceObjects/CreateDeviceObjects).
5. On unload: shutdown backends, restore hooks, release device refs; guard against multiple init.

## Technical playbook

- **Swapchain hooks:** Present vtable index depends on interface (IDXGISwapChain3 inherits IDXGISwapChain, Present stays slot 8).
- **Device refs:** GetDevice returns a pointer with refcount; release when done or device never unloads properly.
- **RTV by backbuffer:** RenderDrawData gets the backbuffer RTV itself; do not leave an RTV bound before ImGui renders.
- **Input:** Forward window messages to ImGui_ImplWin32_WndProcHandler via WndProc hook or manual event pump using GetIO().
- **Resize storms:** Guard recreation with a flag; ResizeBuffers may be called multiple times in sequence.

## Quality gates

- [ ] ImGui menu renders in-game and is input-responsive.
- [ ] Alt-tab / fullscreen toggles / resolution changes do not crash.
- [ ] Unload restores hooks and shutdown completes without dangling refs.
- [ ] Frame overhead measured and acceptable.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ov-hotkeys-input` - Hotkeys & Input Handling
- `ov-external-overlay` - External Overlay Window
- `ov-capture-exclusion` - Capture Exclusion & Stealth Windows
