---
name: mem-pointer-chains
description: "Find static pointer chains from module globals to dynamic game values so addresses survive restarts."
---

# Pointer Chain Discovery

A found value address is temporary; a pointer chain rooted in a module static offset survives restarts. Scanner tools do the brute-force work; you validate the chain and lock the module path.

**Category:** Process & Memory

## When to use

- The job touches: Find static pointer chains from module globals to dynamic game values so addresses survive restarts.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Find the target value address with memory scanning, then search for pointers in readable memory that point to it.
2. Walk backwards: for each candidate pointer location, check whether static/module memory references it; repeat until a module-relative or static chain is found.
3. Verify the chain length and offsets by reading pointer -> offset -> pointer -> value in a fresh process.
4. Resolve the root address as module base + static offset; store offsets as an array in config.
5. Handle multi-level indirection with bounds checks on every dereference.

## Technical playbook

- **Module-root preference:** Prefer chains that root in the main module's static data; heap-rooted chains drift across sessions.
- **Offset stability:** Small offsets inside an object are usually stable; pointer hops across container reallocations may change.
- **Validation loop:** Read the full chain, check final value matches the game value, and optionally cross-check a second field in the same struct.
- **Thread safety:** Game threads mutate pointers; retry chain resolution a few times if an intermediate pointer becomes unreadable.
- **Structure hints:** A chain of length 4+ often means root -> manager -> list -> entry -> field; name each hop.

## Quality gates

- [ ] Chain re-verified in at least two separate process launches.
- [ ] Every pointer dereference bounds-checked and failure-safe.
- [ ] Root expressed as module-relative offset, not absolute address.
- [ ] Chain stored in versioned config with target build hash.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-read-write` - Safe Memory Read/Write
- `mem-value-scanning` - Value Scanning
- `mem-handle-privileges` - Handle Privileges & Access Rights
