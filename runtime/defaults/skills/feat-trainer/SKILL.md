---
name: feat-trainer
description: "Build standalone trainers or Cheat Engine tables with pointer paths, AOB scripts and feature toggles."
---

# Trainer & Cheat Table Builder

A trainer packages memory findings into a usable tool: pointer paths for values, AOB scripts for code features, hotkeys and a small UI. Whether Cheat Engine table or custom C#/C++ trainer, the structure is the same.

**Category:** Cheat Features

## When to use

- The job touches: Build standalone trainers or Cheat Engine tables with pointer paths, AOB scripts and feature toggles.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Collect verified addresses/pointer chains and code injection points into a config (offsets, AOBs, types).
2. Implement value features (health, ammo, money, stats) as freeze/write loops with toggle and original-value restore.
3. Implement code features (no recoil, speed, unlimited) with AOB injection scripts that include original bytes and uninstall.
4. Add hotkeys, a minimal UI and process attach with build validation.
5. Package, test on a fresh launch, and verify each feature toggles independently without breaking others.

## Technical playbook

- **Pointer paths:** Prefer static chains with module-relative roots; validate module name and build version at attach.
- **AOB scripts:** Each script must contain an uninstall routine restoring original bytes and state.
- **Freeze loop:** Use a timer/watcher thread at modest interval (e.g., 50-100 ms) to rewrite values; avoid busy spinning.
- **Modular features:** Each feature is a module with enable/disable; failures in one should not kill the trainer.
- **Version guard:** Check game build hash or module checksum at startup and refuse on mismatch instead of writing to wrong addresses.

## Quality gates

- [ ] Each feature works independently on a fresh process and toggles cleanly.
- [ ] Uninstall/close restores patched bytes and stops threads.
- [ ] Build/version check prevents use on unknown game versions.
- [ ] Table/trainer saved as source of truth with documented addresses.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-inventory-editor` - Inventory & Item Editor
- `feat-savegame-edit` - Savegame & Config Editing
- `feat-esp` - ESP / Wallhack
