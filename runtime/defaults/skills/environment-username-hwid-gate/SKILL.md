---
id: environment-username-hwid-gate
name: Environment/Username HWID Gate
description: Ative quando gate usa username/computername/volume serial/env vars como "licenca".
---

# Environment/Username Gate

## APIs
`GetUserNameA/W`, `GetComputerNameA/W`, `GetVolumeInformationW`, `GetEnvironmentVariableW`.

## Passo
BP -> ver comparacao -> patch branch ou hook retorno para valor esperado.
Tambem procurar string do nome esperado no binario.
