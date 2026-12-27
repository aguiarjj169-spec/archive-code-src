---
id: patch-validation-checklist
name: Patch Validation Checklist
description: Ative apos qualquer patch em .exe. Valida que o binario abre, feature funciona, e nao quebrou nada.
---

# Patch Validation Checklist

## Checklist
- [ ] Backup existe (original intacto)
- [ ] Bytes conferidos no offset (antes/depois)
- [ ] Hash do arquivo patchado registrado
- [ ] Abre sem crash
- [ ] Tela/gate alvo mudou (nag sumiu/licenca ok)
- [ ] Feature principal funciona (nao so tela)
- [ ] Fecha e reabre (persistencia)
- [ ] Sem erro novo em log/console
- [ ] Testado em copia limpa (nao na mesma pasta suja)

## Se falhar
Reverter backup, voltar pro gate, patch menor.
