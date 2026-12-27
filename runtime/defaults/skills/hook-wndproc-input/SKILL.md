---
name: hook-wndproc-input
description: "Intercept window messages and game input (WndProc, Raw Input, GetAsyncKeyState) for menu toggles and input routing."
---

# WndProc & Input Hooking

Input hooks let your menu open without alt-tabbing and let you read or synthesize input. The usual approach is subclassing the game window's WndProc and/or hooking cursor/keys APIs.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Intercept window messages and game input (WndProc, Raw Input, GetAsyncKeyState) for menu toggles and input routing.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Find the game window via EnumWindows / GetForegroundWindow / module match; subclasses with SetWindowLongPtr(GWLP_WNDPROC).
2. In WndProc handle WM_KEYDOWN/WM_KEYUP/WM_MOUSEMOVE/WM_INPUT etc., pass to ImGui or your hotkey manager, then call original.
3. When menu is open, optionally consume input or release mouse cursor clip with ClipCursor(NULL)/ShowCursor.
4. For polling input, use GetAsyncKeyState/GetRawInputData hooks if game uses Raw Input and blocks messages.
5. Restore original WndProc and cursor state on unload/exit; test alt-tab and focus loss.

## Technical playbook

- **ImGui routing:** Use ImGui_ImplWin32_WndProcHandler and only block game input when the menu is actively capturing.
- **Cursor clip:** FPS games clip cursor; when menu open release clip and restore on close or the mouse sticks at edges.
- **Raw Input:** Some games read WM_INPUT directly; hooking GetRawInputData or RegisterRawInputDevices may be needed for reads.
- **Thread affinity:** WndProc runs on the window thread; state shared with render thread needs atomics/mutex.
- **Keyboard state:** ImGui IO must be fed with actual key events for hotkeys; polling GetAsyncKeyState is simplest for toggles.

## Quality gates

- [ ] Hotkeys work both focused and after alt-tab, with original WndProc restored on unload.
- [ ] Menu open/close releases and restores cursor/input state correctly.
- [ ] No input stuck when window loses focus.
- [ ] Input routing tested for keyboard and mouse.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-vulkan-opengl` - Vulkan & OpenGL Overlay Hooks
- `hook-kernel-callbacks` - Kernel Callback Interception
- `hook-syscalls` - Direct Syscalls & Syscall Hooking
