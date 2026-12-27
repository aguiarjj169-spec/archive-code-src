---
id: winsock-license-blocker
name: Winsock/WinHTTP License Blocker
description: Ative para bloquear checagem de licenca por rede via patch/hook (sem derrubar app).
---

# Winsock/WinHTTP License Blocker

## Alvo
`WinHttpSendRequest`, `WinHttpReceiveResponse`, `HttpSendRequestW`, `InternetReadFile`, `connect`, `send`, `recv`.

## Estrategia
- Nao so bloquear: retornar resposta "ok" local se o app parsear.
- Ou patchar o branch que trata erro/revogacao.
- Identificar se falha de rede cai em "trial" ou "bloqueado".

Usar Frida para mock de resposta primeiro; depois patch definitivo.
