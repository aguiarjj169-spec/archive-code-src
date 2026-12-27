---
name: mem-thread-hijack
description: "Run code in a target by hijacking an existing thread context or queuing an APC to an alertable thread."
---

# Thread Hijack & APC Injection

Thread hijack and APC injection avoid CreateRemoteThread by using the target's own scheduling. They need precise context save/restore and a target thread that will execute the queued work.

**Category:** Process & Memory

## When to use

- The job touches: Run code in a target by hijacking an existing thread context or queuing an APC to an alertable thread.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Enumerate target threads and pick one that is running or alertable (for APC: a thread in an alertable wait).
2. For APC: VirtualAllocEx shellcode, resolve QueueUserAPC in target and queue the remote function to the thread.
3. For hijack: SuspendThread, GetThreadContext, save context, redirect RIP to shellcode/stub, set context, resume.
4. Shellcode calls the real target (LoadLibrary/init stub), then restores original context or returns cleanly.
5. Verify execution by side effect/log; clean up saved context and allocations.

## Technical playbook

- **Alertable waits:** APCs only run when the thread enters an alertable state; most game render/input threads may never do so.
- **Context layout:** SPECIAL_REGISTERS: preserve segment registries on x86; on x64 ContextFlags must include CONTROL and INTEGER.
- **Shellcode needs:** Position-independent stub with no absolute addresses; get module base via PEB or pass via context registers.
- **Timing:** Resume/restore happens fast; deadlocks occur if you suspend the thread while it holds loader/heap locks.
- **Detection:** Thread start address pointing to unbacked memory is suspicious to AC; use module-backed trampolines if stealth matters.

## Quality gates

- [ ] Original thread context saved and restored (or documented stub return).
- [ ] Target thread selection criteria and risk of lock-holding documented.
- [ ] Execution verified by observed side effect.
- [ ] Remote allocation cleanup handled.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-manual-mapping` - Manual Mapping Loader
- `mem-module-stomping` - Module Stomping & Hollowing
- `mem-injection-selection` - Injection Method Selection
