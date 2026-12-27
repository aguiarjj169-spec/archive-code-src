---
name: re-pattern-scanning
description: "Scan live process memory for byte patterns with wildcards and resolve module-relative addresses."
---

# AOB / Pattern Scanning

Pattern scanning finds code or data across game updates when absolute addresses change. A good pattern is unique in the module, anchored near the target and tolerant of shifting offsets.

**Category:** RE & Foundations

## When to use

- The job touches: Scan live process memory for byte patterns with wildcards and resolve module-relative addresses.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Capture the instruction or data region around the target from the disassembler and convert it to bytes.
2. Replace relocation operands (call/jmp rel32, RIP-relative disp32, absolute pointers) with wildcards.
3. Scan the loaded module memory read-only, verify uniqueness of the first match in the whole module.
4. Resolve the result to a module-relative RVA and validate by disassembling or reading the expected neighbor bytes.
5. Store the pattern, mask, patch-version context and resolved offset in the config block.

## Technical playbook

- **Uniqueness budget:** A pattern that matches once in the module is usable; if it matches many, extend it left or right with stable bytes.
- **Wildcard the volatile parts:** Mask every byte that changes across builds: relative offsets, stack displacements, absolute addresses.
- **Section scoping:** Scan only executable sections for functions and writable data sections for globals to reduce false positives.
- **Cold-start validation:** Run the scan at module load before any hook; fail loudly when the pattern is absent instead of using a stale fallback.
- **Pattern hygiene:** Keep 32+ bytes where possible, avoid long runs of identical padding and never anchor on a trivial prologue alone.

## Quality gates

- [ ] Pattern is documented with hex bytes and wildcard mask.
- [ ] Match count in the target module is recorded (expected: 1).
- [ ] Resolved address was validated against expected instructions or data.
- [ ] Failure path is defined for when the pattern does not match.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-dynamic-debugging` - Dynamic Debugging Playbook
- `re-signature-creation` - Stable Signature Creation
- `re-struct-recovery` - Struct & Class Recovery
