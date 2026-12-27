---
name: eng-unity-mono
description: "Work with Unity Mono games: patch Assembly-CSharp.dll or hook Mono runtime methods using dnSpy/Il2Cpp-style APIs."
---

# Unity Mono Internals

Mono Unity games ship managed DLLs (Assembly-CSharp.dll) in Managed/. You can reverse with dnSpy, patch IL directly, or from native hook Mono JIT functions / use mono API to resolve and invoke methods.

**Category:** Engine Internals

## When to use

- The job touches: Work with Unity Mono games: patch Assembly-CSharp.dll or hook Mono runtime methods using dnSpy/Il2Cpp-style APIs.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Locate Managed/Assembly-CSharp.dll and related DLLs (mscorlib, UnityEngine.CoreModule); open in dnSpy.
2. Find target classes/methods (player, weapons, game manager); note whether fields are public/private and static instances.
3. Option A: edit IL in dnSpy, save compiled DLL and replace (keep backup; note file integrity/signature checks).
4. Option B: inject native DLL that uses Mono exports (mono_class_from_name, mono_method_get_function_pointer, mono_runtime_invoke) to hook or call methods.
5. Test in a fresh launch and verify both patched and original flows.

## Technical playbook

- **DLL replacement:** Mono loads DLLs from Managed/ at startup; assembly strong-name/signature checks or hashes may block modified files.
- **IL patch vs native hook:** dnSpy IL edit is fastest for logic bypasses; native hooks survive file integrity checks better.
- **Static fields:** Mono static fields live in class metadata/vtable; resolve via mono_class_get_static_field_data.
- **Method pointer:** JIT-compiled native code pointer via mono_compile_method/mono_method_get_function_pointer can be hooked like native.

## Quality gates

- [ ] Patched DLL loads and runs without missing-method exceptions.
- [ ] Backup of original managed DLLs kept.
- [ ] Native hook resolves Mono class/method dynamically.
- [ ] Verification on fresh launch with expected feature behavior.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-unity-il2cpp` - Unity IL2CPP Internals
- `eng-unreal` - Unreal Engine Internal Map
- `eng-source` - Source Engine Cheat Map
