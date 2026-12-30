## Archive Code 2.17.0

### Recursos portados

- **Analisador de arquivos**: botão **Analisar arquivo** na barra do compositor e ferramenta MCP `file_analyze`. Abre um arquivo do PC sem executá-lo e mostra estrutura (PE, ELF, script, documento, pacote), indicadores de risco com severidade e o que o arquivo provavelmente faz. Runtime em `runtime/file-analyzer.cjs`, `analyzer-pe.cjs` e `analyzer-rules.cjs`; IPC `archive:analyze-file`.
- **Missões da sessão**: barra no canto com progresso, etapa atual e lista expansível lida da última chamada `todowrite` da sessão ativa. Atualiza a cada 2,5 s, some 7 s depois de concluir e volta a aparecer quando a lista muda. IPC `archive:session-todos`.
- **Consumo total da sessão**: cartão no painel Contexto com total de tokens da sessão, barra e linhas por categoria (cache leitura, entrada, raciocínio, saída, cache escrita), custo em dólar e janela estimada. IPC `archive:context-usage`.
- **Destravar compositor**: no painel de limite grátis, o botão **Já rotacionei · destravar compositor** limpa o estado persistido e recarrega a janela. Runtime em `runtime/free-limit-reset.cjs`; IPC `archive:clear-free-limit`. O daemon AutoWARP (1.0.2) ganha `clearFreeLimitState`, regex extra de limite, dedupe de candidatos e pausa por cooldown.
- **Skills inteligente**: campo de busca com sugestões pontuadas por similaridade, no modal de Skills e na aba Extensões → Habilidades. IPC `archive:skills-suggest`.
- **Importar de Downloads**: botão no modal de Jailbreak que lista os `.txt` da pasta Downloads e importa o escolhido para a pasta de jailbreaks do projeto. IPCs `archive:jailbreak-imports` e `archive:jailbreak-import`.
- **Atualizador ocioso**: a cada abertura procura versão nova no GitHub, baixa em segundo plano e instala sozinho quando o app fica ocioso (sem sessão gerando e sem teclado/mouse por 1 minuto), reabrindo atualizado. O botão **Atualizar** na barra do compositor instala na hora. IPCs `archive:updater-state` e `archive:update-auto-install`.

### Correções

- `ensureAutoWarpDaemon` espera até 15 s pelo daemon (antes 3 s), cobrindo máquinas lentas.
- Observer do overlay: só `childList` (streaming de texto não reagenda o mount) e pausa durante o próprio mount.

### Versão

- `2.17.0` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`); SHA-256 em `ArchiveCode-Setup.exe.sha256` e no digest do asset.
