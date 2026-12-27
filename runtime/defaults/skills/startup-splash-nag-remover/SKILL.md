---
id: startup-splash-nag-remover
name: Startup Splash/Nag Remover
description: Ative para remover splash/nag no startup (timer, ShowWindow, ShellExecute, dialog).
---

# Startup Splash/Nag Remover

## Pontos comuns
- `ShowWindow`/`CreateWindow*` do splash -> pular
- `Sleep` longo no startup -> NOP
- `ShellExecute` abre URL de compra -> NOP call
- timer `SetTimer` -> desativar

## Metodo
BP no API, achar caller, patch call/jcc. Validar que app principal abre normal.
