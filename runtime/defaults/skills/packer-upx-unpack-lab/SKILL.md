---
id: packer-upx-unpack-lab
name: Packer/UPX Quick Unpack Lab
description: Ative quando binario esta packed (UPX/MPRESS/ASPack simples) e precisa desempacotar antes do crack.
---

# Packer/UPX Quick Unpack Lab

## Sinais
- Entropy alta, poucas imports, seções UPX/ASPack/MPRESS.
- Strings do app não aparecem.

## UPX
- `upx -d file.exe` (se não modificado)
- Se modificado: dump manual no OEP + rebuild IAT.

## Genérico
1. BP em VirtualProtect/VirtualAlloc.
2. Trace até salto para OEP (tail jump).
3. Dump (Scylla/x64dbg).
4. Rebuild IAT.
5. Fix PE.

## Depois
- Reanalisar binário real (strings/xrefs/imports vão aparecer).

