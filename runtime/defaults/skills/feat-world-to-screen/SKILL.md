---
name: feat-world-to-screen
description: "Project 3D world coordinates to screen pixels using the game's view-projection matrix, with clipping and DPI awareness."
---

# World-to-Screen Math

World-to-screen is the core math behind every visual feature. Multiply world point by view-projection matrix, divide by w, map NDC to pixels and reject points behind the camera.

**Category:** Cheat Features

## When to use

- The job touches: Project 3D world coordinates to screen pixels using the game's view-projection matrix, with clipping and DPI awareness.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Read the game's view matrix and projection matrix (or combined view-projection) from the build-specific offsets.
2. Multiply vector (x,y,z,1) by row/column-major matrix according to the game's convention; check row-vector vs column-vector.
3. Reject when clip-space w <= 0 (point behind the camera) or outside frustum before dividing.
4. Map NDC [-1,1] to pixels: sx = (ndc.x * 0.5 + 0.5) * width, sy = (1 - (ndc.y * 0.5 + 0.5)) * height.
5. Verify with a known object (e.g., a world marker) that box and skeleton align at multiple resolutions and FOVs.

## Technical playbook

- **Row vs column:** Unity/Unreal and DirectX/OpenGL differ; if projection is mirrored or rotated, transpose the matrix.
- **w clipping:** Near-plane clipping: points with w near zero project to huge values; reject or clip line endpoints against near plane.
- **Screen Y flip:** DirectX NDC y up -> screen y down; getting this wrong flips the ESP vertically.
- **DPI & viewport:** Use the game's actual render viewport size, not window size with DPI scaling, for pixel coordinates.
- **FOV changes:** Re-read matrix each frame; scoped FOV changes projection and boxes must follow.

## Quality gates

- [ ] World markers align with rendered objects at 1080p, 1440p and ultrawide.
- [ ] Points behind camera are rejected (no inverted boxes).
- [ ] Row/column convention verified by reading a matrix while rotating camera.
- [ ] Works under aim-down-sights FOV change without manual adjustment.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-radar` - Radar Hack
- `feat-entity-iteration` - Entity List Iteration
- `feat-bone-reading` - Bone & Skeleton Reading
