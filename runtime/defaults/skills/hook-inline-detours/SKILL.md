---
name: hook-inline-detours
description: "Patch a function prologue with a jump to your handler, build a trampoline for original prologue, and restore cleanly."
---

# Inline Hooking & Detours

Inline hooks intercept a function at its entry. The hard parts are instruction-length correctness, trampoline relocation of RIP-relative/relative instructions, thread safety and unhooking.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Patch a function prologue with a jump to your handler, build a trampoline for original prologue, and restore cleanly.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Pick target function and disassemble enough instructions to cover a 5-byte (x86 E9 rel32) or 14-byte (x64 FF 25 [rip+0] + abs64) patch.
2. If prologue contains relative or RIP-relative instructions, relocate them into a trampoline with corrected displacements.
3. Make target page writable, patch atomically (prefer a single 8-byte/16-byte write or suspend threads), restore protection, flush instruction cache.
4. Handler runs logic then jumps to trampoline+stolen_len so original behavior continues.
5. Unhook: restore original bytes, free trampoline, verify memory equals original snapshot.

## Technical playbook

- **Instruction length:** x64 needs either 14-byte jmp absolute or 5-byte E9 rel32 only if target is within +-2GB of trampoline.
- **RIP-relative relocation:** Instructions referencing data via [rip+disp32] must be rewritten when copied to the trampoline.
- **Trampoline placement:** Allocate within +-2GB of target so rel32 jumps work; use VirtualAlloc near and look for gaps.
- **Thread safety:** Other threads may execute the patched region; patch with a single aligned write or use thread suspension/hotpatch.
- **Function boundaries:** Never patch past a jump/call/return boundary when disassembling; use a length disassembler.

## Quality gates

- [ ] Stolen instruction bytes disassemble correctly in the trampoline.
- [ ] Hook install/unhook tested multiple cycles with original bytes restored.
- [ ] Thread-safety method documented.
- [ ] Hook target stored as signature or RVA config, not absolute address.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-syscalls` - Direct Syscalls & Syscall Hooking
- `hook-iat-eat` - IAT/EAT Hooking
- `hook-vmt` - VMT / VTable Hooking
