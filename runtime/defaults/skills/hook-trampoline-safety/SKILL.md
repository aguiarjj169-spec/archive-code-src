---
name: hook-trampoline-safety
description: "Design reliable trampolines and code cave stubs that preserve registers, stack alignment and relocation correctness."
---

# Trampoline & Code Cave Safety

Trampolines fail when registers clobbered, stack misaligned or relative addresses not relocated. Treat every stub as ABI-level code: save volatile state you use, call safely, restore and jump back.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Design reliable trampolines and code cave stubs that preserve registers, stack alignment and relocation correctness.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Allocate executable memory near target (within rel32 range if using E9) and set RWX only temporarily or R-X.
2. Save all registers your stub touches (pushfq, push registers or use compiler prologue with explicit clobbers).
3. For calls to C handlers on x64: ensure RSP 16-byte alignment before call, shadow space 32 bytes allocated.
4. Relocate stolen instructions correctly, then jmp back to target+stolen_len.
5. Use a debugger to verify entry/exit register and stack state matches the untouched path.

## Technical playbook

- **x64 shadow space:** Before any call, RSP must be 16-byte aligned and 32 bytes shadow storage available; otherwise callee crashes or corrupts stack.
- **Volatile regs:** RCX/RDX/R8/R9/R10/R11/RAX are volatile; your handler may clobber them - save everything you need or save all.
- **Code cave vs alloc:** Code caves inside module avoid long jumps and look module-backed; ensure cave is real padding or unused and set permissions.
- **Instruction cache:** On x86 flush is mostly coherent, but after self-modifying code use serializing/FlushInstructionCache for cross-core safety.
- **Test with registers watched:** Breakpoint right after return and compare RAX..R15 and RFLAGS to the no-hook run.

## Quality gates

- [ ] Handler call alignment and shadow space verified in disassembly.
- [ ] Registers/stack verified identical across hook path in debugger.
- [ ] Trampoline memory is within jump range or uses abs jump.
- [ ] R-X (not RWX) set after writing stub where possible.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-vmt` - VMT / VTable Hooking
- `hook-d3d-present` - DirectX Present Hook
- `hook-dxgi-swapchain` - DXGI SwapChain & Overlay Integration
