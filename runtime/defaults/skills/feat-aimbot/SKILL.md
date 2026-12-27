---
name: feat-aimbot
description: "Implement target selection, bone aiming, smooth aim, FOV limits and visibility checks for a configurable aimbot."
---

# Aimbot

Aimbot is target selection + angle math + input delivery. Keep each part separate: choose a target from visible valid enemies, compute the angle to a chosen bone, smooth and write or move the mouse.

**Category:** Cheat Features

## When to use

- The job touches: Implement target selection, bone aiming, smooth aim, FOV limits and visibility checks for a configurable aimbot.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Enumerate valid targets (alive, enemy, within max distance and FOV) and score by nearest crosshair or lowest health.
2. Pick aim bone (head/neck/chest) from bone matrix; compute angle from camera position to bone using atan2 on delta.
3. Normalize angle delta to [-180, 180], apply sensitivity/smooth factor and optional humanization noise.
4. Write view angles or synthesize mouse movement (SendInput) depending on internal vs external; check keybind state.
5. Verify with a controlled test (offline bot range) that aim converges, never snaps outside FOV, and respects toggle.

## Technical playbook

- **Angle normalization:** Always wrap delta angles; a 350->10 degree turn must take +20 not -340.
- **Bone selection:** Head bone index differs per game; use bone names or dump skeleton mapping for the build.
- **Visibility check:** Only aim at targets with clear line of sight; raycast to bone origin if the game exposes it.
- **Smoothing:** Divide delta by smooth factor per frame; frame-rate independent smoothing scales by delta time.
- **FOV circle:** Compute pixel FOV radius from game FOV and screen height so the limit matches the drawn circle.

## Quality gates

- [ ] Aim converges on test targets and respects maximum FOV.
- [ ] Toggle off returns full control instantly with no stuck keys.
- [ ] Target validity filters tested against dead/teammate/out-of-range entities.
- [ ] Smoothing behavior is frame-rate independent or capped.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-esp` - ESP / Wallhack
- `feat-silent-aim` - Silent Aim
- `feat-triggerbot` - Triggerbot
