---
name: eng-unity-il2cpp
description: "Work inside Unity IL2CPP games: resolve Il2Cpp domain, classes, methods, fields and attach managed logic from native code."
---

# Unity IL2CPP Internals

IL2CPP compiles C# to C++ and ships metadata. Cheat work uses exported IL2CPP API functions (il2cpp_domain_get, il2cpp_class_from_name, il2cpp_resolve_icall, etc.) or dumped metadata to call methods and resolve objects at runtime.

**Category:** Engine Internals

## When to use

- The job touches: Work inside Unity IL2CPP games: resolve Il2Cpp domain, classes, methods, fields and attach managed logic from native code.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Locate GameAssembly.dll and export table: il2cpp_domain_get, il2cpp_domain_get_assemblies, il2cpp_class_from_name, il2cpp_class_get_method_from_name, il2cpp_field_get_offset, il2cpp_resolve_icall.
2. Resolve the image/assembly for Assembly-CSharp, find target classes and methods, get function pointers or invoke via il2cpp_runtime_invoke.
3. For field access: get field offset or read object layout (klass pointer at 0, then fields; check object header 0x10 in Unity layout).
4. Hook native method implementations via il2cpp method pointer + inline detour, or hook API functions.
5. Validate all pointers with the domain/class functions; handle null class/method gracefully on unknown builds.

## Technical playbook

- **Object layout:** Il2CppObject = Il2CppClass* klass + void* monitor, header is typically 0x10 bytes on x64; fields follow in declaration order with alignment.
- **Generics:** Generic class/method instances need il2cpp_class_get_method_from_name or instantiation functions; simple name lookup misses them.
- **Invoke vs direct call:** runtime_invoke handles marshalling/exceptions; direct function pointer is faster but exceptions can unwind C++ frames.
- **Metadata:** dump.cs from Il2CppDumper gives field offsets/method RVAs; verify with runtime since obfuscation can alter names.

## Quality gates

- [ ] Class and method resolved dynamically via IL2CPP exports, not hard-coded offsets.
- [ ] Field read matches expected live game values.
- [ ] Hook path calls original method correctly with proper args.
- [ ] Null/unknown-version handling returns explicit error.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-netcode` - Netcode & Authority Model
- `eng-unity-mono` - Unity Mono Internals
- `eng-unreal` - Unreal Engine Internal Map
