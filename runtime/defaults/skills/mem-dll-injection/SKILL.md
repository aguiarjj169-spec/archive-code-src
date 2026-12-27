---
name: mem-dll-injection
description: "Inject a DLL into a target game with LoadLibrary and CreateRemoteThread, with correct cleanup and error handling."
---

# DLL Injection Basics

Classic DLL injection remains the simplest way to run internal cheat code. The implementation details that matter: bitness match, full DLL path, write permission, thread wait and clean unload plan.

**Category:** Process & Memory

## When to use

- The job touches: Inject a DLL into a target game with LoadLibrary and CreateRemoteThread, with correct cleanup and error handling.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Confirm target bitness and that the DLL matches it (x64 DLL for x64 game).
2. OpenProcess with VM_OPERATION | VM_WRITE | CREATE_THREAD | QUERY_INFORMATION.
3. VirtualAllocEx a buffer, WriteProcessMemory the full DLL path (Unicode or ANSI matching target).
4. Resolve LoadLibraryW address in the target's kernel32 (same base across same-bitness processes), CreateRemoteThread, wait for exit.
5. Check module is loaded (toolhelp snapshot), free the remote buffer, and plan unload via a remote FreeLibrary thread when done.

## Technical playbook

- **Path resolution:** Use the absolute DLL path; relative paths resolve against the target's cwd and silently fail.
- **LoadLibrary address:** kernel32.dll usually shares the same base across processes of the same bitness; resolve locally for the target arch.
- **Wait and result:** Wait on the remote thread and check exit code equals module handle; HMODULE 0 means load failed.
- **Anti-cheat visibility:** CreateRemoteThread + LoadLibrary is highly visible to AC. Use only in lab or offline targets; for online targets study detection surfaces first.
- **Unload path:** Provide an in-DLL shutdown path before FreeLibrary so hooks/threads are removed cleanly.

## Quality gates

- [ ] Target and DLL bitness verified before injection.
- [ ] Remote allocation and thread handles closed; buffer freed.
- [ ] Load success validated by module list and in-DLL init log.
- [ ] Clean unload procedure exists and is tested.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-handle-privileges` - Handle Privileges & Access Rights
- `mem-manual-mapping` - Manual Mapping Loader
- `mem-thread-hijack` - Thread Hijack & APC Injection
