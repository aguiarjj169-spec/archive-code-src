---
name: re-unreal-sdk-dump
description: "Dump Unreal Engine SDK: GObjects, GNames, UWorld, classes and function offsets."
---

# Unreal Engine SDK Dump

Unreal games expose a rich object model: GUObjectArray (GObjects), FName pool (GNames), UWorld via local player. An SDK dump turns those into headers so cheat features address real UE classes.

**Category:** RE & Foundations

## When to use

- The job touches: Dump Unreal Engine SDK: GObjects, GNames, UWorld, classes and function offsets.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Identify UE version and architecture from strings, module names and build markers.
2. Resolve GObjects, GNames/FNamePool and any encrypted pointer scheme for the build.
3. Walk UObjects, filter classes by name, dump class/field/function layouts to SDK headers.
4. Resolve UWorld -> GameInstance -> LocalPlayers -> PlayerController -> Pawn -> PlayerState chain.
5. Confirm actor/component offsets dynamically by reading a live pawn and camera.

## Technical playbook

- **Version drift:** Offsets change every UE build; SDK gen must be re-run per game update and checked against the build.
- **FName decoding:** UE4 FName comparison uses index+number; UE5 FNamePool layout differs, verify before decoding.
- **GObjects encryption:** Some games XOR/encrypt the object array pointer; find the decrypt or dump at runtime.
- **Camera/view:** PlayerCameraManager gives POV (location, rotation, FOV) needed for WorldToScreen.
- **Actor iteration:** Use ULevel::Actors array or TObjectIterator depending on what the build exposes.

## Quality gates

- [ ] UE version and GObjects/GNames resolution path recorded.
- [ ] SDK dump produced and compiles with the game's bitness.
- [ ] Player chain walked and validated on the live process.
- [ ] POV/camera values read and cross-checked against on-screen view.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-il2cpp-metadata` - IL2CPP Metadata Extraction
- `re-pdb-symbol-recovery` - PDB & Symbol Recovery
- `re-binary-triage` - Binary Triage for Game Targets
