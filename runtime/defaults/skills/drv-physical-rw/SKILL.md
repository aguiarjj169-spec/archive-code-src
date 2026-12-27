---
name: drv-physical-rw
description: "Read and write another process's memory by walking its page tables from CR3 (DirectoryTableBase), bypassing virtual memory APIs."
---

# Physical Memory R/W via CR3

Physical memory R/W translates virtual addresses using the target process's page tables: read CR3 from EPROCESS (KPROCESS.DirectoryTableBase), walk PML4 -> PDPT -> PD -> PT, then map/read physical memory. This avoids MmCopyVirtualMemory and handle-based APIs.

**Category:** Kernel & Drivers

## When to use

- The job touches: Read and write another process's memory by walking its page tables from CR3 (DirectoryTableBase), bypassing virtual memory APIs.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Kernel & Drivers` stage.

## Workflow

1. Get target EPROCESS via PsLookupProcessByProcessId; read DirectoryTableBase at KPROCESS offset (build-specific, resolve via pattern or known offsets).
2. For a virtual address: extract PML4 index (bits 47:39), PDPT (38:30), PD (29:21), PT (20:12), page offset (11:0).
3. Read each table entry via physical memory mapping (MmGetVirtualForPhysical on a mapped physical range or MmCopyMemory with MDL/physical address).
4. Handle large pages (PS bit in PDE maps 2MB page) and validate present/user bits.
5. To write: map the physical page (MmMapIoSpaceEx / temporary PTE) and write at offset; flush TLB if needed.

## Technical playbook

- **CR3/DTB:** DirectoryTableBase at EPROCESS+0x28 (varies by Windows build); KPROCESS layout changes with versions, verify offset.
- **Physical mapping:** MmGetVirtualForPhysical needs a PFN; use MmAllocatePagesForMdl/MmMapLockedPagesSpecifyCache to map physical ranges.
- **Large pages:** Check PS bit in PDE; compute 2MB offset instead of 4KB walk.
- **User vs kernel:** Validate that walk targets user-mode addresses (below 0x7FFFFFFFFFFF) and handle invalid entries gracefully.
- **IRQL:** MmCopyMemory available from Windows 10 1709+ and works at high IRQL for physical addresses.

## Quality gates

- [ ] Walk validated against MmCopyVirtualMemory result on test process.
- [ ] Invalid/unmapped addresses return failure, never bugcheck.
- [ ] Large-page handling tested on a large-page allocation.
- [ ] KPROCESS offset tied to Windows build version in a config table.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `drv-kdmapper` - kdmapper Manual Driver Mapping
- `drv-pte-remap` - PTE Remapping & Hooks
- `drv-driver-cleaner` - Driver Trace Cleanup
