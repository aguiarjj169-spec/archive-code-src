## Archive Code 2.20.0

### O que mudou

- **Psiphon (egress grátis) no painel Rede**: novo método `psiphon` em `IP_METHODS` (`runtime/agents-settings.cjs`, `runtime/warp.cjs`, `runtime/autowarp.mjs`) e radio novo no painel Rede (`overlay/renderer/archive-custom.js`). O core local `psiphon-tunnel-core.exe` (28,4 MB, sha256 `1e211bdd...db4`) vive em `runtime/bin/` e abre um proxy HTTP em `127.0.0.1:18121`; o relay local do Archive (porta 17891) passa a apontar para ele em modo `warp`, então o motor existente sai pelo Psiphon sem reiniciar quando nasceu com o relay no env.
- **`runtime/psiphon.cjs`**: config do tunnel core (`ClientVersion 45`, sponsorship IDs, `LocalHttpProxyPort 18121`), 31 regiões (`EgressRegion`), `nextRegion`, `startPsiphon`/`stopPsiphon`/`stopPsiphonChild`, descoberta do core (`ARCHIVE_PSIPHON_CORE`, `runtime/bin`, instalação do Psiphon3, PATH), porta do app oficial em `HKCU\Software\Psiphon3\PsiphonProxyInfo`, sonda de IP pelo proxy e estado em `psiphon-state.json` na pasta de config do Archive.
- **Rede no main**: `network.cjs` ganhou o controlador Psiphon (`status/rotate/useSystem/ensure`, até 4 tentativas por rotação com fallback de região), `leavePsiphon`, `ensurePsiphonProxyMode`, `psiphonProxyAllowed`; `prepare` monta o relay no env e sobe o Psiphon em 6 s; `rotate`/`useSystem` sincronizam o relay; `warp.cjs` ganhou `setSystemMode` para o "Internet normal" (systemMode) valer para o Psiphon. Trocar de método em `archive:save` sai do Psiphon, limpa o systemMode ao entrar em WARP/Psiphon e, vindo do WARP, sobe o Psiphon na hora.
- **AutoWARP 3.2.0**: `rotatePsiphonDaemon` derruba o core, sobe em outra região (fallback melhor servidor) e só aceita IP novo confirmado pelo proxy; o `handleEvent` ganhou o branch `net.ipMethod === 'psiphon'` (com Internet normal ligada não reconecta) e o relay é re-apontado após cada rotação.
- **Skills novas no pacote padrão** (5017 no total): `reverse-engineer-anything` (REA, 274 ferramentas), `combo-dumper` (driver kernel `Cormem.sys` `\\.\CORMEM`, adaptado sem referências ao app de origem), `elevenlabs`, `reelforge`, `dark-moon` e `combo-afiliados`; `reverse-engineering` já existia.
- **Versão 2.20.0** no app, runtime, MCP (`archive-skills`), AutoWARP (`3.2.0`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.