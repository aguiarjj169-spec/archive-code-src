---
name: dotnet-re
description: Reverse engineering .NET assemblies (managed exe/dll, Unity Mono, C# games and tools) — detection, full decompilation to a C# project with ilspycmd, metadata inspection, recompilation with the lab's .NET SDK. Load as soon as the triage says .NET / MSIL.
---
# .NET: decompile, read, recompile

## Recognizing
`diec f.exe` reports `.NET`; `rabin2 -I f.exe` shows `lang cil`. A tiny native `.exe` next to a `<name>.dll` + `<name>.runtimeconfig.json` = apphost: the real target is the DLL. One big "single-file" exe: extract first (`ilspycmd` can read bundles).

Unity: `<Game>_Data/Managed/Assembly-CSharp.dll` = Mono, directly decompilable. If there is `GameAssembly.dll` + `global-metadata.dat`, it is IL2CPP: native code, Ghidra pipeline (names can be recovered from the metadata with an Il2CppDumper-style tool, not provided).

## Decompiling
```sh
# full C# project (one file per type, .csproj) — the preferred format
ilspycmd -p -o work/out/<name>/src  target.dll
# a single type
ilspycmd -t Namespace.Class target.dll
# list types (c=classes i=interfaces s=structs d=delegates e=enums)
ilspycmd -l cise target.dll
# raw IL when the decompiled C# is wrong or obfuscated
ilspycmd -il -t Namespace.Class target.dll
```
Add `-r <folder>` to resolve dependencies (Unity's `Managed/` folder, runtime). Then: grep in `src/`.

Metadata in Python (the lab venv): `dnfile` (tables, resources, #US strings) — useful to script the extraction of resources or encrypted strings.

## Obfuscation
Unreadable names, giant `switch` statements driven by a state variable, strings passed to a decryption routine: ConfuserEx / .NET Reactor / Dotfuscator (diec often names them). The lab does not ship a dedicated deobfuscator (de4dot). Approach: read the IL (`-il`), isolate the string decryption routine, reimplement it in C# or Python and apply it offline.

## Recompiling
```sh
cd work/out/<name>/src && dotnet build -c Release
```
The decompiled project rarely compiles on the first try: fix the errors one by one (anonymous types, `ref` locals, invalid names from obfuscation). To change a single method without recompiling everything, target a small patch DLL rather than the whole project.

## Pitfalls
- Mixed assemblies (C++/CLI): the native part does not go through ilspycmd → Ghidra.
- The targeted framework version (`TargetFramework`) may not be installed: the lab only has the .NET 10 SDK; target `net10.0` or add the reference packs via NuGet.