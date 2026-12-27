---
id: seh-veh-guard-lab
name: SEH/VEH Guard Lab
description: Ative quando protector usa excecoes (SEH/VEH) para controle de fluxo/anti-debug. Mapear handler e fluxo real.
---

# SEH/VEH Guard Lab

## Sinais
- Muitas excecoes intencionais (INT3, single step, access violation).
- Fluxo muda apos exception handler.

## Passo a passo
1. Logar excecoes (x64dbg: passar primeiras excecoes pro debuggee conforme caso).
2. Achar handler (SEH chain / VEH via RtlAddVectoredExceptionHandler).
3. Entender decisao do handler (muda EIP/RIP? seta flag?).
4. Neutralizar so o check anti-debug, preservando fluxo legitimo.
5. Confirmar que gate ainda executa.
