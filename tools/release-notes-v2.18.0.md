## Archive Code 2.18.0

### Biblioteca de jailbreaks

- Corrigida a lista vazia no modal **Jailbreak**: o seletor pegava a lista oculta de importados (`archive-jb-imports-list`), que vem antes no DOM, e os arquivos do projeto eram pintados nela. Agora o seletor é `.archive-jb-list:not(.archive-jb-imports-list)` e os jailbreaks salvos aparecem e ativam de novo.

### Temas no app inteiro

- Cada tema Infinity (`obsidian-violet`, `cyber-cyan`, `emerald-matrix`, `amber-gold`, `crimson-velvet`, `midnight-cobalt`, `graphite-studio`, `ink`) redefine `--studio-pane`, `--studio-surface` e `--studio-line`: Configurações, cartões, menus e diálogos acompanham a paleta em vez de ficar pretos com só o chat colorido.
- **Ink** vira preto puro de OLED: `--studio-pane`, `--kit-bg-*`, `--v2-background-bg-*`, `--background-*`, `--surface-*` e `--base*` em `#000000`, sobrando cinza só no relevo.

### Configurações clean

- Saíram a linha legada "Tema do Archive" e o toggle "Sons da interface" da seção Archive, a linha "Detalhes de Natal" e a seção "Conta" do painel de Aparência.
- Linhas inúteis podadas por `data-action`, listas vazias e seções sem linhas somem, e as abas `notifications`, `shortcuts`, `roles`, `secrets`, `workspaces`, `servers`, `pairing`, `browser` e `experimental` ficam ocultas. Sobram `general`, `appearance`, `providers`, `models`, `extensions`, `projects`, `about`.

### Fundo animado

- Novo seletor de fundo em Aparência: `matrix`, `aurora`, `stars`, `grid`, `waves` e `none`, gravado em `agents-settings.cjs` (`BG_FX`) e desenhado em camadas CSS (`.gb-bgfx`) sobre o fundo do app; desligado com movimento reduzido, modo lite ou `data-am="off"`.

### Visualizador de tokens do chat

- Pílula `Tokens <contexto>/<limite> · PC <total>` na barrinha do compositor, com anel de progresso da janela. Abre um painel com **Contexto na janela** (estimado, limite do modelo, gatilho de compactação, reserva, último passo medido, compactações e modelo), **Último passo**, **Sessão atual** e **Histórico do PC**.
- O limite da janela continua visível depois da compactação (`compacted: true`), com fallback para a grade nativa da aba Contexto.
- `archive:usage-history` (main) soma as sessões de `session_v2` em `opencode.db` do perfil do app e do perfil do usuário (`node:sqlite`, `DatabaseSync` somente leitura, cache de 20 s): total de tokens, sessões, custo e intervalo de datas; o preload expõe `usageHistory`.

### Repositório

- O repositório público agora tem só o instalador (seção Releases). O código-fonte fica em repositório privado.

### Versão

- `2.18.0` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).
- SHA-256 em `ArchiveCode-Setup.exe.sha256` e no digest do asset.
