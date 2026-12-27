---
name: re-struct-recovery
description: "Recover struct layouts, field offsets and vtables from game binaries and runtime memory."
---

# Struct & Class Recovery

Structures are the map of the game world. Recover them by combining static decompilation, RTTI, runtime watchpoints and entity iteration, then write a header other tooling can compile against.

**Category:** RE & Foundations

## When to use

- The job touches: Recover struct layouts, field offsets and vtables from game binaries and runtime memory.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Find the class or entity via its vtable, RTTI name or a known object pointer from a scan.
2. Use constructor/update decompilation plus field access patterns to draft member offsets and types.
3. Confirm offsets dynamically with hardware watchpoints or read the values and compare to expected game state.
4. Reconstruct the vtable order from the static vtable and name each virtual method by behavior.
5. Emit a C/C++ header with static_asserts on total size or field offsets when available.

## Technical playbook

- **Type sizes:** On x64 expect 8-byte pointers, 4-byte ints/floats, alignment padding; pointer ranges usually look like valid user-mode addresses.
- **Vtable at offset 0:** For polymorphic classes the vptr is typically the first qword; the function table order is stable across builds if the class interface does not change.
- **Arrays and vectors:** Three-pointer begin/end/cap patterns are common for containers; verify with watchpoints during add/remove.
- **Field naming:** Name fields by role (health, position, teamId, isLocalPlayer) and record the evidence for each offset.
- **Header hygiene:** Keep offsets as constexpr constants with comments citing build hashes and evidence.

## Quality gates

- [ ] Every claimed field offset has runtime evidence (watchpoint or value comparison).
- [ ] Vtable slots match behavior observed in a call or hook.
- [ ] Header compiles standalone and names fields descriptively.
- [ ] Build-hash dependency is stated for all recovered layouts.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-signature-creation` - Stable Signature Creation
- `re-offset-porting` - Offset Porting Between Builds
- `re-il2cpp-metadata` - IL2CPP Metadata Extraction
