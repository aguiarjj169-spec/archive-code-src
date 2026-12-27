---
name: drv-return-spoof
description: "Reduce driver frames in kernel stack walks by spoofing return addresses with legitimate ntoskrnl gadgets before calling kernel APIs."
---

# Return Address Spoofing

When your driver calls ntoskrnl APIs, the stack contains your driver's return addresses. Spoofing replaces them with addresses inside legitimate ntoskrnl functions (gadgets ending in ret/jmp) so a stack walk sees a plausible ntoskrnl chain.

**Category:** Kernel & Drivers

## When to use

- The job touches: Reduce driver frames in kernel stack walks by spoofing return addresses with legitimate ntoskrnl gadgets before calling kernel APIs.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Find suitable gadgets in ntoskrnl: instructions like jmp [reg] or ret-heavy functions that return cleanly to your caller; use a gadget finder on the target ntoskrnl build.
2. Write an assembly stub: save original return address, push spoofed gadget address as return, call target API via indirect call.
3. On return, restore the real return address and continue; ensure stack layout matches calling convention (shadow space on x64).
4. Apply only where needed (sensitive API calls) to minimize complexity and risk.
5. Test with a stack walker (or Windbg stack view/NMI) to confirm the driver frame is hidden while code works.

## Technical playbook

- **Gadget choice:** Ideal gadget: a function epilogue that does minimal work (e.g., pop rbx; ret) and its address looks legitimate in ntoskrnl range.
- **Stack integrity:** Pushing wrong number of args or misaligning stack corrupts caller; keep shadow space and alignment exact.
- **Frames captured at NMI:** Spoofing helps when the capture happens after the API returns to gadget; if NMI interrupts inside your driver code itself, frame still visible.
- **Compiler control:** Implement spoof stub in MASM/NASM to control stack; verify emitted instructions.
- **Fragile:** Gadget addresses/offsets are ntoskrnl build-specific; resolve by signature at runtime, not hard-coded.

## Quality gates

- [ ] Spoof stub preserves stack alignment and return flow under debugger.
- [ ] Stack walker test shows real caller and no driver frame for spoofed API calls.
- [ ] Gadget resolved dynamically by signature for target ntoskrnl.
- [ ] Residual exposure (NMI inside driver code, thread start) documented.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-driver-cleaner` - Driver Trace Cleanup
- `drv-hypervisor` - Type-2 Hypervisor & EPT Hooks
- `drv-patchguard-aware` - PatchGuard-Aware Engineering
