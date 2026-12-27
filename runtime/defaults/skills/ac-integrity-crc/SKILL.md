---
name: ac-integrity-crc
description: "Find and handle code integrity checks: CRC/hash over game modules, import checks, page permission checks and self-healing."
---

# Integrity & CRC Checks

Integrity checks compare code bytes against expected hashes. A patch in a checked module is detected unless you neutralize the checker or avoid modifying checked bytes (hook outside, restore temporarily, or hook the check).

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Find and handle code integrity checks: CRC/hash over game modules, import checks, page permission checks and self-healing.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Find integrity routines: references to code sections, CRC/hash APIs, self-module reads and known check strings.
2. Determine scope: whole module hash, per-section CRC, per-function checksum or periodic random sampling.
3. Identify the comparator and its consumers: local kick, log to AC service, heartbeat flag, delayed report.
4. Choose approach: patch comparator result, restore bytes during checks and patch outside check window, or make changes only in non-checked regions.
5. Re-verify by running the check after patch in a lab copy and confirming no report/flag is produced.

## Technical playbook

- **Hashing loop:** Recognize MD5/SHA/CRC32 loops or BCrypt/CryptHash calls over module base/size; memory reads of own image are a strong signal.
- **Self-heal:** Some checks repair or re-copy code after mismatch; a one-time patch can disappear. Hook the restore or patch the source.
- **Result flag:** Find where mismatch sets a boolean/flag or calls exit/report; patching the branch is cleaner than fighting every hash.
- **Sampling:** Random sampling checks mean you cannot assume timing; neutralize the checker or stay outside checked pages.
- **Do not confuse with OS:** OS code integrity/HVCI is separate from in-game checks; know which one is the blocker.

## Quality gates

- [ ] Integrity routine(s) identified with scope and call frequency.
- [ ] Comparator or result consumer located and patched/hooked or byte-restore strategy verified.
- [ ] Lab test shows no mismatch flag or report after patch.
- [ ] Patch location and bytes documented with backup.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-kernel-checks` - Kernel-mode AC Checks
- `ac-anti-debug-bypass` - Anti-Debug Bypass
- `ac-anti-vm` - VM Detection Bypass
