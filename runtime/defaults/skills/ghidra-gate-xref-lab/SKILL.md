---
id: ghidra-gate-xref-lab
name: Ghidra Gate Xref/Decompile Lab
description: Ative para analise estatica no Ghidra/REA: achar string, xref, decompilar, nomear funcao de gate, mapear decisao e patch point.
---

# Ghidra Gate Xref/Decompile Lab

## Fluxo
1. Importar binário; auto-analyze (default + decompiler).
2. `Search > For Strings` -> achar badboy/licença/trial.
3. Xrefs da string (`References > Show References to Address`).
4. Decompilar função chamadora.
5. Renomear: `check_license`, `is_trial_expired`, `validate_serial`, `auth_gate`.
6. Subir callers (xref da função) até o ponto de controle da UI/feature.
7. Identificar decisão: `if (!check_license()) { show_badboy(); return; }`
8. Definir patch: retorno da função, branch no caller, ou NOP da chamada.

## O que marcar
- Endereço da função (VA/RVA/offset de arquivo).
- Bytes do decisor.
- Convenção de retorno.
- Quem chama e para quê.

## Com REA
- usar `rea` para listar funções/strings/xrefs quando MCP rea disponível.
- combinar com `ghidra-rea-workbench`.

## Armadilhas
- Função inlined (sem call claro).
- Checks em múltiplos callers.
- String ofuscada/encriptada (precisa runtime).

