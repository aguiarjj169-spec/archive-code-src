---
name: java-android-re
description: Java and Android reverse engineering (APK, DEX, JAR, AAR, classes) — jadx decompilation to a source tree, resources and manifest with apktool, fine decompilation with Vineflower, smali editing and APK rebuild. Load as soon as the target is an apk/jar/dex.
---
# Java / Android

## Decompiling to sources
```sh
# APK/DEX/JAR → Java + decoded resources
jadx -d work/out/<name>/jadx --show-bad-code --deobf target.apk
# JAR/classes: Vineflower often yields better Java (lambdas, generics, switch on strings)
vineflower target.jar work/out/<name>/vineflower/
```
`--show-bad-code` keeps the methods jadx could not structure (otherwise they disappear into comments). `--deobf` renames a/b/c identifiers to unique names, handy for grep. Then: grep in `sources/`.

Android entry points: `resources/AndroidManifest.xml` (exported activities, the Application's `android:name`, permissions, receivers), then the `onCreate` of the Application and of the LAUNCHER activity.

## Native code inside an APK
`lib/<abi>/*.so`: JNI libraries → native pipeline (`ghidra-export`, r2). Look for `JNI_OnLoad` and the `Java_<package>_<class>_<method>` functions; if absent, the methods are registered dynamically via `RegisterNatives` (follow the table passed as an argument).

## Editing and rebuilding an APK
```sh
apktool d target.apk -o work/out/<name>/apktool      # smali + resources
# … edit smali / resources …
apktool b work/out/<name>/apktool -o work/out/<name>/rebuilt.apk
```
The rebuilt APK must be aligned and signed before installation (`zipalign`, `apksigner`: Android build-tools, not provided in the lab — say so to the user rather than improvising).

## Pitfalls
- Multi-dex: jadx handles all `classes*.dex` of an APK in one pass; do not process them separately.
- Android packers (code loaded from an encrypted asset via `DexClassLoader`): the visible DEX is only a loader; the real DEX must be recovered at runtime (Frida).
- Kotlin: `@Metadata` annotations and `$lambda$`, `Companion` names are normal, not obfuscation.