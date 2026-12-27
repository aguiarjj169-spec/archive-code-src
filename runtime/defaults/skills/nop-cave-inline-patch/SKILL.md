---
id: nop-cave-inline-patch
name: NOP / Code Cave / Inline Patch Lab
description: Ative quando precisar NOPar instrucoes, criar code cave, inline patch, ou desviar para area livre. Cobre limites de espaco e salto curto/longo.
---

# NOP / Code Cave / Inline Patch Lab

## Quando usar
- Espaço curto: NOP 2-10 bytes.
- Espaço médio: JMP curto para cave.
- Espaço grande: JMP near/abs para cave com lógica.

## Técnicas
### NOP simples
- Substituir instrução indesejada por `90` (manter tamanho exato).
- Nunca NOPar parcialmente sem ajustar instrução seguinte.

### Code cave (mesmo segmento)
1. Achar bytes livres (00 padding, área alinhamento, seção slack).
2. Salvar instruções originais sobrescritas pelo JMP.
3. Escrever JMP para cave.
4. Na cave: executar instruções salvas + lógica nova + JMP de volta.

### Inline hook-style patch
- `E9 xx xx xx xx` = jmp rel32 (5 bytes)
- `EB xx` = jmp rel8 (2 bytes)
- x64 far jump: `FF 25 00 00 00 00 <8-byte addr>` (14 bytes) quando necessário.

## Regras
- Preservar registradores/flags se o fluxo original dependia.
- Não quebrar alinhamento de instruções.
- Em x64, checar RIP-relative (`48 8B 05 xx xx xx xx` etc) ao mover código.
- Marcar cave como executável se precisar (VirtualProtect em runtime patch).

## Validação
- Disasm antes/depois.
- Caminho original ainda funciona quando deve.
- Sem crash por instrução cortada.

