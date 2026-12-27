---
name: drv-wdm-basics
description: "Build a minimal WDM/KMDF driver skeleton: DriverEntry, dispatch, unload, IOCTL device and safe memory handling."
---

# WDM Driver Basics

A cheat driver starts as clean WDM plumbing: DriverEntry creates a device and symbolic link, sets dispatch routines, Unload cleans up. Get the skeleton, IRQL and buffer rules right before adding features.

**Category:** Kernel & Drivers

## When to use

- The job touches: Build a minimal WDM/KMDF driver skeleton: DriverEntry, dispatch, unload, IOCTL device and safe memory handling.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Create DriverEntry: IoCreateDevice and IoCreateSymbolicLink (or KmdfDriverEntry with device add callback), register dispatch for CREATE/CLOSE/DEVICE_CONTROL.
2. Implement IRP_MJ_DEVICE_CONTROL with METHOD_BUFFERED (safest) or METHOD_NEITHER (needs ProbeForRead/Write for user addresses).
3. Define shared IOCTL header with CTL_CODE values and fixed request/response structs.
4. Handle unload: delete symbolic link, delete device, stop any threads/timers/work items, free pool.
5. Build with WDK/Visual Studio (or CMake WDK), test in a VM with test signing for development.

## Technical playbook

- **Buffer validation:** In METHOD_BUFFERED get SystemBuffer/Information from the IRP stack; validate InputBufferLength/OutputBufferLength before touching.
- **IRQL:** Dispatch at PASSIVE_LEVEL for buffered IOCTL; if raising IRQL or using spinlocks, switch to non-paged pool and IRQL-safe APIs.
- **Pool tags:** Use ExAllocatePool2/ExAllocatePoolWithTag with a 4-char tag; free on all error paths.
- **Unload safety:** No code pages at high IRQL, no lingering work items; DriverUnload must wait for outstanding work.
- **Build/sign:** Development: test signing + bcdedit testsigning on. Distribution: proper signing/attestation required; unsigned drivers will not load on normal systems.

## Quality gates

- [ ] Driver loads/unloads repeatedly in VM without leak or bugcheck.
- [ ] IOCTL handler validates sizes and returns STATUS_INVALID_PARAMETER on bad input.
- [ ] Shared header used by driver and user-mode client.
- [ ] Build command and load method (sc create/start) documented.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-patchguard-aware` - PatchGuard-Aware Engineering
- `drv-ioctl-comms` - IOCTL Communication Design
- `drv-byovd` - BYOVD Loader
