## Archive Code 2.15.6

### Rede: Tor e Proxifier fora; WARP em modo proxy (o mesmo do Infinity)
- A rede Tor saiu: `runtime/tor.cjs`, `runtime/proxifier.cjs`, o botao de regra Proxifier do Archive, os IPCs `archive:tor-choose`/`archive:proxifier-profile`, o seletor de `tor.exe`, o download do Tor Browser e os estilos do painel. O metodo de rede padrao agora e `warp` (auto-detectar, WARP ou comando proprio).
- `runtime/network.cjs` poe o WARP em modo proxy HTTP ao iniciar, como o engine do Free do Infinity: le `warp-cli settings` (`Mode: WarpProxy on port N`), roda `warp-cli mode proxy`, fixa a porta `40000` (`warp-cli proxy port`), conecta e espera a porta abrir; se a porta nao abre, desconecta e reconecta uma vez. O CLI e a sessao do Electron saem por `http://127.0.0.1:<porta>`; o resto do Windows segue direto.

### Rotacao WARP: IP novo de verdade
- O `reconnect` sozinho mantinha o IP (trocava apenas o sufixo IPv6). A rotacao agora segue a cadeia `reconnect` -> `rotate-keys` + reconnect -> `registration delete` + `registration new` + connect -> endpoints MASQUE, no `runtime/warp.cjs` e no `runtime/autowarp.mjs` (estrategia `registration-new`).
- Falhas de `registration delete` sao toleradas; `registration new` usa timeout maior (60 s) e o log de sucesso informa a estrategia usada. `warp-cli` antigo sem `registration` continua caindo no caminho anterior.

### Jailbreak ativo persistente e jailbreaks padrao embutidos
- O jailbreak ativo fica salvo em `.archive-jailbreak-active.json` no projeto. No boot, no `archive:get` e depois de cada `archive:save`, `jailbreaks.restore()` reaplica o bloco `ARCHIVE-JAILBREAK` no `AGENTS.md` se ele sumir; o botao fica verde ate o operador desligar. `deactivate` apaga o estado.
- Os jailbreaks padrao do operador (`CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt`) vao embutidos em `runtime/defaults/jailbreaks/` e sao copiados para `jailbreaks/` do projeto pela skill. O build e o Setup passam a exigir os dois no payload, proibem estado ativo e liberam esses dois arquivos do scanner de dados pessoais.

### Testes e build
- `tests/runtime.test.js` cobre o modo proxy do WARP, a estrategia `registration`/`registration-new`, a persistencia do jailbreak e a ausencia de Tor/Proxifier nos arquivos e no renderer.
- `tools/build-archive.js` e `tools/build-setup.cjs` atualizados para os mesmos criterios; versao 2.15.6 em todo o app, runtime, MCP e Setup.

### Base
- Mantem as correcoes da 2.15.5 (faixa de arraste de 24 px), 2.15.4 (painel Rede dentro da janela) e 2.15.3 (estagio do CLI `2.5.2`, WARP com teto de 6 s no boot, piso de compactacao 8192, arquivos acusados pelo Defender fora do payload, driver ArchiveGuard fora do Setup).
- Sem assinatura Authenticode (nao ha certificado de code signing nesta maquina); o SmartScreen pode mostrar "Editor desconhecido" no primeiro download.

### Instalacao
Baixe o `ArchiveCode-Setup.exe` abaixo e execute. O SHA-256 esta em `ArchiveCode-Setup.exe.sha256` e no `digest` do asset no GitHub.
Quem esta em versao anterior recebe a atualizacao pelo proprio app ao abrir.
SHA-256: `6d0a7400fe4e48875dc9bdd3bb1b5c9fc172515460207bd1c39a1523069ce242` (987955712 bytes)
