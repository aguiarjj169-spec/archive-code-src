---
id: hardcoded-serial-compare-patch
name: Hardcoded Serial Compare Patch
description: Ative quando serial e comparado com strcmp/memcmp/lstrcmp. Trace args e patch compare/branch.
---

# Hardcoded Serial Compare Patch

## APIs
`strcmp`, `strncmp`, `memcmp`, `lstrcmpA/W`, `lstrcmpiA/W`, `_mbscmp`, `wcscmp`.

## Passo
1. BP na API de compare.
2. Logar args (seu input vs esperado). Se esperado aparece -> serial hardcoded.
3. Se nao: patch branch apos retorno (`test eax,eax` / `jne`).
4. Preferir patch no branch do app (mais estavel que hook global).

## x64dbg
BP + condicao: log `{s:arg1}` / `{s:arg2}` (ajustar por calling conv).
