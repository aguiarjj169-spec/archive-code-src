---
name: ac-handle-stripping
description: "Understand how kernel AC strips or blocks handles to the game process, and design tooling that needs fewer or different access rights."
---

# Handle Stripping & Access Evasion

Handle stripping removes dangerous access rights (write/operation) from handles opened by non-game processes, so a cheat's ReadProcessMemory write path fails. Options: read-only external design, kernel-assisted physical reads, or duplicate handles before stripping.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Understand how kernel AC strips or blocks handles to the game process, and design tooling that needs fewer or different access rights.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Verify stripping: open game process from a test tool, check granted rights via NtQueryObject and attempt a write.
2. Identify callback source: AC driver's ObRegisterCallbacks for PsProcessType/PsThreadType.
3. Minimize needs: use read-only features (ESP/radar) with stripped handles still working; avoid write paths requiring VM_WRITE.
4. For write/kernel needs: perform reads/writes from kernel driver or physical memory instead of a user handle.
5. If researching callback neutralization, document PatchGuard risk and prefer hypervisor/memory-layer methods over array patching.

## Technical playbook

- **ObRegisterCallbacks:** PreOperation callback receives OB_PRE_OPERATION_INFORMATION and can modify DesiredAccess removing PROCESS_VM_WRITE etc.
- **Granted access:** Windows may grant a handle with reduced rights instead of failing; always check actual rights.
- **Read-only path:** Stripping usually preserves PROCESS_VM_READ; external ESP/overlay designs often survive with read rights.
- **Kernel reads:** Driver can use KeStackAttachProcess + MmCopyVirtualMemory / physical walk bypassing user handle restrictions.
- **Thread handles:** Thread access rights are also stripped (THREAD_SET_CONTEXT etc.); injection via thread context needs kernel path.

## Quality gates

- [ ] Handle rights actually granted recorded (NtQueryObject output) and write attempt result.
- [ ] Feature set mapped to required rights; read-only path implemented if possible.
- [ ] Kernel-assisted path documented if write is needed.
- [ ] PatchGuard risk noted for any callback-related approach.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-stackwalk-evasion` - Stack Walk Evasion
- `ac-screenshot-detection` - Screenshot & Overlay Detection
- `ac-etw-telemetry` - ETW & Telemetry Blinding
