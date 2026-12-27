---
name: re-static-analysis
description: "Static analysis workflow for locating game logic, gates and data structures with Ghidra, IDA or REA."
---

# Static Analysis Workflow

Static analysis maps the code before it runs. In game targets the goal is usually a small set of anchors: update loop, entity manager, input handler, render presenter and any license or anti-cheat gate.

**Category:** RE & Foundations

## When to use

- The job touches: Static analysis workflow for locating game logic, gates and data structures with Ghidra, IDA or REA.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Import the binary into the disassembler with correct load base and apply known PDB/symbols if available.
2. Locate string and import xrefs for the feature area you care about (render, input, player state, network).
3. Rename functions as you confirm them; keep a naming log mapping RVA -> role -> evidence.
4. Recover types for structs/vtables touched by anchors and set calling conventions explicitly.
5. Export notes: function RVAs, vtable slots, struct offsets and open questions.

## Technical playbook

- **Anchor hunting:** Start from narrow anchors: error strings, DirectX/input APIs, engine globals. Avoid reading the whole binary linearly.
- **Xref discipline:** A string xref gives the consumer, not necessarily the gate. Walk one caller up until the decision branch is visible.
- **Decompiler sanity:** Cross-check suspicious decompiler output against disassembly, especially around inlined checks and exception handlers.
- **RTTI and vtables:** C++ RTTI gives class names and vtable layout; useful for locating entity classes and virtual update/render calls.
- **Mark uncertainty:** Annotate guessed types as inferred; never let a guess become a hard-coded offset without dynamic confirmation.

## Quality gates

- [ ] Every claimed offset or RVA has a function name and xref chain recorded.
- [ ] Decompiler output for critical checks was confirmed in disassembly.
- [ ] Open questions are listed with the exact dynamic test that resolves them.
- [ ] Static findings were grouped by confidence: observed, inferred, unknown.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-binary-triage` - Binary Triage for Game Targets
- `re-dynamic-debugging` - Dynamic Debugging Playbook
- `re-pattern-scanning` - AOB / Pattern Scanning
