---
id: dialog-resource-nuker
name: Dialog/Resource Nuker
description: Ative para remover nag dialog por resource (DialogBoxParam/MessageBox flow) sem caçar bytes de código.
---

# Dialog / Resource Nuker

## Taticas
1. Resource Hacker / risoh: editar dialog (tornar invisivel/offscreen, desabilitar botão, mudar texto).
2. Patch chamada:
   - `DialogBoxParamW` -> NOP + `mov eax,1; ret` no call site
   - `MessageBoxW` -> pular call
3. Forcar comando "Continue/OK": achar ID do botão e patchar jump para caminho registrado.

## Seguro
- Nao apagar recursos usados por outras telas sem conferir.
- Testar fluxo completo (abrir/salvar/fechar).
