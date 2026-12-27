---
name: ac-eac
description: "Research Easy Anti-Cheat: user-mode service/module, kernel driver, integrity and process/thread telemetry, and lab testing approach."
---

# EAC Research Notes

EAC ships a user-mode game service plus kernel driver (EasyAntiCheat.sys) and a protected game module. It collects module lists, handle info, integrity checks and telemetry, and blocks certain operations. Treat version specifics as build-dependent research.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Research Easy Anti-Cheat: user-mode service/module, kernel driver, integrity and process/thread telemetry, and lab testing approach.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Identify EAC components in a lab VM: installed services, drivers, modules loaded into the game, named pipes and log locations.
2. Map user-mode telemetry: module snapshots, window enumeration, handle queries, process scanning around the game.
3. Map kernel driver behavior: object callbacks (handle operations), process/thread notify, image load notify, driver blocklist for BYOVD.
4. Map integrity checks on the game executable/modules and the source of heartbeats/telemetry upload.
5. Only then design a lab test measuring whether your intended approach (external read-only, overlay, etc.) triggers visible response.

## Technical playbook

- **Kernel driver:** Loaded as a service before the game; uses ObRegisterCallbacks for handle access checks and process notify for injection detection.
- **Protected process:** Game may run with protection; direct OpenProcess/WPM from user mode is restricted, pushing tooling to kernel-assisted or driver-level reads.
- **Driver blocklist:** Windows vulnerable driver blocklist and EAC's own list block many known BYOVD drivers; choose only legitimate test signing or current-vulnerable research in lab.
- **Heartbeat:** Periodic encrypted telemetry; killing it can itself be a detection and usually causes session drop.
- **Version-bound:** All offsets, IOCTL numbers and driver names are build-specific; store in config keyed by AC version.

## Quality gates

- [ ] Component inventory and loaded-driver list captured from lab VM.
- [ ] Observation layers mapped with evidence (callbacks seen, handles stripped).
- [ ] Every bypass claim paired with observed lab result and AC/game version.
- [ ] Server-side/statistical limits separated from local bypasses.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-surface-mapping` - Anti-Cheat Surface Mapping
- `ac-battleye` - BattlEye Research Notes
- `ac-vanguard` - Vanguard Research Notes
