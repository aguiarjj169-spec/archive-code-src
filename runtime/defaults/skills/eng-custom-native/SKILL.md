---
name: eng-custom-native
description: "Reverse custom native engines: find player struct, entity manager, update loops and view matrices with minimal prior knowledge."
---

# Native C++ Game Patterns

Custom engines have no metadata, so you build a map from behavior: find display values via scans, trace pointers to managers, identify entity arrays and view matrices by pattern and runtime checks.

**Category:** Engine Internals

## When to use

- The job touches: Reverse custom native engines: find player struct, entity manager, update loops and view matrices with minimal prior knowledge.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Triage executable: compiler, language, engine strings, DRM/protector status.
2. Find player state by value-scanning known quantities (health, ammo, coordinates) and trace back to player object and manager.
3. Use view matrix discovery: read candidate float matrices (16 floats) and verify against known world-to-screen alignment.
4. Locate main loop/update functions with breakpoints on input (WndProc/GetAsyncKeyState) and timer APIs; call graph reveals update chain.
5. Write a header for recovered structs and test read correctness across a full gameplay session.

## Technical playbook

- **Value anchoring:** Start with visible changing values: health, ammo, money, coordinate triples. Coordinates appear as 3 consecutive floats.
- **Matrix shape:** View matrix 4x4 row-major floats; view-projection for W2S. Validate with a known object location.
- **Entity manager:** Typically a global pointer -> array/list of entity pointers with count/capacity; find via pointer scanning from player object.
- **Compiler patterns:** MSVC x64 common prologues, vftable refs, security cookie; use RTTI if C++ exceptions enabled.

## Quality gates

- [ ] Recovered struct fields confirmed by changing values in game.
- [ ] W2S matrix aligns projected markers with rendered objects.
- [ ] Entity iteration works across map change/respawn.
- [ ] All offsets documented with build hash and evidence.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-godot` - Godot Engine Internals
- `eng-mobile-unity` - Mobile Unity & Android Notes
- `eng-netcode` - Netcode & Authority Model
