---
id: patch-diff-applier
name: Patch/Diff Applier
description: Ative para aplicar patch manual por diff (offset+bytes) ou arquivo .1337/.xdelta de forma segura.
---

# Patch/Diff Applier

## Formato manual
```
offset: 0x1A3F
orig: 74 05
patch: EB 05
```

## Checklist
1. Backup.
2. Confirmar hash/versao do alvo.
3. Conferir bytes originais antes de escrever.
4. Aplicar.
5. Verificar bytes apos escrever.

Use `aplicar_patch` + `verificar_patch` do MCP.
