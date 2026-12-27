---
name: re-dynamic-debugging
description: "Attach a debugger to a game target, set breakpoints, trace data flow and capture runtime state safely."
---

# Dynamic Debugging Playbook

Dynamic debugging confirms what static analysis only suggests. You watch the game touch the exact memory, API or branch that matters, then record the registers and memory as proof.

**Category:** RE & Foundations

## When to use

- The job touches: Attach a debugger to a game target, set breakpoints, trace data flow and capture runtime state safely.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `RE & Foundations` stage.

## Workflow

1. Launch or attach with the matching debugger (x64dbg/x32dbg/WinDbg) and note modules and ASLR base.
2. Set breakpoints from static anchors: API imports, string accesses, candidate functions, hardware watchpoints on target values.
3. Capture registers, stack arguments and key memory at each hit; save a screenshot or log excerpt.
4. Single-step only the decision region; use tracing or conditional breakpoints instead of stepping whole loops.
5. Convert observations into RVAs plus module-relative offsets and write them to the evidence log.

## Technical playbook

- **Breakpoint ladder:** Software BP for code, hardware BP for read/write watchpoints on a value, memory BP on access ranges; pick the least intrusive that answers the question.
- **Anti-debug interference:** If attach fails, check the anti-debug surface skill and apply a minimal selective bypass before deep tracing.
- **Conditional filters:** Break only when a register equals the player pointer or a counter hits a threshold to skip hot loops.
- **Watchpoints:** Hardware watchpoints give the writer/reader of health, ammo or coordinates directly without knowing the struct layout.
- **Evidence format:** Log hit address as module+offset, register arguments, memory before/after and the command used.

## Quality gates

- [ ] Each runtime finding includes module, RVA, thread and registers or memory dump.
- [ ] Watchpoint or breakpoint hit was reproduced at least twice.
- [ ] ASLR-relative address conversion was checked against the loaded module base.
- [ ] Any anti-debug bypass used is documented and minimal.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `re-static-analysis` - Static Analysis Workflow
- `re-pattern-scanning` - AOB / Pattern Scanning
- `re-signature-creation` - Stable Signature Creation
