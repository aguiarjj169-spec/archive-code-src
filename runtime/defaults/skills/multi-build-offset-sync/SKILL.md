---
id: multi-build-offset-sync
name: Multi-Build Offset / Signature Sync
description: Ative quando crack quebrou por update. Portar offsets usando AOB, xrefs, strings e diff entre versoes.
---

# Multi-Build Offset / Signature Sync

## Objetivo
Manter crack vivo entre builds.

## Método
1. Guardar do build antigo: offset, bytes, função, AOB, string/xref usada.
2. No build novo: buscar AOB primeiro.
3. Se AOB falhar: buscar string/xref e chegar na mesma função.
4. Se função mudou: diff estrutural (decompile dos dois).
5. Atualizar: novo offset + nova AOB + notas.

## Artefatos
- `signatures.json`: nome, pattern, mask, RVA esperado.
- `offsets.json`: por versão/build/hash.

## Regra
- Nunca hardcodar offset sem AOB de fallback.
- Preferir ancorar em prologo/strings estáveis.

