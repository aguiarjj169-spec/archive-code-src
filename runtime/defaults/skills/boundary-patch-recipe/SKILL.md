---
id: boundary-patch-recipe
name: Boundary Patch Recipe (Host)
description: Ative quando achou o retorno da VM/protecao no host e precisa patchar com seguranca (x86/x64, convenções, bytes).
---

# Boundary Patch Recipe

## Receitas comuns
### x86 (cdecl/stdcall)
- retornar TRUE: `B8 01 00 00 00 C3` (mov eax,1; ret)
- retornar FALSE: `31 C0 C3` (xor eax,eax; ret)
- stdcall com N args: `C2 XX 00` (ret imm16)

### x64 (Windows)
- retornar TRUE: `B8 01 00 00 00 C3`
- retornar FALSE: `31 C0 C3`
- preservar RSP alinhado; nao destruir RBX/RBP/RDI/RSI/R12-R15.

### Branch flip
- JZ(74/0F84) <-> JNZ(75/0F85)
- JE<->JNE, JC<->JNC conforme semantica

## Checklist
- conferir bytes originais antes
- backup
- patch minimo
- testar caminho bom e ruim
