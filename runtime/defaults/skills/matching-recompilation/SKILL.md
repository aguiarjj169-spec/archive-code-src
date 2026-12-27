---
name: matching-recompilation
description: Recompiling decompiled code and measuring the gap against the original binary — from pseudocode to a compilable C/C++ source, clang/lld compilation (32/64-bit PE, ELF objects), NASM assembler, objdiff comparison, equivalence testing. Load for any "rebuild the sources", "recompile", "decomp matching" or "patch and rebuild" task.
---
# From pseudocode to a verified binary

Two different goals — ask which one is targeted if unspecified:
- **Functional equivalence**: same behavior, free machine code. Realistic almost always.
- **Matching**: same bytes, function by function. Realistic only with the original compiler, version and options. The lab provides clang (LLVM): an MSVC or GCC binary will not be reproduced byte-perfect. Say so up front.

## 1. Identify the original compiler
`diec <f>` (compiler, version, linker), the PE Rich header (`rabin2 -H`), the strings (`GCC: (`, `clang version`), the prologue style. This fixes what is reachable.

## 2. Clean up the pseudocode
Ghidra's C does not compile as-is. In order:
1. Types: replace `undefined8`, `longlong`, `uint` with `<stdint.h>`; rebuild the `struct`s from the offsets (`*(int *)(p + 0x18)` → a field).
2. Signatures: calling convention and argument count verified on the disassembly, not on the decompiled code.
3. Control: `goto` → loops; `do { } while` with a leading test → `for`.
4. Arithmetic: `CONCAT`, `SUB`, `ZEXT`, `SEXT` are size conversions; multiplications by a magic constant followed by shifts are divisions.
5. Globals: declare `extern` with the address noted in a comment.

## 3. Compile with the lab
```sh
# 64-bit / 32-bit PE
clang   --target=x86_64-w64-mingw32 -O2 -c f.c -o f.obj
clang   --target=i686-w64-mingw32   -O2 -c f.c -o f.obj
clang++ --target=x86_64-w64-mingw32 -O2 -std=c++20 main.cpp -o out.exe      # with linking
# DLL
clang --target=x86_64-w64-mingw32 -shared -o hook.dll hook.c
# ELF object (no Linux sysroot: compile only, no linking)
clang --target=x86_64-unknown-linux-gnu -ffreestanding -O2 -c f.c -o f.o
# ARM64 Windows
clang --target=aarch64-w64-mingw32 -O2 -c f.c -o f.obj
# assembler
nasm -f win64 stub.asm -o stub.obj
```
Project: `cmake -G Ninja -B build -DCMAKE_C_COMPILER=clang -DCMAKE_CXX_COMPILER=clang++ -DCMAKE_BUILD_TYPE=Release && cmake --build build`.

Inspect the result: `llvm-objdump -d -M intel f.obj`, `llvm-readobj --symbols --relocs f.obj`, `llvm-nm`.

## 4. Extract the reference
To compare object against object you need the original function isolated:
- with symbols / original objects: use them as-is;
- otherwise, compare disassemblies: `r2 -q -c 'aa; pdf @ <addr>' orig.exe` against `llvm-objdump -d` of the recompiled object, or extract the bytes (`r2 -q -c 'aa; s <addr>; pcp $FS' orig.exe`) and compare them to the `.text` bytes of the new object.

## 5. Measure
```sh
objdiff-cli diff -1 orig.obj -2 new.obj -o - --format json-pretty <symbol>   # diff of one symbol as JSON (without -o: interactive UI, unusable by an agent)
objdiff-cli report generate -o report.json                 # with an objdiff.json describing the units
radiff2 -A -C orig.exe new.exe                             # per-function similarity between two executables
```
Check the exact syntax with `objdiff-cli --help`: it changes between versions.

## 6. Close the gap, one diff at a time
| Symptom | Lead |
|---|---|
| Same instructions, different registers | declaration / operation order, temporary variables |
| `movsx` instead of `movzx` | type signedness |
| Call present on one side only | inlining: `static inline`, `__attribute__((noinline))`, `-O` level |
| Unrolled or vectorized loop | `-O2` vs `-Os`, `-fno-unroll-loops`, `-fno-vectorize` |
| Different prologue | `-fno-omit-frame-pointer`, `-mno-red-zone`, stack protections |
| `switch` as table vs cascade | number and density of cases, `-fno-jump-tables` |

## 7. Functional equivalence
Write a test bench: same inputs into the recompiled function and into the original (emulated with unicorn — skill `dynamic-analysis` — or called in-process via Frida if the target is safe to run). Report the number of cases tested and branch coverage, not "it works".

## Not provided
MSVC (`cl.exe`) and the Windows SDK are not in the lab (several GB). For matching on an MSVC binary, the Build Tools of the version detected at step 1 are needed: say so to the user.