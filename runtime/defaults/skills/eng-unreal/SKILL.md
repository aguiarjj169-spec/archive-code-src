---
name: eng-unreal
description: "Navigate Unreal Engine games: GObjects, UWorld chain, actors, components, PlayerController and camera POV."
---

# Unreal Engine Internal Map

Unreal's object graph is consistent across games. Once you resolve GObjects, GNames and UWorld, the chain to local pawn, actor list and camera is reusable with build-specific offsets from an SDK dump.

**Category:** Engine Internals

## When to use

- The job touches: Navigate Unreal Engine games: GObjects, UWorld chain, actors, components, PlayerController and camera POV.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Resolve GUObjectArray (GObjects), FNamePool/GNames and any encrypted pointers for the UE build version.
2. Find UWorld via global or local player chain: GameInstance -> LocalPlayers[0] -> PlayerController -> AcknowledgedPawn.
3. Enumerate actors from ULevel::Actors (or GObjects filter by class) and resolve components (RootComponent, mesh, health).
4. Read camera POV from PlayerCameraManager for WorldToScreen and aim angles.
5. Hook UObjects ProcessEvent / virtual functions for input/command hooks or view-angle writes.

## Technical playbook

- **UE4 vs UE5:** Offsets and name structures differ; SDK dump handles most symbol offsets but globals like GObjects must be found per build.
- **ProcessEvent:** UObject::ProcessEvent(this, UFunction*, Params) is the central scripting event call; hook it for many features (e.g., aim).
- **Names:** FName index-based comparisons; use GNames to resolve names for actor/class filtering.
- **Actor list:** Persistent level actor array is usually faster than iterating all GObjects.

## Quality gates

- [ ] Player chain resolved and validated in live match.
- [ ] Camera POV matches rendered view and WorldToScreen aligns.
- [ ] Actor iteration works through map change.
- [ ] Offsets are tied to dumped SDK build and stored in config.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-unity-mono` - Unity Mono Internals
- `eng-source` - Source Engine Cheat Map
- `eng-godot` - Godot Engine Internals
