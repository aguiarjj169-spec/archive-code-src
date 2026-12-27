---
id: resource-nag-dialog-patcher
name: Resource / Nag / Dialog Patcher
description: Ative quando nag/limitacao esta em resources (dialog, string table, menu, bitmap, version info). Patch rapido sem tocar codigo.
---

# Resource / Nag / Dialog Patcher

## Alvos
- Dialog de "Register/Buy/Nag"
- String table ("Unregistered", "Trial remaining")
- Menu item desabilitado
- Version/company strings (cosmético)

## Fluxo
1. Abrir em Resource Hacker / risohEditor / Ghidra resources.
2. Localizar dialog/string.
3. Editar: desabilitar botão, mudar texto, remover controle.
4. Salvar/rebuild.
5. Se app valida resource: combinar com anti-tamper.

## Bom pra
- Nag visual, limite cosmético, botão "buy now".
- Não resolve gate lógico sozinho; só a UI.

