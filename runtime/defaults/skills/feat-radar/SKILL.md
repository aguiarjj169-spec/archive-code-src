---
name: feat-radar
description: "Expose enemy positions on the radar/minimap or via an external radar overlay."
---

# Radar Hack

Radar hacks either feed enemy data into the game's own radar system or draw a separate 2D radar in your overlay. Both need entity positions, local player position and a heading/rotation transform.

**Category:** Cheat Features

## When to use

- The job touches: Expose enemy positions on the radar/minimap or via an external radar overlay.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Collect local player position and yaw plus enemy positions and teams.
2. Choose target: call the game's radar update function per enemy, or render a custom circular radar in an overlay.
3. Transform world deltas into radar-local space: rotate by inverse local yaw, scale to radar radius, clip outside range.
4. Draw dots/arrows for enemies, optionally height difference and name; skip local player.
5. Ensure radar remains correct through camera rotation, spectator mode and death/respawn.

## Technical playbook

- **Transform math:** radar_x = (dx*cos(-yaw) - dy*sin(-yaw))*scale; radar_y = (dx*sin(-yaw) + dy*cos(-yaw))*scale.
- **In-game vision:** Hooking the radar update with enemy positions may conflict with game visibility logic; custom overlay radar is cleaner and independent.
- **Range scaling:** Normalize by max radar range and clamp to circle edge; show distance ring labels optionally.
- **Yaw source:** Use the same camera/player yaw the game uses for view, not the model rotation.
- **Team colors:** Color enemies, teammates differently; optional visibility dimming.

## Quality gates

- [ ] Radar dots match known enemy positions offline.
- [ ] Rotation with camera movement is correct (not mirrored/inverted).
- [ ] Off-map entities are clamped or hidden as designed.
- [ ] Radar works when local player is dead/spectating as specified.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-recoil-control` - Recoil Control
- `feat-world-to-screen` - World-to-Screen Math
- `feat-entity-iteration` - Entity List Iteration
