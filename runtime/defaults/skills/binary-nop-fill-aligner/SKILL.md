---
id: binary-nop-fill-aligner
name: Binary NOP Fill/Aligner
description: Ative quando patch parcial deixa bytes lixo e causa crash. Preencher com NOPs/alinhamento seguro.
---

# Binary NOP Fill / Aligner

## Regras
- x86/x64 NOP = `0x90`.
- Nao NOPar no meio de instrucao; NOPar instrucoes inteiras.
- Ao substituir por instrucao menor: preencher resto com NOP.
- Manter alinhamento de jump targets (ver xrefs).

## Exemplo
original: `E8 12 34 56 78` (call 5 bytes)
patch:    `B8 01 00 00 00` (mov eax,1 5 bytes) OK
ou:       `31 C0 90 90 90` (xor eax,eax + NOPs) OK
