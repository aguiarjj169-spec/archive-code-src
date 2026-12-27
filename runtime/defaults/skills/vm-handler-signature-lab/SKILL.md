---
id: vm-handler-signature-lab
name: VM Handler Signature Lab
description: Ative para reconhecer handlers comuns de VM de protector sem devirtualizar tudo. Ajuda a orientar boundary/trace.
---

# VM Handler Signature Lab

## Objetivo
Identificar padroes de dispatcher/handler (VMProtect-like) para saber onde a VM entra/sai, nao para reescrever a VM.

## Uso pratico
- Achar dispatcher loop (fetch opcode -> jump table -> handler).
- Achar exits (ret pra host / call API / jmp host).
- Marcar enderecos de saida como boundary candidatos.
- Preferir log de entradas/saidas sobre lifting completo.
