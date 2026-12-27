---
name: ac-etw-telemetry
description: "Understand ETW/ETW-TI telemetry that anti-cheat and Windows consume (process, thread, image, syscall, memory events) and what blinding can and cannot hide."
---

# ETW & Telemetry Blinding

ETW providers log process/thread/image loads; ETW-TI gives kernel-level threat intelligence events (syscall usage, memory operations) to security products. Blinding ETW hides user-mode provider events from subscribers but not kernel callbacks or server telemetry.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Understand ETW/ETW-TI telemetry that anti-cheat and Windows consume (process, thread, image, syscall, memory events) and what blinding can and cannot hide.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Inventory ETW providers relevant to cheats: Microsoft-Windows-Kernel-Process, Kernel-Image, Threat-Intelligence, Syscall providers.
2. Understand who consumes them: Windows Defender/EDR, AC's own user-mode consumers, and kernel ETW-TI consumers.
3. For research, map how provider enablement works (EtwpProviderList / trace sessions) and which callbacks run on event write.
4. Test whether your target AC actually consumes ETW; if not, blinding adds risk without benefit.
5. If needed, neutralize only specific provider enablement in lab, and record system stability/other software side effects.

## Technical playbook

- **ETW-TI:** Kernel threat-intel provider events are generated inside the kernel for syscalls/memory operations and consumed by registered kernel consumers; user-mode provider blinding does not stop TI generation.
- **Provider callbacks:** EtwpRegister / EtwRegister callbacks and EtwThreatIntProvRegHandle are internal structures that change across Windows builds.
- **Blinding side effects:** Disabling process/image providers impacts Event Viewer, Defender, troubleshooting tools; system-wide effects are broad.
- **AC-specific:** Many game ACs rely on their own kernel callbacks/heartbeat, not ETW; check actual evidence before investing.
- **Server telemetry:** ETW blinding never affects data the game sends to its own servers.

## Quality gates

- [ ] Evidence that target AC actually consumes ETW or conclusion that it does not.
- [ ] Scope of any blinding limited to specific providers/consumers, not system-wide disable.
- [ ] Side effects on security/OS tools listed.
- [ ] Server-side telemetry limits stated.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-screenshot-detection` - Screenshot & Overlay Detection
- `ac-heartbeat` - Heartbeat & Watchdog Analysis
- `ac-surface-mapping` - Anti-Cheat Surface Mapping
