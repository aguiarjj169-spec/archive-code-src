---
name: feat-skin-changer
description: "Change weapon/character skins, models or visuals by manipulating the game's cosmetic data or hooking render/asset resolution."
---

# Skin / Model Changer

Skin changers either write the game's cosmetic id field or intercept model/asset resolution at render time. The write approach is simple locally but server-synced in many games; the render approach is client-only visual.

**Category:** Cheat Features

## When to use

- The job touches: Change weapon/character skins, models or visuals by manipulating the game's cosmetic data or hooking render/asset resolution.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Identify how cosmetics are represented: item/skin id fields on the weapon/pawn entity, or asset path strings resolved at render.
2. Option A (data): find the field the game uses to select the model/material and write the desired id locally.
3. Option B (render): hook the model/material lookup or DrawIndexed/Present path to substitute mesh/material pointers for the target entity.
4. Cache a map of desired skins per weapon/character and re-apply on weapon switch/respawn.
5. Verify locally in an offline match or firing range; note that server-side validation may reset or reject values.

## Technical playbook

- **Server authority:** Many games validate cosmetics server-side; client-only changes may not persist or may be flagged.
- **Asset references:** Model/material pointers must be valid loaded objects; resolve them from existing entities or asset registry.
- **Reapply hooks:** Weapon switch and respawn reset fields; hook the equip/update path or reapply periodically.
- **Memory safety:** Writing ids outside valid ranges can crash the game; clamp to known valid ids.
- **Detections:** Client-side visual substitution is locally invisible to server but memory writes to protected fields can be integrity-checked.

## Quality gates

- [ ] Visual change observed for at least one item without crash.
- [ ] Reapply logic works after weapon switch/respawn.
- [ ] Server-persistence limitation documented honestly.
- [ ] Rollback/disable restores original values or hook.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-bone-reading` - Bone & Skeleton Reading
- `feat-speedhack` - Speedhack
- `feat-fly-noclip` - Fly / Noclip / Teleport
