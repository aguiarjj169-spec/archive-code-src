---
name: hook-iat-eat
description: "Redirect imported or exported function pointers to intercept API calls without patching code."
---

# IAT/EAT Hooking

IAT hooking swaps a module's import table entry so its calls land in your handler. It is clean for per-module interception and leaves code pages untouched, but needs forwarding to the original.

**Category:** Hooking & Render Hooks

## When to use

- The job touches: Redirect imported or exported function pointers to intercept API calls without patching code.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Hooking & Render Hooks` stage.

## Workflow

1. Parse target module import directory; locate the IMAGE_IMPORT_DESCRIPTOR and the IAT entry for the API.
2. Save original function pointer; write your handler address into the IAT slot after VirtualProtect.
3. In handler, call original (or the real API from a clean module) and optionally modify arguments/result.
4. Restore protection; keep a list of patched slots for unhook.
5. Verify the target actually calls through the IAT (not a direct/delay import or GetProcAddress) before relying on it.

## Technical playbook

- **Per-module scope:** IAT hook affects only the module whose IAT you patch; other modules still call the real API.
- **Delay imports:** Delay-load entries appear only after first call; resolve via LoadLibrary/GetProcAddress hook or patch the delay descriptor.
- **Forwarded imports:** Imports can be forwarded to another DLL; resolve the final target and hook at the right level.
- **Original pointer:** Save and restore the exact original pointer; do not reconstruct it with GetProcAddress after the fact if the target may use a hotpatched version.
- **EAT:** Export Address Table hooking is useful for DLLs whose exports other modules import; patch the EAT entry in the source module.

## Quality gates

- [ ] IAT slot address belongs to a valid import descriptor in the target module.
- [ ] Original pointer saved and restored on unhook.
- [ ] Unhook works and target runs after removing hook.
- [ ] Direct-call bypass checked (import may be inlined by linker with LTCG).
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `hook-inline-detours` - Inline Hooking & Detours
- `hook-vmt` - VMT / VTable Hooking
- `hook-trampoline-safety` - Trampoline & Code Cave Safety
