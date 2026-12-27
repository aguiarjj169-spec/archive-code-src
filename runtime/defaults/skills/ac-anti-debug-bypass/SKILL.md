---
name: ac-anti-debug-bypass
description: "Analyze and bypass anti-debug checks selectively: PEB flags, NtQueryInformationProcess, timing checks, exceptions and trap flags."
---

# Anti-Debug Bypass

Anti-debug checks ask whether a debugger is present through many independent probes. Map which probes the target uses, then neutralize only those with the smallest change (debugger plugin, selective hook, field cleanup).

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Analyze and bypass anti-debug checks selectively: PEB flags, NtQueryInformationProcess, timing checks, exceptions and trap flags.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Enumerate probes: check imports/calls to IsDebuggerPresent, CheckRemoteDebuggerPresent, NtQueryInformationProcess, NtQuerySystemInformation, OutputDebugString, timing APIs.
2. Static find: look for PEB accesses (gs:[0x60] BeingDebugged, NtGlobalFlag), system calls with debug classes, RDTSC/QPC deltas, INT 2D/INT3/ICE breakpoint tricks.
3. Use a debugger with a stealth profile (ScyllaHide/TitanHide-class plugins) and verify each probe's result is clean.
4. For remaining checks, patch the check result branch or hook the API only in the game process while keeping behavior otherwise intact.
5. Confirm by attaching the debugger and running past init into gameplay without exit/kick.

## Technical playbook

- **PEB fields:** BeingDebugged at PEB+2, NtGlobalFlag at PEB+0xBC (x64); clear via plugin or during attach.
- **NtQueryInformationProcess:** ProcessDebugPort (7), ProcessDebugObjectHandle (0x1E), ProcessDebugFlags (0x1F NoDebugInherit) - hook or return clean values.
- **Timing:** RDTSC/QPC deltas around instructions detect single-stepping; normalizers or VM-exit aware timing needed.
- **Exception traps:** INT3/INT2D/ICEBP and SEH/VEH tricks detect debugger by who handles the exception.
- **Selective only:** Do not blanket-disable all anti-debug APIs; targeted fixes reduce side effects and detection mismatch.

## Quality gates

- [ ] List of probes found in target with exact APIs/offsets.
- [ ] Each probe verified clean while debugger attached.
- [ ] Only selective hooks/patches used and documented.
- [ ] Debugger session stays stable through initialization and gameplay.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-integrity-crc` - Integrity & CRC Checks
- `ac-anti-vm` - VM Detection Bypass
- `ac-stackwalk-evasion` - Stack Walk Evasion
