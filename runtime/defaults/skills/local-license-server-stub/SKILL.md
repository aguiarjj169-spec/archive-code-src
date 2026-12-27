---
id: local-license-server-stub
name: Local License Server Stub
description: Ative quando ativacao/login/licenca chama servidor. Subir stub local, mockar resposta e redirecionar cliente (hosts/proxy/hook) com evidencia.
---

# Local License Server Stub

## Quando usar
- App faz request HTTP/HTTPS para ativar/validar.
- Sem internet = bloqueia, mas resposta parece simples.
- Quer emular servidor local.

## Fluxo
1. Capturar endpoint/host/path/request/response (Fiddler/mitmproxy/Wireshark/Frida hooks).
2. Identificar campos mínimos (status, token, license, expiry, signature).
3. Criar stub local (HTTP JSON) que responde "ok/licensed".
4. Redirecionar:
   - hosts file (se hostname)
   - proxy/local redirect
   - hook `WinHttpConnect`/`getaddrinfo`/`connect` no cliente
5. Testar.

## Stub mínimo (conceito)
- Responder 200 + JSON com campos que o cliente espera.
- Logar requests para ajustar payload.

## Limites (honestos)
- Se servidor manda payload/assinatura criptográfica validada forte, stub simples não basta.
- Se cliente verifica TLS pinning, combinar com `ssl-pinning-bypass-lab`.
- Se precisa conta real, ver `loader-server-payload-crack`.

