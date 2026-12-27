---
id: self-heal-redundancy-killer
name: Self-Heal / Redundancy Check Killer
description: Ative quando o app tem multiplos checks, revalida, recria nag, ou repara patch. Mapear todos os gates redundantes e neutralizar cobertura.
---

# Self-Heal / Redundancy Check Killer

## Sintomas
- Patch funciona 1 vez, depois volta.
- Fecha sozinho após alguns minutos.
- Nag reaparece.
- Feature bloqueia de novo no restart/save/export.

## O que mapear
- Todos os callers da função de licença.
- Timers/threads que rechecagem.
- Checks no startup, no clique, no save, no export, no timer.
- Self-check de integridade (CRC/hash de código).

## Estratégia
1. Patchar função central (melhor) em vez de 10 callers.
2. Se função tem side effects, hookar retorno.
3. Para self-heal: achar rotina de CRC/reparo e neutralizar.
4. Para threads: identificar worker e patchar entrada.
5. Documentar todos os pontos (F001..N).

## Validação
- abrir/usar/esperar 5 min/reiniciar/usar feature crítica.
- nenhum nag.
- sem crash atrasado.

