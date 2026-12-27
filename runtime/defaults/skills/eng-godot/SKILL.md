---
name: eng-godot
description: "Approach Godot games: locate GDScript/C# scripts, scene node trees and serialize/patched resources."
---

# Godot Engine Internals

Godot games are open by design: .pck archives bundle scenes/scripts (GDScript text or compiled tokens, C# DLLs). Many games can be modded by unpacking the PCK or hooking node/variable get/set.

**Category:** Engine Internals

## When to use

- The job touches: Approach Godot games: locate GDScript/C# scripts, scene node trees and serialize/patched resources.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Check for .pck file; use Godot PCK tools to extract scripts, scenes and resources.
2. Identify script language: GDScript compiled to .gdc tokens (decompile with gdsdecomp), or C# DLLs (dnSpy).
3. Locate the running Godot process for memory features: node instances and script variables layout depend on engine version and build (release vs debug).
4. For file-level mods: patch extracted scripts/scenes and repack the PCK, keeping original backup.
5. For runtime: pattern scan exported Godot functions or class member offsets using symbols from engine build.

## Technical playbook

- **PCK format:** PCK header magic GDPC, file index at end; versions differ (v1/v2). Use matching extraction tool version.
- **GDScript tokens:** Compiled token streams are reversible with decompilers for common Godot 3/4 versions; obfuscation may mangle names.
- **Mono/C#:** Godot C# projects ship managed DLLs; edit with dnSpy or hook with native Mono.
- **Runtime memory:** Release builds strip symbols; field offsets must be derived from class layout/version or by dynamic scanning.

## Quality gates

- [ ] PCK extracted/repacked and game runs with modified content.
- [ ] Script edits validated in-game from a clean save.
- [ ] Engine version recorded (Godot 3 vs 4 changes formats).
- [ ] Runtime approach verified with matching engine build.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-source` - Source Engine Cheat Map
- `eng-custom-native` - Native C++ Game Patterns
- `eng-mobile-unity` - Mobile Unity & Android Notes
