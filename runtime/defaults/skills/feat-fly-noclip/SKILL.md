---
name: feat-fly-noclip
description: "Move freely or teleport by manipulating position, velocity, collision flags and movement state."
---

# Fly / Noclip / Teleport

Fly and noclip alter movement state: write velocity from input/camera, disable collision flags, or directly set position. Teleport is a position write; noclip is usually collision flag or movement mode override.

**Category:** Cheat Features

## When to use

- The job touches: Move freely or teleport by manipulating position, velocity, collision flags and movement state.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Read local player position and camera/forward vector from the validated player chain.
2. Fly: each frame set velocity to camera direction * speed according to WASD keys and up/down modifiers.
3. Noclip: locate collision/movement mode flags or function (e.g., SetMoveMode/SetCollisionEnabled) and toggle while active.
4. Teleport: write target coordinates (from waypoint/raycast/marker) to position and zero velocity to avoid rubber-band.
5. Handle gravity/state reset each frame while active, and restore original flags/state on disable.

## Technical playbook

- **Server position validation:** Teleport and fly are heavily server-validated in online games; offline or server-authoritative boundaries apply.
- **Velocity vs position:** Writing velocity lets physics handle collision; writing position directly can desync camera/prediction.
- **Collision flags:** Flags like bNoCollision/bGhostMode or movement component mode differ by engine (UE: MOVE_Flying).
- **Restore on exit:** Save original movement mode/collision flags and restore on toggle off or unload.
- **Camera sync:** Keep camera and player position coherent or the view snaps back on the next physics update.

## Quality gates

- [ ] Fly/noclip toggle works and disable restores normal movement exactly.
- [ ] Teleport lands at intended coordinates without falling through world.
- [ ] Gravity/collision state reset is handled while active.
- [ ] Online boundary and server validation risk documented per target.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-speedhack` - Speedhack
- `feat-inventory-editor` - Inventory & Item Editor
- `feat-trainer` - Trainer & Cheat Table Builder
