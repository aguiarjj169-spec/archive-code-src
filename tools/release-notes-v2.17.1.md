## Archive Code 2.17.1

### Barra do compositor

- Removidos os botões **Analisar arquivo** e **Desfazer** da barra: markup, CSS, handlers, IPC `archive:analyze-file` no main e ponte no preload. A análise de arquivos segue disponível aos agentes pela ferramenta MCP `file_analyze`.
- **Melhorar** apenas substitui o texto do compositor.
- **Jailbreak** fica visível; em janela estreita a barra quebra em duas linhas (`data-wrap="1"`) em vez de esconder botões atrás do pill Rede.

### Auto-rotação mais rápida

- Daemon AutoWARP 1.0.3: poll 500 ms, cache de mensagens por sessão (TTL 4 s), espera do idle 150 ms, retry de envio 750 ms, espera pós-falha de rotação 2 s.
- Sem backoff crescente entre limites consecutivos; a pausa por streak se mantém.
- IP recém-trocado só é reaproveitado quando a troca veio depois do erro; limite que retorna depois da troca rotaciona de novo.
- Main grava `stop.flag` direto ao desligar (sem spawnar o CLI), checa o pid do daemon a cada 40 ms e varre o destravamento do painel de limite a cada 400 ms.
- Renderer: retry 700 ms, checagem periódica de 1 s, passos de 50 ms no botão Enviar.

### Versão

- `2.17.1` no app, runtime, MCP `archive-skills` e instalador `ArchiveCode-Setup.exe`; SHA-256 em `ArchiveCode-Setup.exe.sha256` e no digest do asset.
