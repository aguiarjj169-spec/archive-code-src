---
id: nanomite-bridge-trace
name: Nanomite/Bridge Trace
description: Ative quando fluxo usa nanomites/branches indiretas (Themida). Trace e mapeie destino real sem desmontar tudo.
---

# Nanomite / Bridge Trace

## Quando
- Breakpoint nunca bate / fluxo some / JMPs viram INT3.
- Themida com nanomites habilitados.

## Estrategia
1. Rodar com plugin que trata nanomites (ScyllaHide/TitanHide options conforme build) ou deixar debugger tratar INT3.
2. Trace curto (run trace/trace over) do ponto conhecido ate o gate; logar enderecos.
3. Mapear "bridge": de onde sai, pra onde vai, condicao.
4. Depois do mapa, patchar no dump limpo (pos-unpack) ou no ponto estável.

## Regra
Trace curto por janela. Nao tentar mapear o binario inteiro.
