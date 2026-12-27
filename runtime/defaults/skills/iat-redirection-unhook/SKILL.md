---
id: iat-redirection-unhook
name: IAT Redirection Unhook
description: Ative quando protector redireciona IAT para stubs/VM. Restaurar ponteiros reais ou reconstruir IAT.
---

# IAT Redirection Unhook

## Sinais
- Imports apontam pra secao do protector/VM.
- Scylla mostra imports invalidos/vermelhos.

## Passo a passo
1. Dump no OEP.
2. Scylla: IAT Autosearch -> Get Imports.
3. Se redirecionado: usar "Trace" ou resolver manualmente para APIs reais.
4. Fix Dump e validar.
5. Se persistir: reconstruir IAT manual por imports usados no codigo.
