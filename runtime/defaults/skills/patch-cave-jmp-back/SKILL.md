---
id: patch-cave-jmp-back
name: Code Cave JMP Out/Back
description: Ative quando nao cabe patch no local. Saltar para cave, executar logica, saltar de volta.
---

# Code Cave JMP Out/Back

## Padrao
```
original_site:
  jmp cave        ; 5 bytes
  nop ...         ; padding se sobrou
back:

cave:
  <instrucao original roubada>
  <logica do patch>
  jmp back
```

## Regras
- Preservar flags/regs (pushfd/pushad ou salvar o que usar).
- Calcular rel32 correto: `target - (src + 5)`.
- x64: RIP-relative; se cave longe, usar `mov rax,addr; jmp rax`.
