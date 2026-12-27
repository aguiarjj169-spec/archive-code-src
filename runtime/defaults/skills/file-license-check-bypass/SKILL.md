---
id: file-license-check-bypass
name: File License Check Bypass
description: Ative quando app le arquivo de licenca/keyfile. Rastrear CreateFile/ReadFile e bypassar validacao.
---

# File License Check Bypass

## Passo
1. Procmon: CreateFile/ReadFile no `*.lic, *.key, *.dat, license*`.
2. x64dbg BP: `CreateFileW`/`ReadFile`/`GetFileAttributesW`.
3. Achar funcao que parseia+valida conteudo.
4. Patch: forcar caminho "valido" (jcc/ret). Ou criar keyfile com formato esperado.

## Nota
Se hash/assinatura do arquivo for validada, patchar o validador, nao o arquivo.
