---
name: drv-kdmapper
description: "Manually map an unsigned kernel driver using kdmapper-style technique: allocate pool, copy image, resolve imports, call DriverEntry."
---

# kdmapper Manual Driver Mapping

kdmapper maps a driver without IoCreateDevice/service registration: it uses a vulnerable signed driver to allocate kernel memory, writes sections, fixes relocations/imports and calls the entry point. The result is a manual-mapped driver invisible to PsLoadedModuleList unless traces cleaned.

**Category:** Kernel & Drivers

## When to use

- The job touches: Manually map an unsigned kernel driver using kdmapper-style technique: allocate pool, copy image, resolve imports, call DriverEntry.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Prepare driver: compile with WDK, note image size, sections, imports, relocations; driver should not rely on being in module list.
2. Run kdmapper (research build) with your driver path; it exploits the vulnerable driver to map image and call entry.
3. In DriverEntry, expect no Parameters registry path and set up your own device/communication if needed.
4. Verify mapping: kernel debugger/DriverObject scan or have the driver expose a simple IOCTL/feature to confirm it runs.
5. Clean up: kdmapper's vulnerable driver loads/stays; use a loader variant that unloads vulnerable driver after mapping, and handle PiDDB/cache traces if stealth matters.

## Technical playbook

- **Driver constraints:** No DllMain/CRT, entry is DriverEntry(PDRIVER_OBJECT, PUNICODE_STRING); avoid APIs needing driver object in loader list.
- **Imports/relocations:** Mapper resolves kernel imports by name against ntoskrnl exports; relocations handled by allocator choosing preferred base or fixing up.
- **Vulnerable driver traces:** The vulnerable driver itself gets loaded briefly; AC may see it in drivers list or detect exploit behavior (IOCTL patterns).
- **Load address:** Mapped driver lives in pool memory, not a real module; some Windows APIs fail on addresses outside module ranges.
- **Unmap:** Unmapping requires freeing pool and cleaning callbacks/objects; orphaned timers/threads bugcheck.

## Quality gates

- [ ] Mapped driver loads and exposes expected functionality from kernel memory.
- [ ] No bugcheck on load and on unload/cleanup; callbacks/threads removed.
- [ ] Vulnerable-driver traces listed (service registry, loaded module during load).
- [ ] Build and run commands documented with VM snapshot restore procedure.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-byovd` - BYOVD Loader
- `drv-physical-rw` - Physical Memory R/W via CR3
- `drv-pte-remap` - PTE Remapping & Hooks
