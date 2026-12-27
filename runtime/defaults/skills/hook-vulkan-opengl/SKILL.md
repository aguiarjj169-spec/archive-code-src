---
name: hook-vulkan-opengl
description: "Hook Vulkan vkQueuePresentKHR or OpenGL wglSwapBuffers to render overlays and run frame logic on non-DirectX games."
---

# Vulkan & OpenGL Overlay Hooks

Not every game is D3D. Vulkan hooks usually target vkQueuePresentKHR (via loader or instance dispatch table) and OpenGL targets wglSwapBuffers or SwapBuffers in opengl32. Both require per-API backend setup.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Hook Vulkan vkQueuePresentKHR or OpenGL wglSwapBuffers to render overlays and run frame logic on non-DirectX games.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Determine the API from game imports/modules (vulkan-1.dll, opengl32.dll, libEGL).
2. Vulkan: intercept vkQueuePresentKHR via vtable/loader hook or layer; create your own VkInstance/device? No - use the game's device/queue, wrap the swapchain images.
3. OpenGL: hook wglSwapBuffers in opengl32 or patch the game's import; obtain HDC/context, load ImGui OpenGL backend with function loader.
4. Initialize the matching ImGui backend lazily on first present/swap, rebuild render targets on resize.
5. Unhook on unload and destroy only your own resources; never destroy game device objects.

## Technical playbook

- **Vulkan dispatch:** Instance/device functions live in dispatch tables; hooking loader export alone misses direct-loaded ICD pointers.
- **Image layouts:** Vulkan rendering requires transitions; use ImGui backend's pipeline to render inside your own render pass or careful barriers.
- **OpenGL contexts:** The game's current context may be on another thread; call wglMakeCurrent carefully and restore.
- **Loader chain:** Vulkan loader may forward to the ICD; hook at the layer closest to the app for reliability.
- **Backend selection:** Pick dx11/dx12/vulkan/opengl backend matching game; mixed APIs (e.g., GL on Windows) are uncommon but real.

## Quality gates

- [ ] Overlay renders in the target API and survives resize.
- [ ] No game device/context objects destroyed on unload.
- [ ] Hook restores cleanly and game continues rendering.
- [ ] API and loader path recorded per game build.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-dxgi-swapchain` - DXGI SwapChain & Overlay Integration
- `hook-wndproc-input` - WndProc & Input Hooking
- `hook-kernel-callbacks` - Kernel Callback Interception
