---
id: tls-callback-bypass
name: TLS Callback Bypass
description: Ative quando TLS callback executa anti-debug/auto-close antes do entry. Neutralizar callback ou patchar check.
---

# TLS Callback Bypass

## Sinais
- Processo morre antes de chegar no EntryPoint.
- x64dbg para em System breakpoint mas app fecha ao continuar.

## Passo a passo
1. No PE: ler directory TLS (`IMAGE_TLS_DIRECTORY`) -> `AddressOfCallBacks`.
2. Em x64dbg: `Options -> Preferences -> Events -> TLS Callbacks` (break on TLS).
3. Identificar callback que chama anti-debug/ExitProcess.
4. Patch: NOP/ret na callback ou zerar callback na tabela (em copia).
5. Continuar ate OEP/entry real.

## Validar
- Chega no EntryPoint sem fechar. Hash/backup do arquivo antes.
