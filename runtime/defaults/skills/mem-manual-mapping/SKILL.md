---
name: mem-manual-mapping
description: "Manually map a DLL into a target without LoadLibrary: allocate, map sections, resolve imports, relocations and call TLS/entry."
---

# Manual Mapping Loader

Manual mapping hides the module from the loader list and lets you control every step: mapping image, applying relocations, resolving imports and invoking TLS callbacks before DllMain.

**Category:** Process & Memory

## When to use

- The job touches: Manually map a DLL into a target without LoadLibrary: allocate, map sections, resolve imports, relocations and call TLS/entry.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Parse the DLL PE: preferred base, size of image, sections, import table, relocation directory, TLS directory.
2. Allocate memory in target with VirtualAllocEx at preferred base if possible (or arbitrary) with PAGE_EXECUTE_READWRITE.
3. Copy headers and sections to mapped layout, apply base relocations when mapped base differs.
4. Resolve imports against target-loaded modules (or map private copies for stealth), then call TLS callbacks and DllMain.
5. Track allocations/imports for cleanup; for kernel drivers the same flow runs in Ring 0 with MmAllocateIndependentPages and friends.

## Technical playbook

- **Section permissions:** After mapping, set final protections per section (RX code, RW data, R only const) instead of leaving RWX.
- **TLS callbacks:** Must be executed before DllMain; statically linked TLS state breaks otherwise.
- **C++ runtime:** CRT initialization occurs in DllMain; avoid calling static constructors before it runs.
- **Stealth tradeoffs:** Private-mapped modules lack loader list entry (visible) and are detected by memory scanning; weigh against the goal.
- **Cleanup tracker:** Record every remote allocation and import resolution so unload or crash leaves no orphans.

## Quality gates

- [ ] Mapped image validates: PE headers, relocations applied, imports resolved.
- [ ] Final section protections set; no permanent RWX region.
- [ ] TLS callbacks + DllMain return success verified from remote log.
- [ ] Unmap/cleanup path specified and remote allocations tracked.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-dll-injection` - DLL Injection Basics
- `mem-thread-hijack` - Thread Hijack & APC Injection
- `mem-module-stomping` - Module Stomping & Hollowing
