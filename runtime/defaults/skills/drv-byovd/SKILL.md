---
name: drv-byovd
description: "Understand Bring Your Own Vulnerable Driver: loading a signed vulnerable driver to obtain kernel R/W primitives, and the risks and constraints."
---

# BYOVD Loader

BYOVD uses a legitimately signed but vulnerable driver to gain kernel execution without test signing. The vulnerable driver exposes an IOCTL that provides arbitrary physical/virtual memory access or MSR writes; your loader maps a payload or uses primitives directly.

**Category:** Kernel & Drivers

## When to use

- The job touches: Understand Bring Your Own Vulnerable Driver: loading a signed vulnerable driver to obtain kernel R/W primitives, and the risks and constraints.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Research vulnerable driver candidates (public CVE/blocklist info) and check Windows vulnerable driver blocklist status.
2. Acquire the signed driver and inspect its IOCTL surface for primitives (arbitrary write, physical map, MSR, kernel call).
3. Write a user-mode loader: install service or use sc create, start driver, open device, call primitive IOCTL.
4. Using primitives, map your payload into kernel pool and execute, or implement read/write directly from user-mode through the vulnerable driver's IOCTL.
5. After use, stop/delete service and clean up; note that some ACs detect known vulnerable drivers via loaded module list and blocklist.

## Technical playbook

- **Blocklist:** Windows 10/11 vulnerable driver blocklist (HVCI/Smart App Control) plus AC's own blocklist will block many known drivers.
- **Primitive quality:** Best primitives: physical memory map IOCTL, MmMapIoSpace wrappers, MSR write. Arbitrary write needs careful structure handling.
- **Payload execution:** Common pattern: map shellcode to kernel pool via MmAllocateIndependentPages through ROP/IOCTL and call; or hijack an existing kernel function pointer.
- **Traces:** sc create/start leaves service registry entries and event logs; driver appears in loaded module list - clean after use.
- **Risk:** Using third-party vulnerable drivers can violate ToS and AC will flag them; use only in authorized lab.

## Quality gates

- [ ] Vulnerable driver checked against current blocklists and test environment.
- [ ] Loader creates, starts and removes the service cleanly.
- [ ] Primitive works and driver unload leaves no service.
- [ ] Known detection indicators (module name, service, event logs) listed.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-ioctl-comms` - IOCTL Communication Design
- `drv-kdmapper` - kdmapper Manual Driver Mapping
- `drv-physical-rw` - Physical Memory R/W via CR3
