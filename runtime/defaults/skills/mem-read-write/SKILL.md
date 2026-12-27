---
name: mem-read-write
description: "Implement validated ReadProcessMemory and WriteProcessMemory wrappers that handle failures and protect critical regions."
---

# Safe Memory Read/Write

Memory wrappers are the most-called code in a cheat. They must check partial reads, distinguish unmapped pages from no-access, avoid writing garbage into the game heap and return explicit status.

**Category:** Process & Memory

## When to use

- The job touches: Implement validated ReadProcessMemory and WriteProcessMemory wrappers that handle failures and protect critical regions.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Wrap ReadProcessMemory with SIZE_T bytesRead check and return false on partial or failed reads.
2. Wrap WriteProcessMemory with temporary VirtualProtectEx only when needed for read-only pages, restoring protection after.
3. Add typed helpers for pointers, floats, vectors and strings that validate alignment and size.
4. Guard pointer dereferences: reject null, kernel-range or obviously invalid addresses before reading.
5. Log failures with address classified as module-relative when possible; never silently return zero for unreadable memory.

## Technical playbook

- **Partial reads:** ReadProcessMemory can succeed with partial bytes; treat any short read as failure for structured reads.
- **Write protection:** Code pages are RX; use VirtualProtectEx to RWX or RW temporarily, write, then restore original protection.
- **Page guard:** Writes to PAGE_GUARD or PAGED regions can fail or have side effects; check page protections with VirtualQueryEx when unsure.
- **Atomicity:** For multi-field consistency (e.g., position vector), read/retry until stable or use game-thread context when possible.
- **Performance:** Batch reads of contiguous arrays; avoid per-field RPM in hot loops and cache module ranges.

## Quality gates

- [ ] Wrapper returns explicit status and never treats partial read as success.
- [ ] Invalid pointer filtering tested with null and high addresses.
- [ ] Write helper restores original page protection.
- [ ] Hot loop measured with reasonable read count per frame.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-process-attach` - Process Attach & Module Resolution
- `mem-pointer-chains` - Pointer Chain Discovery
- `mem-value-scanning` - Value Scanning
