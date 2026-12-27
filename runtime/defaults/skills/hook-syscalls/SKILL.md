---
name: hook-syscalls
description: "Use direct syscalls and understand user-mode syscall hooks (ntdll detours) used by anti-cheat and evasive code."
---

# Direct Syscalls & Syscall Hooking

Anti-cheat often hooks ntdll or uses direct syscalls to bypass EDR-style hooks. Alternatively an AC may hook syscall stubs to inspect arguments. Knowing syscall numbers per Windows build is foundational.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Use direct syscalls and understand user-mode syscall hooks (ntdll detours) used by anti-cheat and evasive code.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Get the Windows build number (NtBuildNumber / RtlGetVersion) and source syscall numbers from a matching table or fresh ntdll.
2. For direct call: stub with syscall instruction, args in standard registers and syscall number in RAX; for WOW64 watch the different convention.
3. For hooking: patch ntdll syscall stub prologue or hook at KiFastSystemCall boundary; understand which callers bypass via direct syscalls.
4. Test with a harmless syscall (e.g., NtQueryInformationProcess) and compare results against ntdll call.
5. Keep syscall table version-keyed and fail fast on unknown Windows build.

## Technical playbook

- **Build-specific numbers:** Syscall IDs differ across Windows builds; a wrong ID executes a different function - this is a classic crash cause.
- **Arguments:** x64 syscall convention: RAX = SSN, R10 = RCX, RDX, R8, R9; the syscall clobbers RCX/R11.
- **ntdll hooks:** If EDR/AC hooks ntdll, direct syscall bypasses those hooks but shows up in stack traces from non-ntdll memory.
- **Syscall tracing:** ETW-TI and kernel callbacks observe syscalls regardless; direct syscalls are not invisible to the kernel.
- **x86 WOW64:** WOW64 uses syscall via wow64cpu / heaven's gate; syscall numbers for WOW64 differ from native x64.

## Quality gates

- [ ] SSN table matched to exact Windows build and confirmed with fresh ntdll extraction.
- [ ] Direct call compared against ntdll result on test API.
- [ ] Caller stack origin understanding documented (ntdll vs anonymous memory).
- [ ] Build mismatch path refuses to run rather than guessing SSNs.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-kernel-callbacks` - Kernel Callback Interception
- `hook-inline-detours` - Inline Hooking & Detours
- `hook-iat-eat` - IAT/EAT Hooking
