---
id: trial-time-hook-lab
name: Trial/Time Hook Lab
description: Ative quando trial/expiracao depende de tempo (GetLocalTime, GetSystemTime, GetTickCount, time, clock, QPC, FileTime). Hook ou patch para congelar/adiantar controle.
---

# Trial/Time Hook Lab

## APIs alvo (Windows)
- `GetLocalTime`, `GetSystemTime`, `GetTickCount`, `GetTickCount64`
- `QueryPerformanceCounter` (cuidado: usado pra timing/anti-debug também)
- `GetSystemTimeAsFileTime`
- `time`, `_time64`, `clock` (CRT)
- Registry/file timestamps (ver `registry-trial-cleaner`)

## Estratégia
1. **Descobrir fonte**: BP nas APIs de tempo; quem chama perto do check de trial?
2. **Escolher camadas**:
   - Resetar storage (trial-reset-lab) = simples.
   - Hook tempo (este) = quando app recalcula por relógio.
   - Patch comparação = quando já achou o gate.
3. **Hook seguro**:
   - Retornar data fixa (ex: data de instalação) OU
   - Retornar sempre "dentro do prazo".
   - Não quebrar formato da struct (SYSTEMTIME/FILETIME).

## Exemplo (conceito)
- Hook `GetLocalTime`: preencher struct com data fixa.
- Hook `GetSystemTimeAsFileTime`: escrever FILETIME constante.

## Riscos
- Congelar tempo pode quebrar licença/SSL/logica.
- QPC hook pode ferrar anti-debug/timers do app.
- Melhor congelar só no módulo/processo alvo (frida/hook local).

## Validar
- Abre após "expirar".
- Features funcionam.
- Sem loop de nag.
- Restart ok.

