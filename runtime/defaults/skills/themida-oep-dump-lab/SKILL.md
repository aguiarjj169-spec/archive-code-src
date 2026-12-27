---
id: themida-oep-dump-lab
name: Themida OEP Dump Lab
description: Ative para Themida/WinLicense: achar OEP/pos-unpack, dump no ponto certo, rebuild IAT, e patchar no binario limpo.
---

# Themida OEP / Dump Lab

## Objetivo
Chegar no codigo real, dumpar limpo, reconstruir IAT, e so entao patchar gate.

## Playbook
1. **Fingerprint**: secao `.themida/.winlice`, imports poucos (LoadLibrary/GetProcAddress/VirtualProtect), strings oreans.
2. **Anti-debug seletivo** (nao ligar tudo):
   - ScyllaHide: PEB BeingDebugged, HeapFlags, NtGlobalFlag, Timing, NtQueryInformationProcess (basico). Testar incremental.
3. **Achar OEP/pos-unpack**
   - BP em `VirtualProtect` / `NtProtectVirtualMemory` / `VirtualAlloc` / `ResumeThread`.
   - Quando memoria virar RX/RWX e saltar pra `.text` (secao original) -> candidato a OEP.
   - Alternativa: hardware BP on execute na primeira pagina do `.text`.
4. **Dump**
   - Scylla: Dump (no OEP). Testar 2-3 pontos (cedo = cripto quebrada, tarde = estado perdido).
   - Marcar OEP (RVA).
5. **Rebuild IAT**
   - Scylla: IAT Autosearch -> Get Imports -> mostrar invalidos -> Fix Dump.
   - Se muitos invalidos: mudar OEP/dump point.
6. **Validar dump**
   - Abrir no Ghidra/IDA/strings; checar imports criticos; rodar (pode precisar fix de section perms).
7. **Patch no limpo**
   - Achar gate por strings/xref/API. Patch minimo. Cobrir checks redundantes.

## Armadilhas
- Themida pode roubar bytes (stolen code) perto do OEP: recuperar antes de dump final.
- Nanomites/VM podem quebrar trace; preferir dump + patch estatico no limpo.
