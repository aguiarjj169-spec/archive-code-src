---
name: ac-stackwalk-evasion
description: "Understand kernel stack walks (NMI/APC/DPC) used by anti-cheat and reduce suspicious driver frames in stacks."
---

# Stack Walk Evasion

Kernel AC can trigger an NMI/APC and walk the current thread's stack to see which drivers are executing or were called. A cheat driver with a clean-looking stack needs return-address spoofing or hardware-level isolation.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Understand kernel stack walks (NMI/APC/DPC) used by anti-cheat and reduce suspicious driver frames in stacks.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Learn when the target AC triggers stack walks: NMI periodic, APC delivery, DPC timing, specific system calls.
2. Analyze your driver's call chain: where your frames appear (driver code, ntoskrnl calls, user-mode transitions).
3. Reduce footprint: keep operations short, avoid calling ntoskrnl APIs from sensitive contexts or use gadgets for indirect return spoofing.
4. For deeper evasion, move code outside normal kernel stack view (hypervisor EPT hooks, physical memory operations from a clean context).
5. Test using a stack-walk tool/driver (or the AC itself in lab) to check whether your frames are visible.

## Technical playbook

- **NMI walk:** NMI runs at high IRQL on current CPU; stack contains interrupted code path, exposing any driver frames active at that moment.
- **Return spoofing:** Replace return address on stack with a legitimate ntoskrnl gadget (e.g., a ret-heavy function) before calling APIs, so the walk sees ntoskrnl frames above your call.
- **Clean context:** Do heavy memory reads in a separate worker thread with short-lived driver frames, or via physical memory reads with minimal call stack.
- **Thread start:** Thread created by driver shows abnormal start/stack; prefer existing system threads, work items, or hypervisor side.
- **Hypervisor:** EPT hooking keeps guest kernel code clean; hypercall communication executes outside guest stack.

## Quality gates

- [ ] Stack-walk exposure tested with the actual target AC or a walker tool in lab.
- [ ] Driver frames minimized or spoofed; spoof address verified as valid ntoskrnl gadget.
- [ ] Thread creation and work item patterns documented.
- [ ] Residual frames/context exposure listed honestly.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-anti-vm` - VM Detection Bypass
- `ac-handle-stripping` - Handle Stripping & Access Evasion
- `ac-screenshot-detection` - Screenshot & Overlay Detection
