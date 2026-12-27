---
name: mem-value-scanning
description: "Scan process memory for values (health, ammo, coordinates, money) and narrow candidates with cheat-engine-style passes."
---

# Value Scanning

Value scanning is the entry to unknown-state cheats: find the address of a displayed value, filter by changes and confirm with a controlled in-game action.

**Category:** Process & Memory

## When to use

- The job touches: Scan process memory for values (health, ammo, coordinates, money) and narrow candidates with cheat-engine-style passes.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Take an initial snapshot of readable writable memory for the exact value type (int32, float, double).
2. Change the value in-game and run a next-scan for the new value; repeat 2-3 times to narrow results.
3. For unknown initial values use increased/decreased/unchanged filters across actions.
4. Group results into address clusters and inspect which ones survive a restart (pointers/struct fields).
5. Freeze or modify one candidate in a lab save and observe the game to confirm the correct field.

## Technical playbook

- **Value types:** Match the in-game representation: health may be float 0-100, ammo int32, money int64, position float[3].
- **Alignment:** Scan 4-byte aligned addresses for ints/floats; unaligned patterns often belong to packed structs and are rare.
- **Change-pattern filtering:** Actions that consistently change the value by a known delta are the strongest filter.
- **Pointer vs value:** If the address changes every launch, it is heap; find the pointer chain from it.
- **Overlay UI mismatch:** UI may display scaled/rounded values; scan the underlying raw value instead.

## Quality gates

- [ ] Candidate address confirmed by a controlled change in a lab session.
- [ ] Value type and alignment recorded.
- [ ] Survival across restart tested or pointer chain initiated.
- [ ] No permanent write performed on unconfirmed address.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-pointer-chains` - Pointer Chain Discovery
- `mem-handle-privileges` - Handle Privileges & Access Rights
- `mem-dll-injection` - DLL Injection Basics
