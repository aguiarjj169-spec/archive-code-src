---
name: ac-usermode-checks
description: "Enumerate and analyze user-mode anti-cheat checks: process/window scans, module lists, handle queries, debugger flags and input hooks."
---

# User-mode AC Checks

User-mode anti-cheat runs inside the game or its service and inspects the environment with ordinary Win32/NT APIs. Knowing which APIs/telemetry it uses tells you what it sees and what a clean implementation looks like.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Enumerate and analyze user-mode anti-cheat checks: process/window scans, module lists, handle queries, debugger flags and input hooks.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Enumerate the AC user-mode modules and their imports: process/thread enumeration, toolhelp, window enumeration, registry, file scans.
2. Trace checks around game heartbeat: dump loaded modules, open handles, windows, and debug flags at each tick.
3. Map each check to the data source: PEB, TEB, NtQuerySystemInformation, NtQueryInformationProcess, EnumWindows, CreateToolhelp32Snapshot.
4. Assess what your approach exposes to each source (private memory, injected module, overlay window class/title, thread start).
5. Choose avoidance over hooking where possible: reduce footprint instead of patching every check.

## Technical playbook

- **PEB/TEB fields:** BeingDebugged, NtGlobalFlag, HeapFlags, ProcessHeap; debugger checks read these directly.
- **Process/thread queries:** NtQueryInformationProcess (ProcessDebugPort/Flags/ObjectHandle), NtQuerySystemInformation (SystemProcessInformation, SystemModuleInformation).
- **Window checks:** EnumWindows/FindWindow by class/title/process; overlay windows with known names or styles are a quick signature.
- **Module scans:** Comparing loaded modules against disk or expected list; unexpected module paths or unsigned modules stand out.
- **Input checks:** GetAsyncKeyState hook detection or LL keyboard hook presence; synthetic input can be flagged.

## Quality gates

- [ ] Check inventory lists each API/telemetry source and where in the process it runs.
- [ ] Footprint matrix maps your artifacts to the checks that can see them.
- [ ] Avoidance choices preferred over global hooking where documented.
- [ ] Verification shows the chosen approach exposes no new artifact to mapped checks.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-vac` - VAC / VAC Live Research Notes
- `ac-kernel-checks` - Kernel-mode AC Checks
- `ac-integrity-crc` - Integrity & CRC Checks
