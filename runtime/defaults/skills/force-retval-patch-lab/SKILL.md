---
id: force-retval-patch-lab
name: Force Return Value Patch Lab
description: Ative quando a funcao de validacao deve retornar true/false/0/1 e o patch mais seguro e forcar retorno. Inclui padroes x86/x64/ARM basics e convenções.
---

# Force Return Value Patch Lab

## Quando usar
- Função de validação retorna bool/int (license ok, trial ok, auth ok).
- Caller faz `test eax,eax` / `cmp al,1` / `jne bad`.
- Quer patch cirúrgico sem reescrever lógica interna.

## Padrões (x86/x64)
- `B0 01 C3`          = mov al,1; ret  (bool true)
- `31 C0 C3`          = xor eax,eax; ret (false/0)  (use quando "0 = ok")
- `B8 01 00 00 00 C3` = mov eax,1; ret
- `B8 00 00 00 00 C3` = mov eax,0; ret
- x64 igual para AL/EAX (ret limpa igual); cuidado com RAX em convenções específicas.

## Procedimento
1. Confirmar convenção: o caller espera 0 ou 1 para "ok"?
2. Achar prólogo/entry da função (ou point logo após checks).
3. Patchar no entry (mais estável) ou no epílogo (mais cirúrgico).
4. Se sobrar bytes, preencher com `90` (NOP) ou manter alinhamento.
5. Registrar original bytes.

## Quando NÃO usar
- Função retorna struct/objeto/handle.
- Função tem side-effects necessários (init, carregar licença, setar estado). Nesse caso hook pós-check ou patch branch.

## Checklist
- [ ] convenção confirmada
- [ ] bytes originais salvos
- [ ] patch não quebra stack/prologue/epilogue
- [ ] testado bom/ruim/restart

