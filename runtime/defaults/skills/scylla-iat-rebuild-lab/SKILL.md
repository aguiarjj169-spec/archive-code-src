---
id: scylla-iat-rebuild-lab
name: Scylla/IAT Rebuild Lab
description: Ative quando dumpado o binario mas imports/IAT estao quebrados, crashando ou faltando. Reconstruir IAT, fixar dump, OEP.
---

# Scylla/IAT Rebuild Lab

## Quando usar
- Depois de unpack/dump (Themida/VMProtect/ASProtect/custom).
- EXE abre e fecha/crasha com import inválido.
- IAT aponta pra endereços errados/VM.

## Fluxo (Scylla / x64dbg)
1. **Dump correto**: pegar no OEP ou após unpack real (não cedo demais).
2. **IAT Autosearch**: Scylla -> IAT Autosearch -> Get Imports.
3. **Validar**: cortar inválidos (show invalid). Se muitos inválidos, OEP/IAT range errado.
4. **Fix Dump**: gerar `dump_SCY.exe`.
5. **Testar**: abrir dump fixado.
6. **Se falhar**:
   - OEP errado -> achar de novo (stack trace, break on access à seção .text).
   - IAT start/size errados -> ajustar manual.
   - Thunks redirecionados -> reconstruir manual/ImpREC style.

## Dicas
- Pegar OEP: BP em `VirtualProtect`/`VirtualAlloc`/`CreateProcessInternalW`/`jmp eax`/trace.
- Se packer roubou bytes do OEP, restaurar stolen bytes.
- Guardar OEP RVA e IAT VA/size no case.

