---
id: file-registry-api-hook-lab
name: File/Registry/Network API Hook Lab
description: Ative para hookar APIs de arquivo/registro/rede que carregam ou validam licenca. Otimo pra achar gate sem perder tempo em static puro.
---

# File/Registry/Network API Hook Lab

## Alvos por categoria
### Registry
RegOpenKeyEx, RegQueryValueEx, RegSetValueEx, RegCreateKeyEx, RegDeleteValue
-> licenÃ§a/trial em chave.

### File
CreateFile, ReadFile, WriteFile, GetPrivateProfileString/Int
-> license.dat/config.ini/blob.

### Network
WinHttp*, Internet*, send/recv, connect
-> ativaÃ§Ã£o online.

### Crypto
CryptImportKey, CryptVerifySignature, BCryptVerifySignature
-> validaÃ§Ã£o de assinatura.

## Como usar
1. Hookar funÃ§Ã£o e logar args (path, key, URL, buffer).
2. Filtrar sÃ³ strings relacionadas (license, trial, key, auth).
3. No hit: ver stack trace/caller.
4. Patchar caller ou retornar dado forjado.

## Ferramentas
- Frida (rÃ¡pido), x64dbg breakpoints, API Monitor, ProcMon (triagem).


