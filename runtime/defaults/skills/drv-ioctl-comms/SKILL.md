---
name: drv-ioctl-comms
description: "Design a robust user-mode <-> kernel IOCTL protocol: versioned structs, request ids, validation and async patterns."
---

# IOCTL Communication Design

A cheat driver lives or dies by its IOCTL protocol. Keep a versioned shared contract, validate every input, never trust user pointers and design requests so user-mode can batch reads (entity lists) efficiently.

**Category:** Kernel & Drivers

## When to use

- The job touches: Design a robust user-mode <-> kernel IOCTL protocol: versioned structs, request ids, validation and async patterns.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Define shared protocol header: magic/version, request enum, input/output fixed structs with alignment.
2. Implement DEVICE_CONTROL switch with strict size + magic checks, returning NTSTATUS to user-mode.
3. For bulk data, use METHOD_BUFFERED with a struct containing arrays or METHOD_NEITHER with proper user buffer probe/lock or direct MDL.
4. Implement read/write virtual memory, module base query, and process attach requests as separate IOCTLs with explicit target PID and validation.
5. Write a user-mode client wrapper with DeviceIoControl and typed helpers plus error strings.

## Technical playbook

- **Versioned contract:** Include protocol version in header; driver rejects mismatched versions instead of misinterpreting structs.
- **No user pointers:** Never dereference raw user-mode pointers in kernel without probe/MDL; prefer passing values and kernel copying.
- **Process attach:** Use PsLookupProcessByProcessId -> PsGetProcessId, attach with KeStackAttachProcess for MmCopyVirtualMemory reads.
- **Batch requests:** For entity reads, send PID + base + offsets and return a buffer; minimizes user/kernel transitions.
- **Security boundary:** Device object ACL restricts who can open the handle; default device security allows all - set SDDL in IoCreateDeviceSecure for research.

## Quality gates

- [ ] Protocol header shared by kernel and user-mode compiles cleanly both sides.
- [ ] Every IOCTL validates length, version and null/invalid inputs.
- [ ] Batch read/write throughput measured and acceptable.
- [ ] Device access permissions and load/unload steps documented.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-wdm-basics` - WDM Driver Basics
- `drv-byovd` - BYOVD Loader
- `drv-kdmapper` - kdmapper Manual Driver Mapping
