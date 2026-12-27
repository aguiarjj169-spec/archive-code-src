---
name: re-pdb-symbol-recovery
description: "Recover symbols and function names from PDB/public symbols, build paths and Microsoft symbol servers."
---

# PDB & Symbol Recovery

Named functions turn a wall of code into a readable map. Recover internal or public symbols from PDB references, CodeView entries, build paths and public symbol servers before doing manual naming.

**Category:** RE & Foundations

## When to use

- The job touches: Recover symbols and function names from PDB/public symbols, build paths and Microsoft symbol servers.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Parse PE debug directory for CodeView RSDS entries, PDB name, GUID and age.
2. Search locally and on Microsoft public symbol servers for matching PDBs; verify GUID+age match.
3. Apply recovered symbols in the disassembler and annotate modules without PDB using exports and known open-source symbols.
4. For stripped modules, use FLIRT/PDB signatures or function fingerprinting against a known build.
5. Record symbol source and coverage per module in the evidence log.

## Technical playbook

- **GUID+age match:** A PDB with the right name but wrong GUID/age will load with errors or mislabel; always compare.
- **Public symbols:** Even stripped release binaries often expose export or public symbols for engine modules.
- **Build paths:** Strings with source paths and project names hint at the original layout and can find matching leaks/builds.
- **Signature libraries:** Compiler runtime signatures (FLIRT) identify statically linked CRT, crypto and zlib routines quickly.
- **Coverage map:** Track which modules have symbols vs only exports vs fully stripped, so effort goes where it pays.

## Quality gates

- [ ] Symbol source recorded per module (PDB file, server, exports, signature).
- [ ] Matching GUID+age checked before loading any PDB.
- [ ] Coverage percentage or named-anchor count logged.
- [ ] Unresolved modules flagged as UNKNOWN with next tool to try.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-unreal-sdk-dump` - Unreal Engine SDK Dump
- `re-binary-triage` - Binary Triage for Game Targets
- `re-static-analysis` - Static Analysis Workflow
