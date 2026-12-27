---
id: service-license-stop-patch
name: Service License Stop Patch
description: Ative quando licenca roda como servico Windows. Patchar binario do servico/start/condicao.
---

# Service License Stop Patch

## Passo
1. `sc qc <service>` / `Get-CimInstance Win32_Service` -> achar binpath.
2. Parar servico (admin): `sc stop <service>`.
3. Backup + patch no binario do servico.
4. `sc start <service>` / reboot.

## Cuidado
Servicos protegidos/PPL nao patchar no disco em runtime. Mexer offline.
