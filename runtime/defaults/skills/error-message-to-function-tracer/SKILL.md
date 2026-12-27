---
id: error-message-to-function-tracer
name: Error Message to Function Tracer
description: Ative para rastrear qualquer erro/alerta ate a funcao que decide (MessageBox -> caller -> gate).
---

# Error Message to Function Tracer

## Passo
1. BP `MessageBoxW`/`MessageBoxA`.
2. Quando disparar: ver stack (x64dbg: Call Stack).
3. Subir pro caller do app (nao user32).
4. Achar condicao que levou ao erro (jcc/test/cmp acima).
5. Mapear caminho bom.

## Se nao usa MessageBox
BP em `CreateWindowExW`, `DialogBoxParamW`, `SetWindowTextW`, ou string ref direta.
