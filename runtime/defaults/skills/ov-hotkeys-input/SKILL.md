---
name: ov-hotkeys-input
description: "Implement reliable hotkeys, keybind capture and input routing (menu toggle, feature binds, panic key) across focus changes."
---

# Hotkeys & Input Handling

Input is where cheat UX succeeds or fails. Support global hotkeys where allowed, in-window polling for reliability, a key capture widget, conflict handling and a panic key that disables everything instantly.

**Category:** Overlay & Client UX

## When to use

- The job touches: Implement reliable hotkeys, keybind capture and input routing (menu toggle, feature binds, panic key) across focus changes.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Overlay & Client UX` stage.

## Workflow

1. Choose input layer: WndProc messages when in-process, GetAsyncKeyState polling for simple toggles, RegisterHotKey for global keys.
2. Implement key state with edge detection (pressed this frame) so holds and toggles behave distinctly.
3. Build a keybind capture widget: listen for next key/mouse button, store VK + modifier mask, allow clearing.
4. Add a panic hotkey (e.g., Delete/End) that disables all features and hides the menu; ensure it works even when menu input is captured.
5. Handle focus loss: release all synthetic keys and do not fire toggles while alt-tabbed unless intended.

## Technical playbook

- **Edge detection:** Track previous state per key; toggle on transition, hold features while down. Do not retrigger every frame.
- **VK codes:** Store Windows virtual-key codes plus modifier flags (Ctrl/Shift/Alt), or ImGuiKey when in menu context.
- **Input capture:** When menu is open and capturing a key, route it to the picker and suppress from game actions.
- **Focus safety:** On WM_KILLFOCUS or foreground window change, clear pressed-state to avoid stuck aim/trigger.
- **Conflict handling:** Warn when two binds use the same combo or when a bind equals the panic key.

## Quality gates

- [ ] Toggle/hold features respond on first press and stop on release.
- [ ] Key capture widget binds keyboard and mouse correctly and persists to config.
- [ ] Panic key disables all features instantly from any menu state.
- [ ] No stuck keys after alt-tab or window focus loss.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ov-imgui-theme` - ImGui Theme & Styling
- `ov-dx11-imgui` - DX11 ImGui Overlay
- `ov-external-overlay` - External Overlay Window
