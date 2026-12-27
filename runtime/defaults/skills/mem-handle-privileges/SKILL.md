---
name: mem-handle-privileges
description: "Obtain and use Windows process/handle privileges correctly for external tools and injection."
---

# Handle Privileges & Access Rights

Access failures usually come from wrong rights or missing privileges, not from magic. Understand what each right allows, enable SeDebugPrivilege when appropriate, and keep handles minimal.

**Category:** Process & Memory

## When to use

- The job touches: Obtain and use Windows process/handle privileges correctly for external tools and injection.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Request only the access rights required for the operation (query, read, write, create thread).
2. When access denied on a normal own process, check elevation and enable SeDebugPrivilege in your token.
3. Use NtQueryInformationProcess / QueryFullProcessImageName to verify identity when needed.
4. Close handles promptly and avoid duplicated handle inheritance unless required.
5. Document when a target is protected and access is expected to fail.

## Technical playbook

- **Rights map:** PROCESS_VM_READ for RPM, PROCESS_VM_WRITE + PROCESS_VM_OPERATION for WPM/VirtualAllocEx, PROCESS_CREATE_THREAD for CreateRemoteThread.
- **SeDebugPrivilege:** Requires admin token; enable via AdjustTokenPrivileges, useful only for non-protected processes you own.
- **Protected processes:** PPL/anti-cheat protected games deny even elevated opens; handle status and do not fight the boundary.
- **Impersonation:** For file handles of another user/system, impersonation needs SeImpersonatePrivilege; rarely needed for game tools.
- **Failure reporting:** Log GetLastError and access mask; access denied at OpenProcess is itself diagnostic evidence.

## Quality gates

- [ ] Access mask is minimal for the chosen operation.
- [ ] Privilege enablement checked with return status, not assumed.
- [ ] Handle leaks checked (Process Explorer or handle counter).
- [ ] Expected-fail cases (protected process) are reported clearly.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-value-scanning` - Value Scanning
- `mem-dll-injection` - DLL Injection Basics
- `mem-manual-mapping` - Manual Mapping Loader
