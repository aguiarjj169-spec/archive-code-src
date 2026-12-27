---
name: mem-process-attach
description: "Open a game process with the right access rights and resolve loaded module bases reliably."
---

# Process Attach & Module Resolution

Every external tool starts with a correct handle and module list. Resolve the process by PID/name, open with least required rights, and compute module bases each session because ASLR changes them.

**Category:** Process & Memory

## When to use

- The job touches: Open a game process with the right access rights and resolve loaded module bases reliably.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Find the target PID via toolhelp snapshot or process name; confirm the executable path matches the expected game build.
2. Open the process with PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION | PROCESS_QUERY_INFORMATION as needed.
3. Enumerate modules with EnumProcessModules or toolhelp snapshot; record base, size and path.
4. Compute target addresses as module base + RVA every run; never persist raw addresses.
5. Check bitness match between tool and game (x64 tool for x64 game) before any read/write.

## Technical playbook

- **Least privilege:** Open read-only handles for overlay/recon tools; add write/operation only for tools that patch or inject.
- **Module list:** EnumProcessModules can truncate if buffer is small; use toolhelp or retry with larger buffer.
- **ASLR:** Bases change each launch; store RVAs and resolve base dynamically at attach.
- **Protected process:** If OpenProcess returns access denied, the game may run protected (anti-cheat). That is a boundary to document, not to brute force.
- **Handle lifecycle:** RAII/close handles on all exit paths; leaked handles keep targets alive and trigger suspicion.

## Quality gates

- [ ] Handle opened with documented access mask and closed on all paths.
- [ ] Module base/size recorded for the target and cross-checked against disk PE.
- [ ] All addresses expressed module-relative before use.
- [ ] Bitness mismatch and expected-build check implemented with clear error.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-injection-selection` - Injection Method Selection
- `mem-read-write` - Safe Memory Read/Write
- `mem-pointer-chains` - Pointer Chain Discovery
