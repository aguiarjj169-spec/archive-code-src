---
name: ac-battleye
description: "Research BattlEye: BEDaisy kernel driver, BEClient user-mode module, process/thread watches, integrity scans and telemetry."
---

# BattlEye Research Notes

BattlEye runs BEService (user-mode service), BEClient (injected into the game) and BEDaisy kernel driver. It is known for strict kernel-level checks: thread/module scans, handle operations, integrity checks and driver blocklisting.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Research BattlEye: BEDaisy kernel driver, BEClient user-mode module, process/thread watches, integrity scans and telemetry.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Inventory BE components in a lab VM: BEService service, BEDaisy.sys, BEClient.dll in game, named pipes, log directory.
2. Observe kernel driver behavior: process/thread/image callbacks, handle stripping via ObRegisterCallbacks, integrity scans of game modules.
3. Observe user-mode BEClient: modules enumerated, memory scanning behavior, window/process checks, report upload.
4. Test candidate approaches in a disposable VM and record exact detection responses (kick message, log entries, timing).
5. Document all version-specific facts and re-verify after BE updates.

## Technical playbook

- **BEDaisy:** Kernel driver loaded before the game starts; maintains process/thread watches and can terminate processes/handles.
- **Handle operations:** ObRegisterCallbacks strips suspicious access rights from non-game processes opening the game.
- **Screenshot & process scans:** BattlEye is documented to scan processes/windows and take screenshots on some games; external overlays can be visible to capture.
- **Strict integrity:** Game module code pages are checked; inline hooks in checked modules risk integrity detection.
- **Lab first:** Always verify on a throwaway account/VM; never test detections on a main account.

## Quality gates

- [ ] BE service/driver/client inventory recorded with file hashes.
- [ ] Kernel callback behavior observed and documented for the tested version.
- [ ] All findings versioned by BE/game build with lab evidence.
- [ ] Network/account consequences understood before any live test.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-eac` - EAC Research Notes
- `ac-vanguard` - Vanguard Research Notes
- `ac-vac` - VAC / VAC Live Research Notes
