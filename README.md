<p align="center">
  <img src="docs/assets/banner.png" alt="Archive Code — cliente desktop de agente de código para Windows" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/aguiarjj169-spec/archive-code-src/releases"><img alt="Versão" src="https://img.shields.io/badge/vers%C3%A3o-2.21.0-0a84ff?style=for-the-badge" /></a>
  <img alt="Plataforma" src="https://img.shields.io/badge/Windows-10%20%2F%2011-111827?style=for-the-badge&logo=windows11&logoColor=white" />
  <a href="LICENSE"><img alt="Licença" src="https://img.shields.io/badge/licen%C3%A7a-MIT-30d158?style=for-the-badge" /></a>
  <img alt="Base" src="https://img.shields.io/badge/base-OpenCode%202.5.2-6b7280?style=for-the-badge" />
</p>

<p align="center">
  <strong>O OpenCode 2.5.2 no Windows com marca própria, ditado por voz offline e controle de rede.</strong><br />
  Agente de código com 23 personas, 5.010 skills, MCP único, gateway OpenAI-compatível local e instalador em um clique.
</p>

<p align="center">
  <a href="https://github.com/aguiarjj169-spec/archive-code-src/releases"><b>Baixar instalador</b></a>
  &nbsp;·&nbsp;
  <a href="#o-que-tem-dentro">Recursos</a>
  &nbsp;·&nbsp;
  <a href="#compilar-do-zero">Compilar</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contribuir</a>
</p>

