---
name: ac-surface-mapping
description: "Map every detection surface of a game's anti-cheat before choosing a bypass: user-mode, kernel, network and behavioral."
---

# Anti-Cheat Surface Mapping

Bypass starts with a map, not a guess. Enumerate what the anti-cheat observes: modules, threads, handles, memory properties, callbacks, integrity checks, screenshots, telemetry and server-side statistics. Then decide what to neutralize, avoid or accept.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Map every detection surface of a game's anti-cheat before choosing a bypass: user-mode, kernel, network and behavioral.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Identify the AC product/version via modules, drivers, services, named pipes and driver files on disk.
2. List observation layers: process/thread enumeration, handle table scans, memory region scans (unbacked exec, RWX), window/overlay checks, input hooks, driver callbacks, ETW, screenshots.
3. List integrity checks: module hashing, code section CRC, import table checks, driver certificate/blocklist.
4. List network and behavioral checks: heartbeat, stats anomalies (accuracy, HS rate), server-side validation.
5. Score each surface by detection confidence and effort; choose the minimal set to handle for the chosen features.

## Technical playbook

- **User-mode layer:** OpenProcess handles held by the AC game service, module list snapshots, EnumWindows overlays, thread start checks, known process/name blocklists.
- **Kernel layer:** Drivers registered via service, ObRegisterCallbacks (handle stripping), PsSetCreateThreadNotifyRoutine, image load notify, minifilter, ETW-TI.
- **Integrity layer:** On-disk and in-memory hashes of code sections, import tables, driver signatures, memory page RX checks.
- **Network layer:** Encrypted heartbeat/telemetry upload, session tokens, server-side statistical bans which are not bypassable locally.
- **Boundary honesty:** Some things cannot be bypassed locally (server-authoritative checks, statistical bans). Mark them as limits instead of pretending they are solved.

## Quality gates

- [ ] Each AC driver/module and observation layer listed with evidence (path, module, scan output).
- [ ] Detection surfaces mapped to planned cheat features and residual risk.
- [ ] Non-bypassable server-side surfaces explicitly marked as limits.
- [ ] Bypass plan ordered by minimal effort with restore/verify steps.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-heartbeat` - Heartbeat & Watchdog Analysis
- `ac-eac` - EAC Research Notes
- `ac-battleye` - BattlEye Research Notes
