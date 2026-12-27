---
name: drv-patchguard-aware
description: "Understand PatchGuard (Kernel Patch Protection) constraints: what structures it checks and how to design kernel mods without triggering bugcheck 0x109."
---

# PatchGuard-Aware Engineering

PatchGuard periodically hashes critical kernel structures and code on x64. Classic SSDT/callback-array patching and inline kernel code hooks are the fastest route to bugcheck 0x109. Design around it: stick to unmonitored data, use drivers/callbacks legitimately, or move hooks to hypervisor/EPT.

**Category:** Kernel & Drivers

## When to use

- The job touches: Understand PatchGuard (Kernel Patch Protection) constraints: what structures it checks and how to design kernel mods without triggering bugcheck 0x109.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. List PG-monitored targets relevant to cheat work: SSDT, IDT/GDT, kernel code sections, some callback arrays, MSR, object type pointers (varies by Windows build).
2. Prefer supported interfaces: legit ObRegisterCallbacks/notify routines, documented driver IOCTL paths, or hypervisor EPT hooks that never modify guest code.
3. If data modification is needed, verify whether the field is PG checked on the target Windows build (research is version-specific).
4. Test in VM with long uptime and deliberate PG verification triggers; watch for bugcheck 0x109 and crash dump analysis.
5. Document monitored vs safe structures for the target build and avoid claiming invisibility without uptime evidence.

## Technical playbook

- **PG cadence:** Runs periodically with randomized delays; a patch may work for minutes then bugcheck - short tests are not proof.
- **Code patch risk:** Inline hooks in ntoskrnl text are almost always detected; EPT hooks leave text unmodified.
- **Callback arrays:** PsSetCreateProcessNotifyRoutine's internal arrays are checked on many builds; patching them is high risk.
- **Safe areas:** Non-monitored driver-owned data, hardware breakpoints/DR registers via context, user-mode structures, EPT hooks, hypercalls.
- **Crash analysis:** Analyze dump with WinDbg `!analyze -v` and look at PG context to learn what tripped.

## Quality gates

- [ ] List of PG-monitored targets for the target Windows build documented.
- [ ] Chosen technique avoids monitored code/data or has explicit uptime evidence.
- [ ] Stability observed for at least 30 minutes idle plus activity on VM.
- [ ] Bugcheck risk and fallback plan (revert snapshot) documented.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-hypervisor` - Type-2 Hypervisor & EPT Hooks
- `drv-wdm-basics` - WDM Driver Basics
- `drv-ioctl-comms` - IOCTL Communication Design
