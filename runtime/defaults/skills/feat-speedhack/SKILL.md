---
name: feat-speedhack
description: "Speed up or slow game time by manipulating timing functions, delta-time values or tick rates."
---

# Speedhack

Speedhack manipulates the game's perception of time: hooking time APIs (GetTickCount, QueryPerformanceCounter, timeGetTime) or scaling the delta time used by the game loop. The latter is cleaner and local to the game.

**Category:** Cheat Features

## When to use

- The job touches: Speed up or slow game time by manipulating timing functions, delta-time values or tick rates.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Find the game's per-frame delta time source (global float updated from QPC or tick count, or directly calling time APIs).
2. Option A: write/multiply the delta time variable each frame with a hook; Option B: hook timing APIs to scale returned values consistently.
3. Keep all time APIs consistent (QPC, tick count, system time) if hooking APIs, or the engine may misbehave.
4. Clamp multiplier range and provide toggle; test movement, animations, cooldowns, audio.
5. Watch for server validation: movement speed is often server-checked; document offline/online behavior difference.

## Technical playbook

- **Consistency:** Hook GetTickCount, GetTickCount64, QueryPerformanceCounter and timeGetTime together; mixing real and scaled time breaks engines.
- **Delta scaling:** Scaling the engine dt float affects physics, animation and cooldown cleanly without touching OS time.
- **Physics instability:** Large multipliers cause tunneling, NaN physics or audio desync; clamp or step sub-divisions.
- **Server checks:** Speed/velocity validation on server may rubber-band or kick in online play; this is a target boundary.
- **Precision:** QPC is 64-bit; scaling must preserve monotonic increments and avoid overflow.

## Quality gates

- [ ] Multiplier works smoothly across range with toggle on/off.
- [ ] All timing APIs hooked consistently (if API approach) or single dt write verified.
- [ ] No desync or physics explosion at configured max multiplier.
- [ ] Online server validation behavior tested/documented if applicable.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-skin-changer` - Skin / Model Changer
- `feat-fly-noclip` - Fly / Noclip / Teleport
- `feat-inventory-editor` - Inventory & Item Editor
