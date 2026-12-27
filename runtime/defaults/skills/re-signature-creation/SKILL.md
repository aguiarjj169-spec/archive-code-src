---
name: re-signature-creation
description: "Create stable, unique AOB signatures that survive game updates and version changes."
---

# Stable Signature Creation

A signature is a contract with the next build. Make it survive compiler noise, link shifts and minor refactors by choosing stable semantic neighborhoods instead of fragile raw bytes.

**Category:** RE & Foundations

## When to use

- The job touches: Create stable, unique AOB signatures that survive game updates and version changes.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Pick the target function or struct anchor and collect at least two builds when possible.
2. Diff the bytes between builds; keep only the instruction sequence that stays constant.
3. Prefer string-adjacent code, unique constants, uncommon immediates or specific call sequences.
4. Generate the signature with explicit wildcard masks and test uniqueness against the whole module.
5. Version the signature: attach a minimum build or date and a verification routine for neighbor bytes.

## Technical playbook

- **Semantic anchors:** Calls to rare APIs, unusual float constants and error strings make signatures more durable than generic prologues.
- **Mask aggressively:** Wildcard every rel32/disp32; a single unmasked relocation byte breaks the signature on the next patch.
- **Length vs noise:** Aim for 24-48 bytes; longer is only better when the extra bytes are stable, not padding.
- **Self-check:** After matching, validate one or two known instrs at offset +N before trusting the address.
- **Version table:** Keep a small JSON table: signature id, hex, mask, module, target RVA, tested build hash.

## Quality gates

- [ ] Signature tested across at least two builds or one build plus one synthetic shift.
- [ ] Unique match confirmed in the module; false-positive count zero.
- [ ] Post-match validation bytes specified.
- [ ] Signature and mask stored in versioned config, not in code.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-pattern-scanning` - AOB / Pattern Scanning
- `re-struct-recovery` - Struct & Class Recovery
- `re-offset-porting` - Offset Porting Between Builds
