---
name: context-mode
description: Regras mandatórias e otimização de context window para comandos, buscas, logs e leituras de arquivos pesados. Use ao explorar a codebase, analisar logs, rodar testes ou comandos com saída extensa.
---

# Context Mode

Context Mode mantém saídas volumosas de ferramentas, logs brutos, leituras extensas de arquivos e respostas brutas fora da janela de contexto (`context window`) do agente. Ele reduz o consumo de tokens em até 98% e garante a continuidade da sessão através de sandbox local e busca indexada em SQLite FTS5.

---

## 1. Princípio Fundamental: "Think in Code" & Sandbox

Em vez de despejar dados brutos no contexto da conversa:
1. **Nunca leia arquivos imensos ou saídas completas no contexto** quando você só precisa de uma resposta pontual (contagem, filtro, erro específico, resumo).
2. **Execute em subprocesso/sandbox** (via scripts rápidos em Node, Python, PowerShell ou ferramentas de extração) para processar o dado localmente e emitir apenas o resultado estritamente necessário no `stdout`.
3. Para dados volumosos (> 5 KB ou > 20 linhas), faça o processamento local ou pesquise apenas o que for relevante.

---

## 2. Regras de Roteamento de Comandos

### ✅ Comandos Seguros (Execução Direta)
Comandos com saída pequena, determinística e previsível podem rodar normalmente:
- **Navegação e criação básica:** `mkdir`, `touch`, `cp`, `mv`, `rm`
- **Git operacional básico:** `git status -s`, `git commit`, `git checkout`, `git branch`, `git add`
- **Leituras curtas:** leitura de arquivos com menos de 50 linhas ou trechos pontuais com `offset` / `limit`.

### ⚠️ Operações de Alto Volume (Devem ser Filtradas / Resumidas)
- **Logs de servidor, build ou testes volumosos:** nunca faça dump direto. Use grep, tail, ou scripts que filtrem apenas as linhas de falha/erro.
- **Leitura de JSONs gigantes, CSVs ou bancos de dados:** escreva scripts que filtrem os campos e registros desejados.
- **Varreduras completas de diretórios (`ls -R` / `Get-ChildItem -Recurse`):** utilize filtros por extensão ou limite de profundidade.
- **Scraping / chamadas de rede volumosas:** extraia apenas o texto relevante ou sumário antes de retornar.

---

## 3. Ferramentas Integradas do Context-Mode

Quando o servidor MCP do `context-mode` estiver ativo, utilize as seguintes ferramentas:

| Ferramenta | Descrição |
| :--- | :--- |
| `ctx_execute` | Executa código em subprocesso isolado (Node, Python, Shell, PowerShell). Retorna apenas a resposta impressa. Suporta passagem de arquivo via `file` e busca com `intent`. |
| `ctx_search` | Realiza busca semântica/FTS5 (BM25) nos dados arquivados e no histórico do projeto. |
| `ctx_index` | Indexa documentos, saídas ou arquivos no banco de busca local FTS5. |
| `ctx_batch` | Executa múltiplos comandos/buscas em lote. |
| `ctx_doctor` | Executa o diagnóstico completo de saúde do context-mode. |
| `ctx_stats` | Apresenta relatório detalhado de tokens e bytes economizados. |
| `ctx_upgrade`| Atualiza o pacote para a versão mais recente. |

---

## 4. Preservação de Sessão & Compactação

- Ao longo da sessão, registre marcos e decisões críticas de forma concisa.
- Em caso de compactação de contexto (`context compaction`), utilize resumos estruturados mínimos (< 2 KB) com os pontos essenciais do projeto para retomar a execução sem perda de foco.
