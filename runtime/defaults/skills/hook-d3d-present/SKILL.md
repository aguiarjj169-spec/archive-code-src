---
name: hook-d3d-present
description: "Hook IDXGISwapChain::Present (D3D11/D3D12) to render your ImGui overlay or perform per-frame cheat work."
---

# DirectX Present Hook

Present is the frame heartbeat: hooking it gives a reliable point to draw overlays and update visuals after the game renders. Find the swapchain vtable, hook the Present slot and render on the right device.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Hook IDXGISwapChain::Present (D3D11/D3D12) to render your ImGui overlay or perform per-frame cheat work.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Locate the swapchain: hook D3D11CreateDeviceAndSwapChain or DXGI CreateSwapChainForHwnd, or find the vtable by creating a dummy device/swapchain.
2. Resolve Present slot index from the IDXGISwapChain vtable for the runtime (usually slot 8 in IDXGISwapChain; COM interface chain).
3. Hook Present (and ResizeBuffers) using vtable hook or inline hook; get device from swapchain via GetDevice (D3D11) or command queue (D3D12).
4. On first Present or after ResizeBuffers, initialize ImGui backend and render data; draw in Present before returning.
5. On unload restore Present/ResizeBuffers and shut down ImGui/device objects in reverse order.

## Technical playbook

- **D3D11 vs D3D12:** D3D11 obtains immediate context via GetDevice; D3D12 needs command queue + descriptor heaps for ImGui backend.
- **ResizeBuffers:** Resizing invalidates render target views; hook ResizeBuffers to release and recreate RTVs/ImGui device objects.
- **Multiple swapchains:** Games can use several swapchains or recreate them (fullscreen toggle); hook creation or re-check swapchain pointer.
- **Thread affinity:** Present runs on the render thread; keep overlay state thread-safe and avoid blocking.
- **Overlay window:** For external overlays, present hook lives in your own process with transparent topmost window instead.

## Quality gates

- [ ] Hook active on the game's real swapchain (verified by overlay visible in-game).
- [ ] Resize/fullscreen toggle tested without crash or lost overlay.
- [ ] Unload restores vtable/patched bytes and ImGui shuts down cleanly.
- [ ] Frame cost measured (overlay render time per frame).
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-trampoline-safety` - Trampoline & Code Cave Safety
- `hook-dxgi-swapchain` - DXGI SwapChain & Overlay Integration
- `hook-vulkan-opengl` - Vulkan & OpenGL Overlay Hooks
