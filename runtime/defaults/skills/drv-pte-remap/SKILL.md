---
name: drv-pte-remap
description: "Use PTE manipulation to redirect execution or data reads without modifying code pages: remap a page to shadow/trampoline memory."
---

# PTE Remapping & Hooks

PTE remapping changes the physical page a virtual address points to, leaving the original bytes on disk/integrity check unchanged while the CPU executes your trampoline. It is the basis of stealth EPT/PTE hooks used by cheat drivers.

**Category:** Kernel & Drivers

## When to use

- The job touches: Use PTE manipulation to redirect execution or data reads without modifying code pages: remap a page to shadow/trampoline memory.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Understand x64 PTE layout: PFN bits, Present, RW, NX, User; compute PTE address via MmGetVirtualForPhysical or MmPteBase (build-specific).
2. Allocate a shadow page, copy original code, apply hook/trampoline into shadow, split large pages if the target is 2MB mapped.
3. Change the target PTE PFN to shadow PFN and set NX appropriately; invalidate TLB for that address (or rely on context switch/TLB shootdown).
4. Integrity scanners reading memory through virtual address now see shadow bytes, so for stealth the shadow must contain the original bytes until execution flows into the hook (e.g., trampoline at end of page or via separate page).
5. Restore original PTE on unload and free shadow page; verify flush and original behavior.

## Technical playbook

- **TLB shootdown:** After PTE change, stale TLB entries may keep old mapping; use KeFlushCurrentTb/IPTI or target context switch.
- **Large page split:** 2MB PDE mapping must be split into 512 4KB PTEs before remapping one page.
- **Integrity visibility:** PTE hook shows hooked bytes to virtual readers; EPT hook shows original bytes to guest reads while executing elsewhere - PTE hook is less stealthy.
- **PFN safety:** Ensure shadow page is non-paged and locked; avoid freeing while PTE points to it.
- **Self-reference:** PTE self-map tricks (MiGetPteAddress) depend on Windows version; validate on target build.

## Quality gates

- [ ] PTE manipulation tested on a non-critical function first with restore verified.
- [ ] Large-page target split handled correctly.
- [ ] TLB flush/context behavior verified (hook active after switch).
- [ ] Unload restores exact original PTE and frees shadow memory.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-physical-rw` - Physical Memory R/W via CR3
- `drv-driver-cleaner` - Driver Trace Cleanup
- `drv-return-spoof` - Return Address Spoofing
