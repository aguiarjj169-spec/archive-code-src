---
name: drv-driver-cleaner
description: "Clean traces left by manual-mapped or BYOVD-loaded drivers: unloaded driver list, PiDDB cache, pool allocations and handles."
---

# Driver Trace Cleanup

After loading a driver outside normal service flow, Windows still records traces: MmUnloadedDrivers when unloaded, PiDDBCacheTable entries, loader/module lists, pool allocations and big page table entries. Cleanup removes or hides these records without bugchecking.

**Category:** Kernel & Drivers

## When to use

- The job touches: Clean traces left by manual-mapped or BYOVD-loaded drivers: unloaded driver list, PiDDB cache, pool allocations and handles.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Inventory traces: PsLoadedModuleList (if loaded), MmUnloadedDrivers ring buffer, PiDDBCacheTable, kernel pool allocations, object manager entries, callback registrations.
2. For unloaded traces: find MmUnloadedDrivers array and zero/remove the entry matching your driver base/name and timestamp.
3. Find PiDDBCacheTable (RTL_AVL_TABLE) via pattern and remove/skip entry; note PG protections on some structures depending on Windows build.
4. Free/unmap pool allocations and remove callbacks/threads/timers first; traces alone do not fix leaked kernel objects.
5. Verify with a kernel driver inventory/scan tool and avoid bugchecking by keeping struct offsets build-specific.

## Technical playbook

- **MmUnloadedDrivers:** Array of 50 entries with base/name/time; resolved through pattern or exported source pointers in ntoskrnl.
- **PiDDBCacheTable:** AVL table of driver database entries; cleanup requires proper AVL remove or pointer redirection.
- **Pool allocations:** Track allocations in your driver; free via ExFreePool with correct tag; leaked pool is visible but benign unless scanned.
- **PatchGuard:** Not all of these structures are PG protected; verify per Windows build before touching. Avoid patching code protected by PG.
- **Order matters:** Stop activity and remove callbacks before removing traces; otherwise callbacks resurrect entries or crash.

## Quality gates

- [ ] Trace inventory listed per loaded method and verified clean after cleanup.
- [ ] Cleanup tested on VM snapshot with no bugcheck across reboot/reload cycles.
- [ ] Windows build-specific offsets stored in config with source notes.
- [ ] Residual traces documented honestly (e.g., Event Log entries from service creation).
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-pte-remap` - PTE Remapping & Hooks
- `drv-return-spoof` - Return Address Spoofing
- `drv-hypervisor` - Type-2 Hypervisor & EPT Hooks
