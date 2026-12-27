---
id: ret-value-stdcall-cdecl-fixer
name: Return/Calling Convention Fixer
description: Ative quando patch de retorno crasha por calling convention (stdcall ret imm16, stack balance).
---

# Return / Calling Convention Fixer

## Sintomas
- Crash apos patch de `ret` (ESP/RSP desbalanceado).
- Funciona 1x e depois corrompe stack.

## Regras
- cdecl (caller cleans): `ret`
- stdcall (callee cleans, x86): `ret 0xNN` onde NN = bytes dos args
- x64 Windows: caller cleans, `ret` (mas shadow space/alignment importa se hookar meio)

## Como achar NN
- Ver `retn XX` original ou calcular `4 * num_args` (x86 stdcall).
- Manter `ret XX` quando substituir corpo da funcao.
