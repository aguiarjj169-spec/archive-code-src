---
name: re-offset-porting
description: "Port cheat offsets and patterns from one game build to the next using diffs, patterns and anchors."
---

# Offset Porting Between Builds

Game updates break hard-coded offsets. Porting is a repeatable diff process: compare old and new binaries, match changed functions, resolve new offsets and update signatures so the next update is cheaper.

**Category:** RE & Foundations

## When to use

- The job touches: Port cheat offsets and patterns from one game build to the next using diffs, patterns and anchors.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Archive the old build notes, signatures and hash; hash the new build and confirm the module set.
2. Re-run static triage to see section and import changes; note any new protector or anti-cheat module.
3. For each offset, use the old signature or function fingerprint to locate the corresponding code/data in the new build.
4. If the code changed, disassemble both versions and map the field accesses to find the new offset.
5. Update the config table, bump the build version key and record which offsets were confirmed automatically vs manually.

## Technical playbook

- **Fingerprint matching:** Match functions by call graph and string refs when raw bytes differ; small prologue changes are common between builds.
- **Diff granularity:** Work offset by offset. A full table port hides which offsets actually moved.
- **Schema versioning:** Key config by game build hash/version. Never load old offsets into a new build silently.
- **Regression markers:** Keep a self-test that reads known invariants (e.g., local player readability) before enabling features.
- **Change journal:** Record old vs new RVA and what shifted (offset delta, new indirection, extra field).

## Quality gates

- [ ] Port table lists old value, new value, method and confidence per offset.
- [ ] Every auto-resolved offset was validated with post-match checks or a read test.
- [ ] Build version key is updated and old build artifacts remain archived.
- [ ] No feature enabled when its offset is UNKNOWN.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-struct-recovery` - Struct & Class Recovery
- `re-il2cpp-metadata` - IL2CPP Metadata Extraction
- `re-unreal-sdk-dump` - Unreal Engine SDK Dump
