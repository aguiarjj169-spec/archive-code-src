---
name: radare2-cli
description: radare2 non-interactive command-line cheat sheet (r2 -q -c) — binary info, functions, xrefs, disassembly, r2ghidra decompilation, byte search, patching, diffing. Load for any quick or scripted analysis of a native binary without opening Ghidra.
---
# radare2 in batch mode

Always non-interactive: `r2 -q -e scr.color=0 -c '<commands separated by ;>' <file>`. Add `2>/dev/null` to cut the INFO lines. The `j` suffix = JSON output (`aflj`, `iij`, `izj`), preferred for parsing.

## Without analysis (instant)
| Goal | Command |
|---|---|
| Summary (arch, bits, canary, nx, pic) | `rabin2 -I f` |
| Imports / exports | `rabin2 -i f` / `rabin2 -E f` |
| Sections + entropy | `rabin2 -S f` ; `r2 -q -c 'iS entropy' f` |
| Strings (data sections / whole file) | `rabin2 -z f` / `rabin2 -zz f` |
| Entry point, linked libs | `rabin2 -e f` ; `rabin2 -l f` |
| Bytes → address | `rafind2 -x 4883ec28 f` ; string: `rafind2 -s text f` |

## With analysis
`aa` is enough for one targeted function; `aaa` for the whole binary (slow beyond ~20 MB: prefer `ghidra-export`).

| Goal | Command |
|---|---|
| List functions | `aaa; aflj` |
| Disassemble a function | `aa; pdf @ 0x140001000` |
| Decompile (Ghidra engine) | `aa; pdg @ 0x140001000` |
| Who references this address / string | `aaa; axt @ 0x14000d894` |
| What this function references | `aaa; axf @@ fcn.140001000` |
| Referenced strings + user | `aaa; iz~keyword` then `axt @ <vaddr>` |
| Call graph of a function | `aaa; agc @ <addr>` |
| N instructions from an address | `pd 30 @ <addr>` |
| Hexdump | `px 64 @ <addr>` |

`~word` filters the output (internal grep), `@@ pattern` iterates over flags.

## Patching (on a COPY)
```sh
cp work/samples/a.exe work/out/a/a.patched.exe
r2 -q -w -c 's 0x140001234; wa nop; wa jmp 0x140001250 @ 0x140001240' work/out/a/a.patched.exe
```
`wa` assembles, `wx 9090` writes bytes. Then verify with `pd 5 @ <addr>`.

## Diffing two versions
`radiff2 -A -C old.exe new.exe` (matched functions and similarity); `radiff2 -g <fcn> old new` for the graph of one function.

## Pitfalls
- Under bash, the command is `r2` (the lab wrapper) or `radare2`; `r2.bat` does not resolve.
- Virtual addresses by default. File offset ↔ vaddr: `r2 -q -c '?p 0x140001000' f` (to offset) and `?P`.
- PE with relocations: add `-e bin.relocs.apply=true` if references do not resolve.
- `pdg` fails or produces noise on obfuscated / badly delimited code: re-read `pdf`, redefine the function (`af-`, `af @ addr`).