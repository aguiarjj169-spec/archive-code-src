## Archive Code 2.19.1

### O que mudou

- **Internet normal desconecta o WARP de verdade**: `useSystem()` sempre roda `warp-cli disconnect` e espera o status sair de `Connected` (até 8 s), inclusive com o WARP em modo proxy (`WarpProxy on port N`). O cliente conectado segurava a rota e impedia Kaspersky VPN e outras VPNs de conectar; o relay local já sai direto, então o tráfego do app não cai.
- **Troca de método sem conflito**: sair do WARP para VPN detectada (`auto`) ou comando próprio (`custom`) desconecta o WARP e põe o relay em `direct` na hora (`network.leaveWarp()`). Voltar ao WARP limpa o `systemMode`. O painel Rede só pede reinício ao entrar no WARP; ao sair, avisa que o WARP foi desconectado.
- **AutoWARP 3.1.1**: o daemon lê `archive-ui.json` e só mexe no WARP quando `ipMethod === 'warp'` e o Internet normal está desligado. Com `custom` roda o `ipCommand` do painel; com `auto` delega ao `runtime/vpn.cjs`; em Internet normal não reconecta o WARP por conta própria.
- **Updater com fallback de 404**: quando `/releases/latest` responde 404, consulta `GET /releases?per_page=10`, ignora rascunhos/pré-releases e usa o release publicado mais recente. Se o release novo ainda está sem `ArchiveCode-Setup.exe`, usa o último com instalador e avisa que a versão nova está sendo publicada.
- **Versão 2.19.1** no app, runtime, MCP e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.

### Versão

- `2.19.1` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).
