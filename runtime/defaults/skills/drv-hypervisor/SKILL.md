---
name: drv-hypervisor
description: "Build or use a lightweight Type-2 hypervisor (VT-x/EPT) to hide hooks below the guest kernel: EPT exec hooks and hypercalls."
---

# Type-2 Hypervisor & EPT Hooks

A hypervisor moves cheat logic below Windows: EPT exec hooks let guest code pages stay unmodified while execution of a target page runs your handler outside guest view. Hypercalls provide communication to a user-mode/kernel agent.

**Category:** Kernel & Drivers

## When to use

- The job touches: Build or use a lightweight Type-2 hypervisor (VT-x/EPT) to hide hooks below the guest kernel: EPT exec hooks and hypercalls.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Set up VMX: check VMX support, VMXON region, VMCS per logical CPU, host/guest state, EPT PML4 identity map of physical memory.
2. Configure VM exits needed (EPT violations, CPUID, MSR) and handle them in VMX root; keep host IDT/GDT/TSS valid.
3. Implement EPT exec hook: mark target page execute-disabled in EPT, on violation emulate/redirect to trampoline, set monitor trap flag or emulate instruction and resume.
4. Expose hypercall channel via VMX exit (e.g., CPUID/MSR/IO port) or shared memory; implement simple RPC for reads/writes/world-to-screen helpers.
5. Test on a VM with nested virtualization enabled (or bare metal) and handle multithreading/CPU affinity carefully.

## Technical playbook

- **EPT basics:** EPT maps guest-physical to host-physical; separate EPT for each CPU, large pages then split to 4KB for target hook pages.
- **CPUID hypervisor bit:** Hide VMX presence from guest if needed (clear hypervisor-present bit), spoof vendor leaf to avoid VM detection.
- **Instruction emulation:** EPT exec violation requires decoding/emulating one instruction or single-stepping via MTF; use a solid emulator/length decoder.
- **SMP safety:** VMCS is per-CPU; all CPUs need init and EPT hook global consistency (IPI/TLB flush on EPT changes).
- **Complexity:** Hypervisor is high-risk: wrong host state bugchecks instantly. Build on proven open-source base patterns and test in VM first.

## Quality gates

- [ ] Hypervisor boots Windows in VM and survives 5+ minutes without host/guest instability.
- [ ] EPT hook triggers only for target page and emulates/restores guest behavior exactly.
- [ ] Hypercall read/write works and is validated against a reference.
- [ ] SMP initialization and EPT flush tested across >=2 vCPUs.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-return-spoof` - Return Address Spoofing
- `drv-patchguard-aware` - PatchGuard-Aware Engineering
- `drv-wdm-basics` - WDM Driver Basics
