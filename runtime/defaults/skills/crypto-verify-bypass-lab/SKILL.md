---
id: crypto-verify-bypass-lab
name: Crypto Verify / Signature Bypass Lab
description: Ative quando licenca e validada por assinatura/crypto (RSA/ECDSA/HMAC/CryptVerifySignature/BCryptVerifySignature). Bypasse o verificador, nao a matematica.
---

# Crypto Verify / Signature Bypass Lab

## Quando usar
- `CryptVerifySignature`, `BCryptVerifySignature`, `WinVerifyTrust`, `CryptHashData`+compare.
- OpenSSL/mbedTLS/BoringSSL verify no binário.
- Licença assinada (keygen puro inviável).

## Estratégia (prática)
1. Achar chamada do verify (imports/xrefs).
2. Confirmar o que "sucesso" significa (ret 1/0/STATUS_SUCCESS).
3. Patch:
   - forçar retorno sucesso na verify, ou
   - patchar branch após verify.
4. Se verify é inline/custom: achar compare final do hash/mac e inverter.

## Windows APIs
- `CryptVerifySignatureA/W` -> TRUE = ok
- `BCryptVerifySignature` -> 0 (STATUS_SUCCESS) = ok

## Risco
- Assinatura pode proteger update/config também; patch amplo quebra outras coisas.
- Melhor patchar o call-site específico da licença.

