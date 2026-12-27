---
name: eng-mobile-unity
description: "Approach Android Unity games: split APKs, patch/repack, frida hooks and IL2CPP on arm64 devices or emulators."
---

# Mobile Unity & Android Notes

Mobile Unity targets are arm64/arm32 IL2CPP or Mono. Typical workflow: pull APK, inspect lib/arm64-v8a/libil2cpp.so and global-metadata.dat, hook native with Frida or patch smali/native lib and repack.

**Category:** Engine Internals

## When to use

- The job touches: Approach Android Unity games: split APKs, patch/repack, frida hooks and IL2CPP on arm64 devices or emulators.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Get APK (adb pull or APKMirror for your own test device), extract with apktool/unzip; inspect lib/<abi>/ and assets/bin/Data/Managed (Mono) or metadata (IL2CPP).
2. For IL2CPP: dump metadata with Il2CppDumper for arm64, locate method RVAs and offsets.
3. Dynamic: Frida script on rooted device/emulator (or repack with frida-gadget) to hook native functions/il2cpp APIs.
4. Patch: modify libil2cpp.so or smali, repack with apktool, sign with apksigner and install (uninstall original or use different package if supported).
5. Test on device/emulator matching ABI and game version; watch for Play Integrity / SafetyNet / pairip checks.

## Technical playbook

- **ABI split:** APKs may ship arm64-v8a only or multiple; match your device/emulator ABI and modify correct lib.
- **Frida gadget:** Embed gadget lib and load via patched smali (System.loadLibrary) for non-rooted testing, or use frida-server on rooted device.
- **Play Integrity:** Server-verified integrity may block modified clients; note as server boundary.
- **ARM64 hooking:** Inline hooks on arm64 need instruction fixups (PC-relative adr/ldr) or trampolines; use proven hook libraries.

## Quality gates

- [ ] APK extracted, decompiled and rebuilt with valid signature.
- [ ] Chosen hook method (Frida/native patch) verified on matching ABI device.
- [ ] Integrity/attestation blockers documented with evidence.
- [ ] Original APK backed up and test performed on own device/account.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-custom-native` - Native C++ Game Patterns
- `eng-netcode` - Netcode & Authority Model
- `eng-unity-il2cpp` - Unity IL2CPP Internals
