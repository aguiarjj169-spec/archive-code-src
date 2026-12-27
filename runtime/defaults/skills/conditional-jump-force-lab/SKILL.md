---
id: conditional-jump-force-lab
name: Conditional Jump Force Lab
description: Ative quando gate depende de JZ/JNZ/JBE/JLE. Force jump/NOP para cair no caminho "bom".
---

# Conditional Jump Force Lab

## Patches comuns
- `74 xx` (JZ short) -> `EB xx` (JMP short) ou `75 xx` (JNZ) ou `90 90` (NOP)
- `0F 84 xx xx xx xx` (JZ near) -> `0F 85 ...` (JNZ) ou `90 E9 ...` (NOP+JMP) conforme tamanho
- `75 xx` (JNZ) -> `EB xx`

## Regra
- Ver semantica: qual lado e "licensed"? 
- Nao inverter cego; confirmar com 1 run (bom/ruim) ou pela string/logica.
- Manter tamanho da instrucao.
