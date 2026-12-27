---
name: ac-kernel-checks
description: "Analyze kernel anti-cheat telemetry: callbacks, handle stripping, memory scans, driver lists, integrity and driver blocklists."
---

# Kernel-mode AC Checks

Kernel AC sees what user mode cannot: handle operations, thread creation, image loads, memory descriptors, loaded drivers and code pages. Evasion is about minimizing kernel-visible anomalies or operating below them (hypervisor, DMA).

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Analyze kernel anti-cheat telemetry: callbacks, handle stripping, memory scans, driver lists, integrity and driver blocklists.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Inventory AC drivers via service list, driver objects and loaded module list (SystemModuleInformation).
2. Observe notification registrations: process/thread/image callbacks, registry callbacks and object callbacks.
3. Map memory scans: AC reads process memory descriptor list to find unbacked executable pages, RWX sections, mismatched image headers.
4. Map handle checks: object callbacks and handle table queries see which processes hold handles to the game and with what access.
5. Decide layer: stay clean in user mode (external read with minimal handle), strip callbacks (risky, PatchGuard), or run below kernel (hypervisor/EPT/DMA).

## Technical playbook

- **Handle stripping:** ObRegisterCallbacks can strip VM_WRITE from external handles; external tools then need kernel assist or accept read-only handles.
- **Unbacked exec pages:** Private-mapped code, shellcode in VirtualAlloc pages and RWX regions are top scan targets.
- **Driver visibility:** Loaded drivers appear in PsLoadedModuleList; manual-mapped drivers must clean list/loader traces or be hidden via hypervisor.
- **Integrity:** Code page CRC/service checks detect inline hooks in protected modules.
- **PatchGuard:** Modifying callback arrays/SSDT triggers PG on x64; prefer supported paths or hypervisor-assisted hooks.

## Quality gates

- [ ] Kernel AC driver inventory and callback registrations documented (lab evidence).
- [ ] Memory scan targets listed and mapped to your method's footprint.
- [ ] Chosen layer (user/kernel/hypervisor/hardware) justified with cost/risk.
- [ ] PatchGuard/blocklist constraints noted for the target Windows build.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-usermode-checks` - User-mode AC Checks
- `ac-integrity-crc` - Integrity & CRC Checks
- `ac-anti-debug-bypass` - Anti-Debug Bypass
