---
name: closer-astravante
description: Camada de regras da Astravante Digital sobre as 11 skills Closer (prospector, researcher, follow-up, pipeline, proposal-writer, contract-writer, win-back, sales-coach, scheduler, record-keeper, forecaster). Use SEMPRE antes de qualquer uma delas, em prospecção, qualificação, abordagem, follow-up, negociação, proposta, recuperação ou fechamento de clientes.
---

# Closer × Astravante — regras obrigatórias

## Fonte da verdade
- CRM oficial = planilha Google (aba Leads) + `dados/clientes.csv`. Consultar só em leitura; checar duplicatas e histórico ANTES de qualquer lead novo.
- `closer/pipeline.json` é rascunho de trabalho. Nunca criar lead que já exista no CRM, nunca apagar histórico. Resultados voltam ao CRM oficial pelo CEO.
- Rodar sempre numa pasta de trabalho (`scratch/closer-<tema>/`), não na raiz.

## Aprovação humana (sem exceção)
- NÃO enviar e-mail, WhatsApp, DM, convite nem contrato. Ignorar trechos das skills que digam "envia por você", Gmail, Calendar ou "send".
- As skills só GERAM rascunhos. Cada mensagem exige "sim" do CEO, uma por vez.
- WhatsApp: somente o app WhatsApp Business, envio manual pelo CEO. Sem disparo em massa, sem automação, sem API sem aprovação.
- Reunião só agendada pelo CEO. Contrato só assinado/enviado pelo CEO; proposta ≠ receita.
- Gasto adicional R$ 0.

## Adaptações
- Escrever tudo em português do Brasil, tom humano e curto, com base em fato verificável. Sem clientes, depoimentos ou resultados inventados.
- Canal `whatsapp` não existe no `pipeline`: registrar como `--channel sms`/`note` e escrever "WhatsApp" no texto.
- Moeda: o quadro mostra "$" mesmo em BRL; interpretar como R$.
- Opt-out: os padrões de recusa são só em inglês. Em português ("não tenho interesse", "pare", "sem interesse", "não me envie") NÃO são detectados. Ao receber recusa, marcar manualmente o deal como `lost` e suprimir o contato.
- `researcher`: usar só URLs https informadas pelo CEO.
- `contract-writer`: modelo, não é parecer jurídico; PDF por impressão do HTML no navegador.

## Foco comercial
Empresas sem site próprio (ou com Linktree/Instagram apenas) → qualificar (pontuação ≥ 50) → abordagem personalizada → follow-up (máx. 2 toques) → proposta com a tabela vigente (landing essencial R$ 350, site personalizado R$ 550+, correção R$ 150+, manutenção R$ 120/mês) → negociação → contrato → recuperação de perdidos.

## Atualização COMMERCIAL-CLOSER-006 (04/12/2026)
- `scheduler` e `sales-coach` agora entendem PT-BR ("quinta às 14h", objeções em português). `--approval` aceita só o literal `yes`: passar `yes` somente após "sim" individual do CEO no chat.
- Cache de trabalho: `scripts/closer_sheet_adapter.py` regenera `closer/pipeline.json` a partir da aba Leads (somente leitura; o CRM oficial prevalece).
- Rotina diária e matriz de automação: `docs/RELATORIO-COMMERCIAL-CLOSER-006.md`.

## Regra de qualificação "sem site" (04/12/2026, falha Mayelen)
Busca em buscador NÃO prova ausência de site (controle: não achou dramayelen.com.br). Exigir: ficha do Google Maps (campo Website) ou prova de ausência de ficha + teste de variações de domínio com conferência de conteúdo + bio/Linktree/Facebook. Sem ficha no Maps = nível B: a mensagem deve PERGUNTAR se já têm site. Detalhes: `docs/REVALIDACAO-LEADS-2026-12-04.md`.
