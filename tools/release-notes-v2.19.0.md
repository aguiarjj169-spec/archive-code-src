## Archive Code 2.19.0

### O que mudou

- **Internet normal não derruba mais o WARP**: com o WARP em modo proxy (`Mode: WarpProxy on port N`), o túnel continua conectado e o tráfego do relay local sai direto; só desconecta quando não há proxy. O relay agora usa porta fixa `127.0.0.1:17891` com troca de modo em quente (`POST /__archive_relay/mode`) — o motor já em execução segue o modo novo sem reiniciar.
- **WARP só entrega IP bom e novo**: `warp-burned.json` guarda vistos (6 h) e queimados (12 h); a rotação tenta `registration` primeiro, depois `reconnect`, `rotate-keys` e endpoints MASQUE, pula prefixo repetido/queimado e só marca 429 como queimado depois de entregar o IP (a sonda é diagnóstico).
- **Auto-rotação 3.1.0**: no limite grátis insiste até o IP mudar e reenvia a continuação; depois de 5 tentativas sem IP novo cai para proxy HTTP (`warp-then-proxy`). Sem a pausa de backoff que travava a retomada.
- **Gateway local protegido**: `Authorization: Bearer archive-local` obrigatório (401 `invalid_api_key` fora disso) e `Host` restrito a `127.0.0.1`/`localhost` na porta configurada (403 `forbidden_host`); `/health` e `OPTIONS` liberados.
- **Identidade de egresso**: plugin `archive-egress-identity.js` reescreve ids de sessão (`ses_...`, `prompt_cache_key`, headers e WS) por egresso; 429 incrementa a geração para o gateway não agrupar sessões.
- **Analisar arquivo de volta**: modal de análise estática e somente leitura (hashes, PE, indicadores, APIs, strings) com copiar/enviar ao chat.
- **Versão 2.19.0** no app, runtime, MCP e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.

### Versão

- `2.19.0` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).
