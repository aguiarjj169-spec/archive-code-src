---
name: feat-inventory-editor
description: "Read and modify inventory items, quantities, stats and equipment slots locally with validation and persistence awareness."
---

# Inventory & Item Editor

Inventory editing touches game state containers: item arrays, stack counts, stat fields and equipment slots. Work from the container layout, validate pointer chains and understand which fields are server-synced.

**Category:** Cheat Features

## When to use

- The job touches: Read and modify inventory items, quantities, stats and equipment slots locally with validation and persistence awareness.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Locate inventory container via local player/controller chain; map item struct (id, count, quality, stats, slot).
2. Read current inventory and build a UI list of items with ids and quantities.
3. Modify selected item fields (count, stats, durability) or swap items between slots; clamp to valid ranges.
4. Re-apply or refresh UI after changes so the game's own inventory panel updates (call Refresh/Update or trigger event).
5. Test in offline/save-based game; note server-synced inventories will reject or revert on next sync.

## Technical playbook

- **Container types:** Arrays/vectors have begin/end/cap pointers; item structs can be inline arrays or pointer arrays. Read the count and pointer layout from SDK.
- **Item ids:** Valid ids from the game's item database; invalid ids may crash icons/models. Clamp/validate against known list.
- **Stack limits:** Respect max stack sizes so the UI and game logic do not glitch.
- **Persistence:** Single-player/save-based games persist locally; online games validate server-side.
- **UI refresh:** The game's UI often caches values; call the update or modify via the same path as game events.

## Quality gates

- [ ] Item changes reflected in game UI without crash.
- [ ] Saves/loads correctly in offline games tested.
- [ ] All edits validated against item id/stack bounds.
- [ ] Online server-sync limitation documented.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-fly-noclip` - Fly / Noclip / Teleport
- `feat-trainer` - Trainer & Cheat Table Builder
- `feat-savegame-edit` - Savegame & Config Editing
