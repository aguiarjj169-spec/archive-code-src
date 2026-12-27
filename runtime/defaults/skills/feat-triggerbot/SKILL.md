---
name: feat-triggerbot
description: "Automatically fire when the crosshair or aim ray lands on a valid target, with delay, keybind and target filters."
---

# Triggerbot

Triggerbot watches whether the player is aiming at an enemy and pulls the trigger for them. It needs a reliable on-target predicate (entity under crosshair or ray hit) plus configurable delay and filters.

**Category:** Cheat Features

## When to use

- The job touches: Automatically fire when the crosshair or aim ray lands on a valid target, with delay, keybind and target filters.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Run entity loop and test candidates against the crosshair ray or a screen-space FOV around the center point.
2. Confirm target is alive, enemy, in range and not behind cover if the game exposes visibility.
3. Wait a configurable reaction delay before firing, and apply burst/cooldown timing.
4. Send fire input via the game's command/input path or mouse_event/SendInput for external.
5. Release on target loss or key up; ensure no stuck fire state.

## Technical playbook

- **Ray test:** Prefer the game's own trace function or a raycast against hitboxes; crosshair pixel proximity is a fallback.
- **Burst pattern:** If the game has spread ramp, firing in short bursts controls accuracy and looks less synthetic.
- **Reaction delay:** A small random delay (e.g., 80-250 ms) is more plausible than 0 ms firing.
- **Weapon state:** Check reload, current weapon and fire-rate cooldown so you do not spam inputs.
- **Input path:** Internal command injection avoids touching OS input; external SendInput works only while the game window is focused.

## Quality gates

- [ ] Fires only at valid enemies and stops immediately on target loss.
- [ ] Delay and cooldown configurable and verified.
- [ ] No fire input stuck when toggled off or window loses focus.
- [ ] Offline test confirms hits on stationary and moving targets.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-silent-aim` - Silent Aim
- `feat-recoil-control` - Recoil Control
- `feat-radar` - Radar Hack
