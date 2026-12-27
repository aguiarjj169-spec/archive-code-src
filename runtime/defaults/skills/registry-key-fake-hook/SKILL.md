---
id: registry-key-fake-hook
name: Registry License Fake Hook
description: Ative quando licenca vem do Registry. Hook RegQueryValueEx/RegOpenKeyEx ou patch leitura para retornar valor aceito.
---

# Registry License Fake Hook

## Mapa
- BPs: `RegOpenKeyExA/W`, `RegQueryValueExA/W`, `RegGetValueW`.
- Procmon: filtrar processo -> `RegQueryValue` -> achar chave/valor.

## Patch rapido
- Achar string da chave/valor no binario -> xref -> funcao de leitura -> forcar retorno "sucesso" + buffer esperado.

## Frida
Hook `RegQueryValueExW`: quando `lpValueName` for o alvo, escrever bytes da licenca e retornar `0` (ERROR_SUCCESS).
