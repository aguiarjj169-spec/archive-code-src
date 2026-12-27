---
name: ac-vac
description: "Research Valve Anti-Cheat: user-mode game modules, signature scans, trust factors, VAC Live and server-side detection."
---

# VAC / VAC Live Research Notes

VAC is mostly user-mode and server-assisted: modules loaded in the game process, known cheat signatures, module trust and delayed ban waves. It focuses on signature and behavioral detection with server corroboration rather than a boot kernel driver.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Research Valve Anti-Cheat: user-mode game modules, signature scans, trust factors, VAC Live and server-side detection.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Inventory VAC modules loaded in-game (steamclient/vac modules), game process modules and known trusted modules.
2. Map detection style: signature scans of loaded modules/memory, module trust (unknown/unsigned modules), process handles.
3. Understand behavioral/server side: stats anomalies, Overwatch-style review (CS), delayed bans, VAC Live mid-match cancellation.
4. Approach test targets in offline/bot matches or community servers without VAC, then only evaluate on live with clear risk awareness.
5. Keep a clean test account and document exact module/signature exposure for each approach.

## Technical playbook

- **User-mode scan:** VAC scans game process memory and modules; private-mapped or injected code with recognizable signatures is the primary detection surface.
- **Module trust:** Loading unusual DLLs into the game process is a risk factor; external tools that never inject have a much smaller surface.
- **Delayed bans:** Bans are often batched; absence of immediate ban is not proof of undetected.
- **VAC Live:** Mid-match cancellation can stop matches based on detected behavior; server-side checks matter.
- **No kernel driver:** VAC does not install a kernel driver like EAC/BE, making external/external-overlay approaches qualitatively different from kernel AC.

## Quality gates

- [ ] VAC module inventory and scan style documented from lab observation.
- [ ] External vs internal exposure compared with concrete indicators.
- [ ] Test environment (offline/bot/community) recorded; no false clean verdict from short sessions.
- [ ] Delayed-ban and VAC Live risks stated.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-vanguard` - Vanguard Research Notes
- `ac-usermode-checks` - User-mode AC Checks
- `ac-kernel-checks` - Kernel-mode AC Checks
