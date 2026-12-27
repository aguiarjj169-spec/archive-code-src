---
name: ov-menu-config
description: "Design the in-game menu structure, feature toggles, config profiles and JSON persistence with validation and hot-reload."
---

# Cheat Menu & Config System

A cheat menu is a product surface: organize features into tabs (Aimbot, Visuals, Misc, Settings), bind each to typed config variables, and persist to versioned JSON with sane ranges and hot-reload.

**Category:** Overlay & Client UX

## When to use

- The job touches: Design the in-game menu structure, feature toggles, config profiles and JSON persistence with validation and hot-reload.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Overlay & Client UX` stage.

## Workflow

1. Define config schema: nested categories, each option with type, default, min/max and keybind.
2. Build menu tabs/sections mapping 1:1 to config categories; use ImGui widgets bound to config fields with clamping.
3. Implement load/save to JSON next to the executable or in `%APPDATA%`; include schema version and migrate older configs.
4. Add profile slots (default/legit/rage) and hot-reload key; validate all loaded values and fall back to defaults on invalid fields.
5. Verify toggles affect features live and config survives restart.

## Technical playbook

- **Single source of truth:** Features read the same config struct the menu edits; no duplicate state between UI and logic.
- **Validation on load:** Clamp numbers, whitelist enum values, reject NaN; bad config must never crash the game.
- **Versioned schema:** `version` field in JSON; migration function maps old keys to new names instead of silently discarding.
- **Keybind capture:** Small modal key-pick widget that stores VK code and modifiers, avoiding accidental bindings.
- **Organized UI:** Group by feature domain; disable dependent controls when parent is off instead of hiding them confusingly.

## Quality gates

- [ ] Config round-trips (save, restart, load) with identical state.
- [ ] Invalid/corrupt config falls back cleanly with a visible warning.
- [ ] Every toggle changes live behavior and no control is orphaned.
- [ ] Menu layout is usable at 1080p and 720p heights.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ov-capture-exclusion` - Capture Exclusion & Stealth Windows
- `ov-imgui-theme` - ImGui Theme & Styling
- `ov-hotkeys-input` - Hotkeys & Input Handling
