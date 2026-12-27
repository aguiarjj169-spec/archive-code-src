---
name: feat-entity-iteration
description: "Enumerate live game entities/players safely with pointer validation, caching and team/local-player resolution."
---

# Entity List Iteration

Entity iteration is the data loop feeding ESP, aimbot and radar. It must handle recycled pointers, list growth, team/player resolution, and stay fast enough to run every frame or tick.

**Category:** Cheat Features

## When to use

- The job touches: Enumerate live game entities/players safely with pointer validation, caching and team/local-player resolution.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Resolve the entity list root: game world/entity manager pointer plus list offsets; walk arrays or linked lists per build.
2. Validate each entity pointer (readable, non-null, within expected ranges) and class/type id if available.
3. Filter alive status, local player, team relation and distance; skip spectators/ragdolls as needed.
4. Cache offsets and pointers, refresh every N frames for non-critical lists; keep player list every frame for aim/ESP.
5. Guard against list mutation mid-iteration on the game thread; snapshot pointers then validate before use.

## Technical playbook

- **Recycled entities:** Game engines reuse entity slots; a pointer that was valid last frame can become a different object or freed.
- **List count bounds:** Cap iteration to a sane maximum; corrupted counts indicate stale offsets or bad pointers.
- **Team resolution:** Team id offset may be on player state/controller rather than pawn; resolve the chain once per match.
- **Entity type filters:** Use class/name hash or type id to skip non-player entities early for performance.
- **Snapshot pattern:** Copy the relevant fields into a plain struct per entity; feature code reads the snapshot, not live pointers.

## Quality gates

- [ ] Iteration handles map change/respawn without crash or DAX.
- [ ] Team and local player resolved reliably across both teams.
- [ ] Iteration bounded and measured for frame cost.
- [ ] Stale pointer validation exists on every dereference.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-world-to-screen` - World-to-Screen Math
- `feat-bone-reading` - Bone & Skeleton Reading
- `feat-skin-changer` - Skin / Model Changer
