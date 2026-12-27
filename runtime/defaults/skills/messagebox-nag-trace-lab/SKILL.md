---
id: messagebox-nag-trace-lab
name: MessageBox/Nag Trace Lab
description: Ative quando o bloqueio aparece como popup/nag/dialog. Trace do MessageBox/Dialog ate o gate e remova o nag sem quebrar o app.
---

# MessageBox/Nag Trace Lab

## Quando usar
- Popup "expired/buy now/unlicensed/invalid".
- Nag screen no startup.
- Dialog bloqueando uso.

## Fluxo
1. BP em `MessageBoxA/W`, `MessageBoxEx`, `TaskDialog*`, `DialogBoxParam*`, `CreateWindowEx*` (se custom).
2. Disparar o nag.
3. Quando parar: stack trace -> voltar pro caller do app.
4. Mapear: chamada do nag vem depois de qual `cmp/test/jcc`?
5. Neutralizar:
   - patchar branch que leva ao nag
   - NOP a chamada do nag (se não for retorno crítico)
   - forçar retorno "licensed"

## Validar
- Nag some.
- App continua funcional (não só "sem popup").
- Sem crash por pular init necessário.

