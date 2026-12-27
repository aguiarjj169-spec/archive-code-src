---
name: hook-kernel-callbacks
description: "Understand and intercept kernel notification callbacks (process/thread/image/registry) used by anti-cheat drivers."
---

# Kernel Callback Interception

Kernel anti-cheat drivers register callbacks to observe process creation, thread creation, image loads and registry access, and may block operations. Mapping them tells you what telemetry exists before any evasion.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Understand and intercept kernel notification callbacks (process/thread/image/registry) used by anti-cheat drivers.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Enumerate registered callbacks: PsSetCreateProcessNotifyRoutine(Ex), PsSetCreateThreadNotifyRoutine(Ex), PsSetLoadImageNotifyRoutine, CmRegisterCallbackEx.
2. Resolve callback arrays (e.g., PspCreateProcessNotifyRoutine) with version-appropriate patterns for the Windows build.
3. Identify the anti-cheat driver's callback entries by driver object/function ownership and log what they check.
4. For research, intercept/disable a specific callback via array patching or return-value manipulation, keeping a restore record.
5. On PatchGuard-protected systems prefer documented behavior changes or user-mode layers; callback array patching risks bugcheck.

## Technical playbook

- **Callback arrays:** Notify routine arrays are internal, undocumented and change across Windows builds; pattern-based resolution needed.
- **PatchGuard:** PG checks critical structures including callback arrays on x64; modifying them can trigger bugcheck 0x109.
- **Registry callbacks:** CmRegisterCallbackEx callbacks receive REG_NOTIFY_CLASS; operations can be blocked by returning non-success.
- **Routine ownership:** Map callback function addresses to loaded drivers to attribute telemetry to the AC or other security product.
- **Restore discipline:** Keep original values and restore order; leaked modifications cause instability after unload.

## Quality gates

- [ ] Each relevant callback mapped to its owning driver and target notification type.
- [ ] Windows build dependency of offsets/patterns documented.
- [ ] PatchGuard risk assessed and alternative user-mode approach named if applicable.
- [ ] Any modification has a restore path and was tested only in a disposable VM.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-wndproc-input` - WndProc & Input Hooking
- `hook-syscalls` - Direct Syscalls & Syscall Hooking
- `hook-inline-detours` - Inline Hooking & Detours
