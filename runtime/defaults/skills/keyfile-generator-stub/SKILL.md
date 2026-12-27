---
id: keyfile-generator-stub
name: Keyfile Generator Stub
description: Ative quando licenca e por arquivo/keyfile e voce mapeou o formato/check. Gera keyfile valido.
---

# Keyfile Generator Stub

## Passo
1. Capturar keyfile valido (se existir) ou mapear parser.
2. Identificar campos: magic, nome, HWID, data, serial, checksum/assinatura.
3. Se checksum simples: reimplementar.
4. Se assinatura RSA/ECDSA: nao forjar; patchar verificador.

## Entrega
Script Python que gera `license.key` com campos e checksum corretos.