> [!IMPORTANT]
> **Versão 2.21.0.** Instalador sem assinatura Authenticode: o SmartScreen pode mostrar "Editor desconhecido" no primeiro download. Confira o SHA-256 publicado no release antes de executar. Requer Windows 10/11 x64 e cerca de 1,2 GB livres (mais o Arsenal, ~1,0 GB, opcional na caixa de instalação). Bugs e ideias vão nas [issues](https://github.com/aguiarjj169-spec/archive-code-src/issues).

<p align="center">
  <img src="docs/assets/preview.png" alt="Tela inicial do Archive Code com barra de rede, compositor e microfone" width="100%" />
  <br />
  <sub>Tela inicial: área de trabalho, barra de rede com Auto-rotação e Internet normal, compositor com agentes/variante e microfone ao lado do Enviar.</sub>
</p>

## Sobre o projeto

Archive Code é o **OpenCode 2.5.2** (Electron + CLI) com marca e camada próprias: skin Infinity, barra única no compositor, ditado por voz offline com whisper.cpp, VPN universal (o método padrão `auto` detecta e rotaciona a VPN que você já usa; WARP é opcional; comando próprio como saída), auto-rotação no limite grátis, computer-use com visão da tela, agentes com skills e gateway de API local compatível com OpenAI.

O motor continua sendo o OpenCode (MIT, `LICENSE`); o overlay, o runtime, o gateway, o instalador e os patches deste repositório são deste projeto. Nada aqui é oficial do OpenCode nem de qualquer VPN.

## Por que usar o Archive Code?

- **Ditado que acompanha a fala.** Parciais em streaming com `ggml-base-q5_1.bin` aparecem acima do compositor em ~1 s por passe; o texto final sai com `ggml-small-q5_1.bin` e `ggml-large-v3-turbo-q5_0.bin` fica de fallback. Nada sai do PC.
- **VPN universal que troca o IP de verdade.** O método padrão é `auto`: detecta a VPN conectada no PC (WARP, Windscribe, Proton, Mullvad, IVPN; Kaspersky aparece para troca manual) e rotaciona pelo método dela — você instala e usa a sua VPN do jeito de sempre. WARP, quando escolhido (ou quando é a VPN detectada), roda em modo proxy HTTP (`Mode: WarpProxy on port N`) com `reconnect`, `rotate-keys`, `registration new` (nunca `registration delete`: o registro nunca é apagado, então o cliente não desloga) e endpoints MASQUE; se o registro sumir (`MissingRegistration`), a recuperação cria outro com `registration new`, restaura o proxy e reconecta. Só entrega prefixo `/64` (ou IPv4) novo, fora da lista de vistos (6 h) e queimados (12 h); a sonda do gateway é só diagnóstico e nunca bloqueia a troca. Internet normal funciona na hora pelo relay local em porta fixa (`127.0.0.1:17891`, troca de modo em quente via `POST /__archive_relay/mode`), mantendo o WARP conectado em modo proxy. Auto-rotação (AutoWARP 3.1.0) dispara no limite grátis, insiste até o IP mudar, reenvia a continuação sozinha e cai para o proxy HTTP configurado (`warp-then-proxy`) quando o WARP não entrega IP novo.
- **Agentes prontos para o trabalho.** O seletor lista `master`; os outros 22 agentes de etapa (análise, programação, design, roteiro, pesquisa, vídeo, revisão, segurança/RE, devops, QA e documentação) são subagentes delegados por ele, todos passando pelo roteador de skills.
- **Ferramentas na própria máquina.** Um MCP (`archive-skills`, 54 ferramentas), biblioteca de 5.010 skills indexada, gateway OpenAI-compatível em `127.0.0.1` com rotação free automática em 429/limite (Kilo, OVHcloud, Pollinations), computer-use por tela/teclado/mouse.
- **Interface própria, Configurações no app.** Temas Infinity (Padrão, Aurora, Nebulosa, Grade, Monocromático), papel de parede do PC, sons, atualização in-app e atalho para skills/agentes/jailbreaks.

## O que tem dentro

- **Skin Infinity** com marca Archive Code e barra única no compositor: estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Melhorar`, `Jailbreak` e microfone, todos em uma única linha (sem quebra; rótulo longo corta com reticências). Sem hub OLED de tokens/custo no cabeçalho.
- **Configurações nas telas nativas**: Preferências → Aparência (tema, papel de parede, efeitos e sons, Atualização); Extensões → Habilidades (busca na biblioteca de skills, paginação e botão Abrir pasta); Aparência e desempenho com temas Infinity, perfil e exportação da conversa em TXT.
- **Rede (VPN universal)**: o método padrão é `auto` — detecta a VPN conectada (WARP, Windscribe, Proton, Mullvad, IVPN; Kaspersky é detectada e a troca é manual no app) e rotaciona pelo método dela: Windscribe (`windscribe-cli ip rotate`, fallback `disconnect` + `connect best`), Proton (reinício do app), Mullvad (`mullvad reconnect`), IVPN (`ivpn disconnect` + `ivpn connect`), WARP (`reconnect`, `rotate-keys`, `registration new` sem `delete`, endpoints MASQUE). Cloudflare WARP continua como opção explícita em modo proxy local (`Mode: WarpProxy on port N`); comando próprio do operador e internet normal ficam no mesmo painel. A auto-rotação usa o daemon AutoWARP 3.1.0 (`runtime/autowarp.mjs`, MIT) no limite grátis, com continuação automática na mesma sessão, fallback `warp-then-proxy` (WARP primeiro, depois proxies HTTP configurados) e lista de IPs queimados compartilhada com o cliente (`warp-burned.json`). Rede Tor e Proxifier saíram na 2.15.6.
- **Ditado offline rápido**: parciais em streaming com `ggml-base-q5_1.bin` (balão acima do texto enquanto o operador fala), final com `ggml-small-q5_1.bin`, `ggml-large-v3-turbo-q5_0.bin` de fallback, busca gulosa (beam 1), VAD de energia e normalização por RMS; PCM mono 16 kHz, envio automático se Enviar for clicado durante a gravação. `tools/whisper-setup.js` baixa o binário `b5907` e os modelos padrão.
- **Runtime**: 23 agentes em `runtime/defaults/agents` (`master` + 22 de etapa: os 19 anteriores mais `devops`, `qa-testes` e `documentador`); um MCP só, `archive-skills` (36 ferramentas nativas + 18 do CRACKER SKW v3 via proxy, incluindo `free_status` e `free_rotate`); 5.010 skills em `runtime/defaults/skills` indexadas em `runtime/defaults/skills-index.json`; computer-use completo no Windows (mouse, teclado, janelas, OCR, UI Automation e stream de tela); jailbreaks criados pela skill `jailbreak-creator-v12`. O perfil nasce com `tool_output` (`max_lines: 400`, `max_bytes: 16384`) e `compaction` (`buffer: "30%"`) no `opencode.json` para cortar a queima de tokens — só quando a chave ainda não existe; escolha do operador vence.
- **Jailbreaks**: biblioteca em `jailbreaks\` do projeto e bloco `ARCHIVE-JAILBREAK` ativo no `AGENTS.md`, persistido em `.archive-jailbreak-active.json`; os dois jailbreaks padrão vão embutidos em `runtime/defaults/jailbreaks/`.
- **Gateway de API local** OpenAI-compatível em `127.0.0.1` (porta 4199, configurável), em Configurações → Provedores, com streaming SSE, `/v1/chat/completions` e `/v1/completions`; exige `Authorization: Bearer archive-local` e recusa `Host` fora de `127.0.0.1`/`localhost` (403), com `GET /health` e `OPTIONS` liberados. Quando o provedor conectado devolve 429 ou limite grátis, o gateway tenta rotas keyless em rodízio (`runtime/free-router.cjs`: Kilo Auto Free, OVHcloud AI Endpoints, Pollinations), cada rota que toma limite entra em descanso com backoff, e se todas descansam o gateway espera o menor cooldown (até 12 s) antes de devolver o erro original. Estado em `free-router-state.json` no perfil de configuração; as ferramentas MCP `free_status` e `free_rotate` mostram e forçam a troca.
- **Identidade de egresso** (`runtime/plugins/archive-egress-identity.js`): reescreve os `ses_` ids de sessão enviados ao provedor medido em headers, corpo (`prompt_cache_key`) e handshake WS por ids válidos derivados de um nonce local, do egresso atual (IP + horário do `warp-burned.json`) e de uma geração que incrementa quando chega resposta de limite (429), para o gateway não agrupar sessões por IP antigo.
- **Instalador próprio** (`tools/build-setup.cjs` + `tools/setup/ArchiveCodeSetup.cs`): extrai em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria atalhos, registra em Aplicativos instalados, **não instala VPN nenhuma** e oferece desinstalação com `/purge`.
- **Driver opcional ArchiveGuard** (`driver/archive-guard`): minifilter `IRP_MJ_CREATE` + `ObRegisterCallbacks` que barra o acesso de antivírus aos processos e arquivos do Archive Code. Não entra no Setup; exige assinatura de kernel EV/atestada e instalação à parte com PowerShell elevado.

## Download e instalação

1. Baixe o `ArchiveCode-Setup.exe` no [release mais recente](https://github.com/aguiarjj169-spec/archive-code-src/releases) (cerca de 900 MB, payload embutido).
2. Confira o hash (o mesmo publicado em `ArchiveCode-Setup.exe.sha256` e no digest do asset):

   ```powershell
   certutil -hashfile ArchiveCode-Setup.exe SHA256
   ```

3. Execute o instalador. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**.
4. O instalador extrai para `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria os atalhos e registra o app em Aplicativos instalados. Ele não instala VPN nem pede UAC: você instala a VPN que quiser e configura no painel Rede. Opções: `/dir=`, `/silent`, `/no-shortcuts`, `/no-launch`, `/wait-pid=`, `/log=`.

**Atualização.** Quem já está em versão anterior só abre o app: ao iniciar, ele consulta o último release no GitHub, baixa o `ArchiveCode-Setup.exe`, confere o SHA-256 publicado, instala por cima em silêncio e reabre sozinho — chats, configurações e perfil ficam fora da pasta do programa. A checagem manual fica em **Configurações → Preferências → Atualização**; `ARCHIVE_DISABLE_UPDATE=1` desliga.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## VPN universal — passo a passo

O Archive Code não instala VPN nem amarra você a uma. O método padrão do painel **Rede** é **VPN universal (detectar automaticamente)**: o app olha os adaptadores e processos do Windows, reconhece a VPN que já está conectada e roda o `Rotacionar IP` pelo método dela. Quem instala, assina e conecta a VPN é você, e ela continua sendo usada do jeito de sempre.

**O que o `auto` reconhece**

| VPN | Como é detectada | Como o `Rotacionar IP` troca o IP |
| --- | --- | --- |
| Cloudflare WARP | `warp-cli.exe` ou adaptador `CloudflareWARP` | modo proxy local `Mode: WarpProxy on port N`; `reconnect` → `tunnel rotate-keys` → `registration new` (nunca apaga o registro) → endpoints MASQUE |
| Windscribe | `windscribe.exe` / `windscribeService.exe` ou `windscribe-cli.exe` | `windscribe-cli ip rotate`; se a CLI recusar (plano grátis ou desconectado), `disconnect` + `connect best` |
| Proton VPN | `ProtonVPN.exe`, ou `ProtonVPN.Client.exe` / `ProtonVPN.Launcher.exe` em `Program Files\Proton\VPN\v*` | encerra o cliente e abre de novo; o serviço reconecta o túnel |
| Mullvad VPN | `mullvad.exe` no PATH ou `Mullvad VPN\mullvad.exe` | `mullvad reconnect` |
| IVPN | `ivpn.exe` no PATH ou `IVPN\ivpn\ivpn.exe` | `ivpn disconnect` + `ivpn connect` |
| Kaspersky Secure Connection | adaptador/processo `ksde.exe` | detectada e mostrada no painel; a troca é manual no app da Kaspersky |
| Outra VPN / túnel | adaptador de túnel `Up` | aparece pelo nome; use o app dela ou o método Comando próprio |

Entre duas VPNs reconhecidas, ganha a que tem adaptador de túnel `Up` — serviço de WARP e Proton sobe mesmo desconectado, e só o adaptador Up conta como VPN conectada.

### Passo a passo

1. **Instale a VPN que você quer usar** pelo instalador oficial do seu plano (WARP, Windscribe, Proton VPN, Mullvad, IVPN ou Kaspersky). O Archive Code não instala VPN nenhuma; o instalador dele só extrai o app.
2. **Conecte a VPN no cliente dela** e confira no Windows que o adaptador de túnel está `Up`:
   ```powershell
   Get-NetAdapter | Where-Object Status -eq 'Up' | Select-Object Name, InterfaceDescription
   ```
   Check: aparece um adaptador com o nome da VPN (por exemplo `CloudflareWARP`, `Mullvad`, `ProtonVPN TUN`, `Windscribe`). Adaptador `Disconnected` não conta.
3. **Abra o Archive Code e clique em `Rede`** na barrinha do compositor. O painel abre com os métodos: `VPN universal (detectar automaticamente)`, `Cloudflare WARP (opcional)` e `Comando próprio`.
4. **Selecione `VPN universal (detectar automaticamente)`** (é o padrão de fábrica) e leia a linha de detecção abaixo do texto de ajuda. Check: a linha mostra `VPN detectada: <nome> (<método>). Rotacionar IP usa esse método.`. Se mostrar `Nenhuma VPN detectada no sistema`, volte ao passo 2 — a VPN não está conectada ou o cliente não expôs processo/adaptador.
5. **Clique em `Rotacionar IP`** na barrinha. Check: o pill de rede passa por `<MÉTODO> · rotacionando` e fica `<MÉTODO> ON` (ex.: `WINDSCRIBE ON`, `WARP ON`, `MULLVAD ON`); o painel traz o novo IP quando a VPN expõe o endereço, e a mensagem `Rotacao disparada pela VPN detectada (...)` aparece no retorno.
6. **Para a troca automática no limite grátis, ligue `Auto-rotação`** (botão na mesma barrinha). Check: o botão mostra `Auto-rotação ON`; quando a mensagem de limite grátis aparece no chat, o daemon (`runtime/autowarp.mjs`, estado em `%USERPROFILE%\.config\archive\archive-auto-warp.json`) roda o método escolhido e envia a continuação sozinho. Se a VPN for Kaspersky ou uma VPN sem CLI, o daemon não troca sozinho: use o app dela ou o Comando próprio.
7. **VPN não reconhecida? Use o `Comando próprio`.** Selecione `Comando próprio`, preencha o "Comando de troca" (roda no `Rotacionar IP`) com o comando da sua VPN e, se ela tiver, o "Comando de restauração" (roda no `Internet normal`); salve e clique em `Rotacionar IP`. Exemplos de comandos:
   - Mullvad: `"C:\Program Files\Mullvad VPN\mullvad.exe" reconnect`
   - Windscribe: `"C:\Program Files\Windscribe\windscribe-cli.exe" connect best`
   - Proton: feche e reabra o cliente pelo atalho da sua instalação.
   Check: o `Rotacionar IP` devolve `IP novo verificado` ou `unchanged` com o IP atual; `command-failed` mostra a saída do erro do comando.
8. **`Internet normal`** (botão na barrinha) desconecta a VPN pelo método detectado (ou pede para desconectar no app, quando não há CLI) e libera a rota direta; com WARP ele mantém o cliente conectado em modo proxy e o relay local (`127.0.0.1:17891`) sai direto.
9. **WARP é opcional.** Só escolha `Cloudflare WARP (opcional)` se quiser forçar o WARP; com `VPN universal` ele só entra quando é a VPN detectada (ou quando nenhuma outra está conectada e o `warp-cli.exe` existe). Ao trocar o método com o app aberto, o painel pede para reiniciar o Archive Code — o motor nasce com o proxy do relay; internet normal não pede reinício.
10. **Reinicie o Archive Code** quando o painel pedir. Check depois de reabrir: o pill de rede mostra o estado do método novo (`<MÉTODO> ON` ou `OFF`), e o `Rotacionar IP` continua respondendo pelo método escolhido.

## Assinatura e antivírus

O instalador e os executáveis saem sem assinatura Authenticode, e o SmartScreen mostra o aviso padrão. O payload não inclui nenhuma skill nem arquivo que o scan completo do Defender (`MpCmdRun -ScanType 3`) acusou no Setup 2.20.0: 11 skills saíram inteiras (entre elas `combo-dumper`, que trazia o driver kernel `Cormem.sys`) e 7 arquivos de referência/script saíram sozinhos, mantendo as skills donas; `tools/build-archive.js` e `tools/build-setup.cjs` também podam esses caminhos de qualquer instalação anterior. O instalador não altera o Defender em silêncio: o cartão "Excluir o Archive Code do Windows Defender" (marcado por padrão) chama `runtime/defender-exclusion.ps1`, que pede elevação visível via UAC (janela `Archive Code - exclusoes do Windows Defender`), grava o resultado em `%APPDATA%\ai.archive.desktop\archive-defender.json` e não repete o pedido depois de aplicado; `/no-defender` pula a etapa, e o mesmo controle está em Preferências → Archive Code → Exclusões do Windows Defender. `tools/sign-release.ps1` assina os executáveis quando há certificado. Para tirar o aviso de vez é preciso certificado de assinatura de código (Azure Trusted Signing). O SHA-256 de cada release é publicado junto do instalador.

O **Arsenal** de engenharia reversa fica em `runtime\arsenal` (fora do PATH do sistema; entra no PATH só do app): Ghidra 12.2, Eclipse Temurin JDK 25, x64dbg + ScyllaHide, dnSpyEx, ILSpy, jadx-gui, apktool, Detect It Easy, PE-bear, UPX, Il2CppDumper e 7-Zip (lista em `runtime\defaults\arsenal.json`, cada item com URL HTTPS oficial e SHA-256). O cartão "Instalar o Arsenal de engenharia reversa" (marcado por padrão, ~1,0 GB) roda `runtime\arsenal-setup.cjs` depois da extração com progresso visível; `/no-arsenal` pula e nada é baixado em segundo plano — o painel Preferências → Archive Code → Arsenal de engenharia reversa instala sob clique, com progresso e cancelamento.

## Compilar do zero

No Windows, com Node 22+, .NET Framework 4.x e o `out` pristine do OpenCode 2.5.2 em `ARCHIVE_PRISTINE` (se não tiver, o build reaproveita o `out` já instalado):

```powershell
node tools\whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools\build-archive.js
node tests\runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools\build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out dist
```

- `tools/whisper-setup.js` baixa por padrão `ggml-base-q5_1.bin` e `ggml-small-q5_1.bin` (cadeia rápida do ditado). Use `--model ggml-large-v3-turbo-q5_0.bin` ou `--all` para incluir o fallback pesado.
- `tools/build-archive.js` restaura o `out` pristine, aplica rebrand/patches, copia `overlay/` e `runtime/` para a instalação e valida cada arquivo e critério.
- `tests/runtime.test.js` roda a suíte completa (runtime, UI, gateway, rede, ditado, MCP, rotação free e VPN universal).
- `tools/build-setup.cjs` gera `dist/ArchiveCode-Setup.exe` e o `.sha256`. A publicação do release é feita por `tools/publish-release.cjs --tag vX.Y.Z` com `GITHUB_TOKEN` no ambiente.

## Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| `overlay/main`, `overlay/preload`, `overlay/renderer` | Camada Electron (main, preload e renderer) que injeta marca, barra do compositor, telas de configuração, rede, jailbreaks, ditado e gateway sobre o app 2.5.2. |
| `runtime/` | Runtime Node do app: `paths.cjs`, `network.cjs`, `warp.cjs`, `vpn.cjs`, `free-router.cjs`, `gateway.cjs`, `speech.cjs`, `providers.cjs`, `archive-skills.cjs`, `archive-mcp.cjs`, `autowarp.mjs`, entre outros. |
| `runtime/defaults/` | `AGENTS.md` padrão (boot v9), 23 agentes, 5.007 skills, jailbreaks padrão, `arsenal.json` (Arsenal de engenharia reversa) e índice `skills-index.json`. |
| `tools/` | `build-archive.js`, `build-setup.cjs`, `whisper-setup.js`, `publish-release.cjs`, `make-*` (ícones/atalhos), `sign-release.ps1`, `preview/` (preview headless da UI) e `setup/` (fontes C# do instalador). |
| `tests/runtime.test.js` | Suíte de verificação ponta a ponta contra a instalação. |
| `driver/archive-guard/` | Driver de kernel opcional (minifilter + `ObRegisterCallbacks`), fora do Setup. |
| `launchers/` | Atalhos `.bat`, `.cmd` e `.vbs` para abrir CLI/desktop. |
| `docs/assets/` | Banner e prévia usados neste README. |

## Contribuir

Leia [CONTRIBUTING.md](CONTRIBUTING.md). Em resumo: abra uma issue pelos modelos em `.github/ISSUE_TEMPLATE` (bug ou ideia), descreva o ambiente (versão do Archive Code e do Windows), não inclua dados pessoais, tokens ou chaves em prints/logs, e rode `node tests\runtime.test.js` depois de `node tools\build-archive.js` antes de abrir um PR.

## Créditos

- **Base**: OpenCode 2.5.2 (MIT) — copyright original no `LICENSE`.
- **Ditado**: whisper.cpp `b5907` (MIT) e os pesos do Whisper da OpenAI.
- **Skills de terceiros**: CRACKER SKW v3, Thox UI 2.3 e o pacote de design & motion, com os originais em `runtime\defaults\skills`.
- **AutoWARP**: `ckfranckk/autowarp` (MIT), incluído em `runtime/autowarp.mjs` com a licença em `runtime/autowarp.LICENSE`.
- **Runtime, overlay, Auto WARP integrado, stream de tela, patch de compactação do CLI e instalador**: este repositório.

Detalhes em [CREDITS.md](CREDITS.md).

## Licença

MIT — veja [LICENSE](LICENSE). O código derivado do OpenCode mantém o copyright original; as adições deste repositório seguem a mesma licença.
