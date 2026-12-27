---
name: ac-heartbeat
description: "Analyze periodic AC heartbeats, watchdog threads and integrity re-checks to understand what is reported when and what happens if it stops."
---

# Heartbeat & Watchdog Analysis

Anti-cheat rarely checks once. Heartbeats send telemetry periodically, watchdogs monitor threads/processes, and failures trigger delayed actions. Map timing, payload, triggers and fallback behavior before touching anything.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Analyze periodic AC heartbeats, watchdog threads and integrity re-checks to understand what is reported when and what happens if it stops.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Observe periodic behavior: network heartbeats, thread wakeups, memory scans at intervals; capture with ETW/API monitors/network capture.
2. Identify watchdog threads and what they verify (module integrity, AC service alive, thread presence, debug flags).
3. Map failure responses: kick, freeze, ban report, delayed flag; determine what triggers each.
4. Never simply kill the watchdog or block the endpoint: missing heartbeats are themselves detectable. Instead keep the loop running and make the checks pass.
5. Record timing intervals and payload structure in lab notes for the tested version.

## Technical playbook

- **Heartbeat cadence:** Typical intervals 5-60 seconds; irregular/jittered timing may indicate randomized checks.
- **Encryption:** Payloads usually encrypted/signed; extracting keys from client gives format but server still sees your account.
- **Service dependency:** Killing AC service/threads may cause game exit via watchdog; keep components alive.
- **Fail-open vs fail-closed:** Some checks only log; others immediately terminate. Determine per check before touching.
- **Delayed reporting:** Flags may be batched and sent later; local success now is not a guarantee.

## Quality gates

- [ ] Heartbeat/watchdog inventory with intervals and consumers observed.
- [ ] Failure response mapped per check (log/kick/ban).
- [ ] Chosen approach keeps heartbeats flowing rather than blocking them.
- [ ] Timing, payload format and version recorded for future re-test.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-etw-telemetry` - ETW & Telemetry Blinding
- `ac-surface-mapping` - Anti-Cheat Surface Mapping
- `ac-eac` - EAC Research Notes
