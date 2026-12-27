---
id: config-blob-license-patcher
name: Config/Blob License Patcher
description: Ative quando licenca fica em arquivo/config/blob (JSON/XML/INI/base64/binary). Identificar formato, campo gate e patchar com backup.
---

# Config/Blob License Patcher

## Alvos
- `license.dat`, `config.ini`, `settings.json`, `*.xml`, `*.db/sqlite`, registry exports.
- Campos: `trial`, `expired`, `days_left`, `activated`, `plan`, `expiry`, `signature`.

## Fluxo
1. Localizar arquivo (ProcMon, strings, CreateFile BP).
2. Backup do original.
3. Identificar formato/codificação (plain, base64, hex, xor, AES, zlib).
4. Encontrar campo gate.
5. Patchar valor (activated=true, expiry=2099, days_left=9999) OU remover flag.
6. Se houver assinatura/checksum do blob: recalcular ou bypassar verificador.

## Cuidado
- Alguns blobs têm HMAC/assinatura; mudar campo quebra. Aí tem que patchar verificador também.
- Salvar diff antes/depois.
- Testar restart (app pode reescrever).

## Ferramentas
- hex editor, python, CyberChef-like manual, ProcMon, x64dbg BP em ReadFile.

