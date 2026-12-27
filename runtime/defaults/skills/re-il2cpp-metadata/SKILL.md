---
name: re-il2cpp-metadata
description: "Extract Unity IL2CPP metadata, method addresses, class layouts and strings from GameAssembly."
---

# IL2CPP Metadata Extraction

IL2CPP games ship a native GameAssembly plus global-metadata.dat. Extracting metadata gives class names, field offsets and method RVAs, which recovers most of the game API without full static RE.

**Category:** RE & Foundations

## When to use

- The job touches: Extract Unity IL2CPP metadata, method addresses, class layouts and strings from GameAssembly.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Locate GameAssembly.dll and global-metadata.dat; confirm metadata version/magic and match the game build.
2. Dump the metadata (Il2CppDumper or equivalent) to produce dump.cs, il2cpp.h and script.json with method RVAs.
3. Resolve the key methods for the features (player class, update, damage, input) to RVAs and build signatures.
4. Validate field offsets dynamically by reading a live instance and checking expected values.
5. For encrypted or obfuscated metadata, note the protection and switch to runtime API resolution or method info traversal.

## Technical playbook

- **Metadata version:** Magic differs between Unity versions; using a dumper built for the wrong metadata version produces garbage.
- **Method RVAs:** RVA + module base gives the code address; use script.json for one-click naming in disassemblers.
- **Field offsets:** dump.cs gives logical offsets; validate because some builds add packing or hide fields from metadata.
- **Static fields:** Static fields need the class init/static_fields pointer resolved at runtime rather than a fixed address.
- **Obfuscation:** Name obfuscation changes only labels; structure and offsets remain useful if metadata is readable.

## Quality gates

- [ ] Metadata version and dump tool match the game build hash.
- [ ] Key method RVAs validated in the live process.
- [ ] Field offsets confirmed at runtime for at least one instance.
- [ ] Encrypted/obfuscated metadata path recorded if applicable.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-offset-porting` - Offset Porting Between Builds
- `re-unreal-sdk-dump` - Unreal Engine SDK Dump
- `re-pdb-symbol-recovery` - PDB & Symbol Recovery
