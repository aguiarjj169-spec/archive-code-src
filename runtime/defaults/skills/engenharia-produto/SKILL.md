---
name: engenharia-produto
description: Política oficial de engenharia de produto da Astravante Digital. Use ao iniciar, planejar, implementar, modificar, auditar ou publicar qualquer sistema empresarial (SaaS, ERP, CRM, aplicativo, plataforma, sistema interno, automação) e quando o pedido citar PRD, BRD, requisitos, critérios de aceite, regras de negócio, documentação de produto ou homologação.
---

# Engenharia de produto (Astravante Digital)

Fonte: `C:\DIGITAL-AGENCY\docs\POLITICA-ENGENHARIA-PRODUTO.md`. Leia-a (curta) antes de agir.

## Fluxo
1. **Novo sistema**: confirmar a validação econômica (MISSAO.md) → copiar `templates/produto-docs/` para `<projeto>/docs/` → levantar requisitos e preencher BRD e PRD → pedir aprovação do CEO ao PRD. Só então TRD/ARCHITECTURE e código.
2. **Sistema existente**: ler `docs/` (PRD primeiro). Se não existir PRD, criar a documentação retroativa antes de mudanças significativas e marcar o que é inferido do código como `A CONFIRMAR`.
3. **Mudança**: atualizar o PRD (versão, motivo, impacto) e o CHANGELOG antes ou junto com o código. Mudança significativa sem PRD atualizado é bloqueio.
4. **Auditoria**: verificar código e testes contra RF, regras e critérios de aceite do PRD; reportar divergências.
5. **Publicação**: só com TEST-PLAN executado, homologação registrada e autorização específica do CEO.

## Bloqueios (não prosseguir)
- Funcionalidade sem critério de aceite; módulo sem objetivo empresarial.
- Regra de negócio sem fonte: registrar `A CONFIRMAR` em BUSINESS-RULES.md e perguntar; nunca inventar.
- PRD sem aprovação registrada (permitido apenas levantamento, protótipo descartável e documentação).

## Proporcionalidade
Os 14 arquivos existem em todo projeto; em projeto pequeno, os que não se aplicam levam "Não aplicável: motivo". Sites institucionais e landing pages ficam fora, salvo se ganharem back-end, usuários, pagamento ou regra de negócio.

Combine com skills de design, segurança, testes e SEO conforme a necessidade. Registre em STATUS.md e HANDOFF.md.
