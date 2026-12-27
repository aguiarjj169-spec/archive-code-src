---
name: eng-source
description: "Work with Source engine games: entity list, local player, view angles, CreateMove/UserCmd and netvar tables."
---

# Source Engine Cheat Map

Source-engine games (CS:GO/CS2/TF2/L4D legacy) have a well-understood structure: entity list via client entity list, local player, netvars, CreateMove command for silent aim/bhop and view angles in the input struct.

**Category:** Engine Internals

## When to use

- The job touches: Work with Source engine games: entity list, local player, view angles, CreateMove/UserCmd and netvar tables.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Resolve client base and interfaces: IClientEntityList, IEngineClient, global local player, view matrix (WorldToScreenMatrix).
2. Read entities via entity list indices 1..64 and netvar offsets (health, team, origin, dormant, spotted, bones).
3. Find the CreateMove/UserCmd path for movement and aim features: command->viewangles, buttons, forwardmove.
4. WorldToScreen via engine view matrix with standard Source matrix layout.
5. Note source vs Source 2 differences: CS2 radically changed netvar/entity layout and is unsupported by legacy offsets.

## Technical playbook

- **Netvars:** Offsets resolved via RecvTable/RecvProp scanning at runtime; version-dependent but order stable per class.
- **Entity list:** Entity index != entity pointer; iterate valid indices and check dormant flag.
- **CreateMove:** Hooked via pattern scan of the client function; silent aim writes usercmd angles then restores original viewangles.
- **Bones:** Studio HDR / bone matrix from entity model; bone indices differ by model.
- **Source 2 caveat:** CS2 uses different entity system and netvar layout; check game version explicitly.

## Quality gates

- [ ] Interface and entity list resolved at runtime with pattern scans.
- [ ] Netvar offsets verified by reading player health/team.
- [ ] CreateMove hook works and restores view angles after silent modifications.
- [ ] Engine variant (Source 1 vs Source 2) identified explicitly.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-unreal` - Unreal Engine Internal Map
- `eng-godot` - Godot Engine Internals
- `eng-custom-native` - Native C++ Game Patterns
