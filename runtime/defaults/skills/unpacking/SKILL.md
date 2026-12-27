---
name: unpacking
description: Detect and undo the packing / protection of an executable before analysis — UPX, generic packers, PyInstaller, installers and containers, encrypted resource payloads. Load when the triage shows high entropy, few imports, unusually named sections, or when the decompiled code makes no sense.
---
# Unpack before analyzing

Decompiling a packed binary wastes time: all you read is the stub. Always settle this question at the triage stage.

## Signs of packing
- `diec <f>` names the packer / protector (UPX, Themida, VMProtect, Enigma, MPRESS, ASPack…).
- `diec -e <f>`: per-section entropy. Above ~7.2 on an executable section = compressed or encrypted.
- `rabin2 -i <f>`: only a handful of imports (`LoadLibraryA`, `GetProcAddress`, `VirtualAlloc`, `VirtualProtect`).
- `rabin2 -S <f>`: `UPX0/UPX1`, `.vmp0`, `.themida` sections, zero raw size with a large virtual size, a section both writable and executable.
- `capa <f>` itself reports "packed" and stops.

## Cases solved statically

| Case | Command |
|---|---|
| Unmodified UPX | `upx -d -o work/out/<name>/unpacked.exe <f>` |
| UPX with altered headers (`upx -d` refuses) | restore the `UPX!` magics and section names with a hex editor / `r2 -w`, then retry |
| PyInstaller | `pyinstxtractor-ng <f>` → `<f>_extracted/` folder with the `.pyc` files; the main script carries the exe's name |
| Installer, SFX, archive, overlay, embedded resource | binary-refinery: `emit <f> \| xtp` (patterns), `emit <f> \| carve-pe`, `emit <f> \| perc` (PE resources), `emit <f> \| xt` (archives) |
| XOR / RC4 / base64 payload in a resource | binary-refinery as a pipeline, e.g. `emit <f> \| perc RCDATA \| xor h:4b \| carve-pe \| dump out.bin` |
| .NET single-file / bundle | `ilspycmd` reads the bundle directly |

Recovered `pyc`: the lab has no universal Python decompiler (recent CPython versions are not covered by open tools). Read the bytecode: `python -m dis` with the same minor version, or `marshal` + `dis` in a script.

## Cases that require execution (confirmed-safe targets only)
Generic packer: the stub allocates, decrypts, then jumps to the original entry point (OEP).

1. x64dbg: breakpoint on `VirtualAlloc` / `VirtualProtect` / `NtProtectVirtualMemory`, spot the region that becomes executable.
2. Hardware breakpoint in execution on that region → stop at the OEP.
3. Dump the module (Scylla plugin bundled with x64dbg: Dump + IAT Autosearch + Get Imports + Fix Dump).
4. Verify the dump: `diec`, `rabin2 -i` (restored imports), then restart the triage on it.

Frida alternative: hook `VirtualProtect`, and when a region switches to `PAGE_EXECUTE*`, read it with `Memory.readByteArray` and write it to disk.

## Limits to state plainly
VMProtect, Themida, Denuvo and any code-virtualization protection: the dump gives you the non-virtualized code, but the protected functions remain VM bytecode. Devirtualizing them is a multi-day to multi-week undertaking, not a triage step. Tell the user and propose workarounds (analyze the behavior dynamically, target the unprotected functions).