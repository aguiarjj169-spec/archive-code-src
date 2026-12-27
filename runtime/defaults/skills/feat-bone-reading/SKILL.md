---
name: feat-bone-reading
description: "Read bone matrices/bone positions to draw skeletons and aim at precise hitboxes (head, neck, chest)."
---

# Bone & Skeleton Reading

Bones give precise aim points and clean skeleton ESP. Read the bone matrix (array of transforms), extract the world position of selected bone indices, and draw connections between parent/child pairs.

**Category:** Cheat Features

## When to use

- The job touches: Read bone matrices/bone positions to draw skeletons and aim at precise hitboxes (head, neck, chest).
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Resolve the skeleton/bone matrix component from the pawn/entity (offset or component lookup from SDK).
2. Read bone transforms (matrix or position per bone) and convert to world positions; validate finite numbers.
3. Map bone indices to body parts: dump names or derive head/neck/chest/spine/pelvis indices empirically.
4. For skeleton ESP draw lines between parent-child pairs from a bone hierarchy table.
5. For aim: use the chosen bone world position, optionally offset for hitbox center; reject if bone is NaN or zero.

## Technical playbook

- **Matrix layout:** Bone matrices may be 4x4 row-major transforms in component space; combine with component world transform to get world position.
- **Bone index mapping:** Indexes change per character/rig; read bone names from the model or build a per-rig map.
- **Sanity checks:** Bones can be zero while loading; check magnitude and finite before projecting.
- **Hitbox vs visual bone:** Server hitboxes may differ slightly from visual bones; aim at validated hitbox positions if available.
- **Performance:** Only read the bones you draw/aim at; reading full 100+ bone arrays per entity every frame is wasteful.

## Quality gates

- [ ] Skeleton lines overlay characters correctly in multiple poses.
- [ ] Bone index map documented for the build/rig.
- [ ] Aim point uses a validated bone and ignores invalid bone data.
- [ ] Cost per entity measured and limited.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-entity-iteration` - Entity List Iteration
- `feat-skin-changer` - Skin / Model Changer
- `feat-speedhack` - Speedhack
