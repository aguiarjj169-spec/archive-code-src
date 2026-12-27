---
id: hwid-spoof-hook-lab
name: HWID Spoof/Hook Lab
description: Ative quando bloqueio for por HWID/machine id/fingerprint. Hookar APIs de hardware (disk, MAC, SMBIOS, username, machine GUID) para retornar ID controlado.
---

# HWID Spoof/Hook Lab

## Fontes comuns de HWID
- `GetVolumeInformationA/W` (serial do volume)
- `GetAdaptersInfo` / `GetAdaptersAddresses` (MAC)
- `RegQueryValueEx` em `MachineGuid` / `ProductId` / `DigitalProductId`
- `GetComputerNameA/W`, `GetUserNameA/W`
- WMI/SMBIOS (via COM/registry)
- `DeviceIoControl` (disk serial)
- CPUID (raro em apps comuns)

## Fluxo
1. **Trace origem**: BP nessas APIs; filtrar pelo módulo do alvo.
2. **Mapear formato**: HWID é hash? hex? base64? concatenação?
3. **Escolher spoof**:
   - Hook retorno para valor fixo (consistente).
   - Patch comparação no gate.
   - Alterar storage onde HWID aceito fica salvo.
4. **Consistência**: mesma API deve retornar mesmo valor durante sessão.

## Implementação
- Frida: `Interceptor.attach` em GetVolumeInformation/RegQueryValueEx.
- Native hook: IAT/EAT/inline.
- Proxy DLL: se API vem de DLL proxyável.

## Riscos
- HWID usado também pra telemetria/anti-pirataria server-side.
- Múltiplas fontes (spoofar uma não basta).
- Hash inclui campos que você não spoofou.

## Validar
- App aceita licença ligada ao HWID spoofado.
- Reinício mantém.
- Sem side effects em outras apps (hook só no alvo).

