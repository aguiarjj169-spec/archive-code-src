---
name: feat-recoil-control
description: "Compensate weapon recoil by countering the game's per-shot kick pattern in view angles or input."
---

# Recoil Control

Recoil control learns or reads the weapon's recoil pattern and applies the opposite correction while firing. Do it in the same angle path as aim to stay consistent with spread and movement.

**Category:** Cheat Features

## When to use

- The job touches: Compensate weapon recoil by countering the game's per-shot kick pattern in view angles or input.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Capture recoil behavior: record view-angle delta per shot for the target weapon from a controlled spray.
2. Store the pattern as a sequence of pitch/yaw deltas per shot (or a formula if the game uses one).
3. While firing, apply negative of the current shot's kick, scaled by sensitivity and smoothing.
4. Reset the pattern index when firing stops or weapon changes; handle partial sprays.
5. Test in offline range against a wall to verify grouping returns to the aim point.

## Technical playbook

- **Pattern capture:** Automate recording with a debug session: fire N shots, log angle each frame, derive delta per shot.
- **Weapon-specific:** Patterns and multiplier depend on weapon/attachments; key patterns by weapon id.
- **Timing sync:** The correction must be applied after the game's kick and before the next shot; hooking the fire/angle update is cleanest.
- **Smoothing:** Applying full correction on one frame can overshoot; smooth across frames proportional to cooldown.
- **Combining with aimbot:** Queue recoil compensation before aimbot correction so aimbot tracks the intended point.

## Quality gates

- [ ] Wall spray test shows tighter grouping with recoil control enabled.
- [ ] Pattern resets correctly between bursts and weapon swaps.
- [ ] No correction applied when not firing.
- [ ] Patterns stored as config data, not hard-coded in logic.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-triggerbot` - Triggerbot
- `feat-radar` - Radar Hack
- `feat-world-to-screen` - World-to-Screen Math
