## Archive Code 2.19.5

### O que mudou

- **Updater funcionando com a cota da API do GitHub estourada**: em VPN/proxy o IP de saída é compartilhado e as 60 consultas/h sem token da API REST zeram — o painel mostrava `Falha ao verificar: GitHub respondeu HTTP 403 ao consultar releases.` Agora o updater cai para a página pública de releases (`/releases/latest` → `/releases/tag/<tag>`) e lê o `.sha256` publicado; o instalador baixa por `/releases/download/<tag>/ArchiveCode-Setup.exe` e o SHA-256 continua sendo conferido antes de instalar. O caminho pela API segue como primeira opção.
- **Versão 2.19.5** no app, runtime, MCP (`archive-skills`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.
