---
name: re-binary-triage
description: "Identify target binary format, architecture, protection, sections and entry points before any cheat work."
---

# Binary Triage for Game Targets

Triage turns a mystery executable into a one-page fact sheet: what it is, how it is packed, what it imports, and where to dig next. Do this before touching a debugger so every later step is aimed instead of blind.

**Category:** RE & Foundations

## When to use

- The job touches: Identify target binary format, architecture, protection, sections and entry points before any cheat work.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Hash the target (SHA-256) and record path, size, version and Authenticode state.
2. Parse PE headers: machine, subsystem, timestamp, sections, raw vs virtual sizes, entropy per section.
3. Dump imports, delay imports, exports and TLS callbacks; bucket them by role (render, network, input, filesystem, crypto).
4. Scan strings and RTTI for engine families (Unity, Unreal, Source, custom), build paths, PDB names and protector markers.
5. Flag packers/protectors from section names, entropy, import stubs and entry-point section, then choose the next skill.

## Technical playbook

- **Identity first:** Record SHA-256, file size and version resource. Every finding must reference a specific build hash.
- **Section smell test:** Executable writable sections, near-7.9 entropy, zero raw size on code sections or unknown section names signal packing or virtualization.
- **Imports tell the story:** Direct3D/DXGI/Vulkan imports mean render path; ws2_32/winhttp mean online; UnityPlayer/il2cpp or UE4/5 markers give engine.
- **TLS callbacks:** Callbacks run before the entry point and often host early anti-debug or loader logic.
- **Write only observed facts:** Keep OBSERVED (headers, strings) separate from INFERRED (engine guess) and UNKNOWN (protected regions).

## Quality gates

- [ ] A scan of one build hash identifies PE arch, entry point RVA, section table and import categories.
- [ ] Packer/protector verdict is backed by at least two independent signals.
- [ ] Next-step recommendation names the exact skill and tool.
- [ ] No protection is claimed cleared from static triage alone.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-pdb-symbol-recovery` - PDB & Symbol Recovery
- `re-static-analysis` - Static Analysis Workflow
- `re-dynamic-debugging` - Dynamic Debugging Playbook
