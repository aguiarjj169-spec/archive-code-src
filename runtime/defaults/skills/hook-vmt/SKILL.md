---
name: hook-vmt
description: "Hook virtual functions by replacing vtable pointers or entries for a C++ object, with proper per-instance and per-class variants."
---

# VMT / VTable Hooking

Vtable hooking intercepts virtual calls without touching function code. You either patch the shared vtable entry (affects all instances) or swap an object's vptr to a copied table (isolated to chosen instances).

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Hook virtual functions by replacing vtable pointers or entries for a C++ object, with proper per-instance and per-class variants.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Recover the vtable pointer and slot index for the target virtual method from RTTI/disassembly or runtime inspection.
2. Choose class-wide hook (overwrite vtable entry) or per-instance hook (copy vtable, swap vptr on chosen objects).
3. Patch vtable entry with VirtualProtect (vtable pages are usually read-only) and save original function pointer.
4. Handler calls original then adds behavior; know whether original returns void, bool, or modifies output params.
5. Unhook: restore vtable entry or original vptr; clean up copied vtables.

## Technical playbook

- **Slot stability:** Vtable slot index depends on class declaration order; it stays stable across modular updates unless interface changes.
- **Per-instance isolation:** Copying the vtable per object avoids affecting other instances of the same class.
- **Multiple inheritance:** Secondary vtables have different pointers and adjusted this; confirm which vtable/slot the call uses.
- **Destructor lifetime:** Objects can be deleted and reused; validate instance pointers or hook constructors to track them.
- **Anti-cheat integrity:** Vtables may live in read-only sections; page permission change and table diffs can be detected.

## Quality gates

- [ ] Target slot verified against a live call (debugger or log) before hooking.
- [ ] Original function pointer restored and test shows original behavior back.
- [ ] Per-instance vs class-wide side effects documented.
- [ ] Vtable address expressed as module RVA or offset from class instance.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-iat-eat` - IAT/EAT Hooking
- `hook-trampoline-safety` - Trampoline & Code Cave Safety
- `hook-d3d-present` - DirectX Present Hook
