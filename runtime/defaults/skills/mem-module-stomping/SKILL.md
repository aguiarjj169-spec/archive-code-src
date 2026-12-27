---
name: mem-module-stomping
description: "Load or overwrite a benign module's memory to host code, reducing private-memory indicators."
---

# Module Stomping & Hollowing

Module stomping places code inside the address space of a legitimately loaded DLL; process hollowing maps a payload into a suspended fresh process. Both trade complexity for a less obvious memory profile.

**Category:** Process & Memory

## When to use

- The job touches: Load or overwrite a benign module's memory to host code, reducing private-memory indicators.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Stomping: pick a rarely used loaded module, note its base, overwrite its code cave/entry or whole image with payload, keep PE header.
2. Hollowing: CreateProcess suspended, NtUnmapViewOfSection original image, VirtualAllocEx at image base, write new PE headers/sections.
3. Fix relocations/imports or use position-independent shellcode for either technique.
4. Set thread context (entry point) for hollowing and resume; for stomping call target entry via existing thread.
5. Verify behavior and document module list and memory anomalies left behind.

## Technical playbook

- **Module-backed vs private:** Memory backed by a file on disk looks more legitimate in some views; integrity checks on the stomped module will fail if it is used.
- **Hollowing details:** Must match image base, section alignment and update PEB image base; x64 uses Rcx parameter for entry.
- **Write permissions:** Module code pages are RX; VirtualProtectEx to RWX temporarily, then RX.
- **Parent/console:** Hollowed processes inherit creation flags; use CREATE_SUSPENDED and avoid console association for GUI targets.
- **Detection:** AC can hash loaded modules, inspect PE headers and compare sections to disk; expect integrity checks.

## Quality gates

- [ ] Payload runs from target module context and is verified.
- [ ] PEB/image base consistency checked for hollowing.
- [ ] Page protections restored to non-RWX after writing.
- [ ] Residual indicators (stomped module, odd parent) listed for the detection audit.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-thread-hijack` - Thread Hijack & APC Injection
- `mem-injection-selection` - Injection Method Selection
- `mem-process-attach` - Process Attach & Module Resolution
