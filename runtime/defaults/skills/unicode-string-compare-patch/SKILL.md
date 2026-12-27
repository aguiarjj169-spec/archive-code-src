---
id: unicode-string-compare-patch
name: Unicode String Compare Patch
description: Ative quando compare usa strings wide (UTF-16) e patch ASCII falha. Tratar wide strings/APIs W.
---

# Unicode String Compare Patch

## Sinais
- APIs `*W` (lstrcmpW, wcscmp, MessageBoxW).
- Bytes no hex com `00` entre chars: `4C 00 49 00 43 00` = "LIC".

## Patch
- Manter UTF-16LE ao editar string.
- Achar comparacao wide (`wcscmp`, `lstrcmpiW`).
- Pattern/AOB deve incluir `00` bytes.
