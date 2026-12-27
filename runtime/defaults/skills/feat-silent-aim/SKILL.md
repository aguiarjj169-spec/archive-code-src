---
name: feat-silent-aim
description: "Redirect shots toward a target without moving the visible camera by manipulating aim/angle data at fire time."
---

# Silent Aim

Silent aim changes the direction the server/game reads when you shoot, not your camera. It hooks the fire/angle path, substitutes a target angle briefly, and restores the view so the player sees no snap.

**Category:** Cheat Features

## When to use

- The job touches: Redirect shots toward a target without moving the visible camera by manipulating aim/angle data at fire time.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Locate the function that consumes aim direction on fire (e.g., CreateMove/ProcessEvent/command generation) or the shot origin/direction.
2. Choose a target with the same validity rules as regular aimbot and compute the target angle.
3. In the hook, replace only the command/aim angle for the duration of the shot, leaving camera/view render angles untouched.
4. Restore original angle right after the call, ensuring no frame-perfect mismatch between local camera and shot.
5. Test offline with visible tracer/debug to confirm bullet lands on target while camera still points elsewhere.

## Technical playbook

- **Where to hook:** Best point is the last angle write before the shot command is built; hooking render angles causes visible snap.
- **Prediction:** For projectiles you must lead the target: velocity and time-to-hit; hitscan just needs direction.
- **Spread/recoil:** Game spread may perturb the shot; use no-spread handling or calculate compensated direction.
- **State restoration:** Always write back the original angle in the same call path; exceptions/early returns must not skip restore.
- **Detection surface:** Server-side hit probability vs camera direction mismatch can be flagged by statistical AC; note this as risk.

## Quality gates

- [ ] Offline test shows tracer hits target while camera remains stationary.
- [ ] No residual angle change after the frame (verified in memory).
- [ ] Non-fire calls pass through untouched.
- [ ] Projectile lead or hit-scan handling documented for the target game.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-aimbot` - Aimbot
- `feat-triggerbot` - Triggerbot
- `feat-recoil-control` - Recoil Control
