---
name: feat-esp
description: "Build ESP overlay features: box, skeleton, health bars, names, distance and visibility checks."
---

# ESP / Wallhack

ESP is a projection problem plus a data pipeline. Pull entity positions and bounds, project them to screen with the game's view matrix, then draw boxes, skeletons and health bars cleanly without clutter or stale data.

**Category:** Cheat Features

## When to use

- The job touches: Build ESP overlay features: box, skeleton, health bars, names, distance and visibility checks.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Collect entities via the engine's entity list each frame (or every Nth frame) with alive/team checks.
2. Read position, bounds/head/tail, health, name and team from validated offsets; cache pointers.
3. Transform world positions with the view matrix / WorldToScreen, computing screen rect and distance.
4. Render boxes, health bars, names, distance and optional visibility color coding; sort by distance.
5. Cap rendering distance and entity count; disable on menu toggle and clean up on exit.

## Technical playbook

- **World-to-screen:** Use the game's own view-projection matrix (viewMatrix + projection or combined) rather than reconstructing from camera fields.
- **Bounding boxes:** 3D box = 8 corners projected, take min/max x/y; 2D box = head/tail projected with scale by distance.
- **Team filtering:** Resolve local player team and entity team each match; team ids can change per game mode.
- **Visibility:** Line trace/raycast from camera to bone if available; otherwise skip or use a conservative indicator.
- **Stale entity guard:** Validate pointers and alive flags each iteration; entities get recycled and stale pointers crash or jitter.

## Quality gates

- [ ] Entities render aligned to models across camera movement, resolution and FOV changes.
- [ ] Dead/respawning entities are filtered without flicker.
- [ ] Performance measured: frame time stays within budget with expected entity count.
- [ ] Feature toggles cleanly without leftover draw state.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-savegame-edit` - Savegame & Config Editing
- `feat-aimbot` - Aimbot
- `feat-silent-aim` - Silent Aim
