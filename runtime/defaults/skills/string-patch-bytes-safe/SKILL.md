---
id: string-patch-bytes-safe
name: Safe String/Bytes Patch
description: Ative para patchar string/bytes em EXE sem quebrar tamanho/refs (ASCII/UTF-16, mesmo tamanho, padding).
---

# Safe String/Bytes Patch

## Regras
- **Mesmo tamanho** sempre que possivel. Se menor, pad com `00` (C string) ou espaços.
- ASCII vs UTF-16LE: "Trial" em UTF-16 = `54 00 72 00 69 00 61 00 6C 00`.
- Nao mover offsets de outras strings; patch in-place.
- Se string usada em tamanho hardcoded, ajustar tamanho tambem.

## Fluxo
1. Achar bytes exatos (hex) no arquivo.
2. Confirmar contexto (xrefs).
3. Patch in-place.
4. Verificar: `verificar_patch` (offset+bytes) e abrir app.

## Exemplo
"UNREGISTERED" (12) -> "REGISTERED  " (12) ou manter mesmo comprimento.
