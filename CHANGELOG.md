# Changelog

Mudanças notáveis do Archive Code. As versões seguem o padrão `2.x.y` do aplicativo; o histórico completo de commits fica em `git log`.

## 2.21.0 — 2027-01-02

### Instalador
- **Janela nova do Setup** (`tools/setup/ArchiveCodeSetup.cs`): 680×544, tema escuro com cabeçalho em gradiente, faixa de acento azul, ícone do app, título e selo `v2.21.0 · Windows x64`. Cartão "Instalar em" com o caminho e o botão **Alterar…** (`FolderBrowserDialog`), dois cartões de opção clicáveis (Defender e Arsenal, desmarcados e travados quando `/no-defender`/`/no-arsenal`), barra de progresso própria (trilho + gradiente azul/ciano, vermelha em falha) com percentual, linha de status, linha de detalhe e rodapé com botões arredondados **Instalar** (primário), **Fechar** e **Abrir Archive Code**. A instalação começa no clique em **Instalar** (Enter instala, Esc fecha, Espaço alterna o cartão focado); durante a instalação o fechamento fica bloqueado; no fim aparecem as notas (Atalhos/Registro/Defender/Arsenal) e o botão de abrir o app. O modo `/silent` e os argumentos (`/dir=`, `/no-shortcuts`, `/no-launch`, `/no-defender`, `/no-arsenal`, `/wait-pid=`, `/log=`) não mudaram.

### Arsenal de engenharia reversa
- **13 ferramentas em `runtime\arsenal`** (fora do PATH do sistema): Eclipse Temurin JDK 25 `25.0.5.1+2`, Ghidra `12.2`, x64dbg `2026.05.27` + ScyllaHide `1.4` (mesclado em `x64dbg\release\x64` e `x64dbg\release\x32`), dnSpyEx `6.6.0`, ILSpy `11.3.0.10298`, jadx-gui `1.5.7`, Apktool `3.1.0`, Detect It Easy `4.0.0`, PE-bear `0.7.2`, UPX `5.3.1`, Il2CppDumper `6.7.46` e 7-Zip `26.07` (`7za`). Manifesto `runtime\defaults\arsenal.json` com URL HTTPS oficial, tamanho e SHA-256 de cada pacote (total 1.007.581.248 B, 960,9 MB).
- **`runtime\arsenal.cjs`**: carga e validação do manifesto, `status`, `install` (subconjunto por `ids`, `force`), download HTTPS com retomada por `Range`, arquivo `.part` no cache, SHA-256 conferido antes de extrair (divergência apaga e baixa de novo), extração com `C:\Windows\System32\tar.exe` (zip e 7z), `strip`/`only`/`remap` por item, instalação em `runtime\arsenal\<id>`, estado por item em `state.json` (versão, sha256, data), shims `.cmd` em `runtime\arsenal\bin` (`java`, `javac`, `jar`, `ghidra`, `x64dbg`, `x32dbg`, `dnspy`, `dnspy-console`, `ilspy`, `jadx-gui`, `apktool`, `die`, `diec`, `pe-bear`, `upx`, `il2cppdumper`, `7za`), `cancel()` com limpeza do `.part` e remoção do zip após instalar.
- **`runtime\arsenal-setup.cjs`**: CLI `--status [--json]` e `--install [--only id,id] [--root <dir>] [--cache <dir>] [--force] [--json]`; saída 0 completo, 1 falha parcial, 2 uso/manifesto, 3 cancelado.
- **Ambiente do app**: `runtime\paths.cjs` ganhou `arsenalEnv(paths)`; `environment()` põe `runtime\arsenal\bin` e `runtime\arsenal\temurin25\bin` no início do PATH do app, exporta `ARCHIVE_ARSENAL_ROOT` e define `JAVA_HOME` quando `temurin25\bin\java.exe` existe.
- **Skill `arsenal`** (`runtime\defaults\skills\arsenal\SKILL.md`): tabela comando → ferramenta, uso por tarefa (Ghidra GUI e `analyzeHeadless`, x64dbg + ScyllaHide, dnSpy/ILSpy, jadx/apktool, DIE/PE-bear/UPX, Il2CppDumper, 7za) e como checar/instalar pelo CLI.
- **Preferências → Archive Code → Arsenal de engenharia reversa**: lista das 13 ferramentas com estado, botão Instalar, barra de progresso e Cancelar (IPC `archive:arsenal-status`/`-install`/`-cancel`/`-open`, preload `arsenalStatus`/`arsenalInstall`/`arsenalCancel`/`arsenalOpen`). Não existe instalação automática em segundo plano: o Arsenal é instalado pelo instalador (caixa marcada por padrão) ou por clique no painel.
- **Instalador**: caixa "Instalar o Arsenal de engenharia reversa" marcada por padrão; `/no-arsenal` pula; depois da extração roda `runtime\arsenal-setup.cjs --install --json` com progresso no status (`Arsenal: baixando ...`, `Arsenal: X de 13`).

### Exclusões do Windows Defender
- **`runtime\defender-exclusion.ps1`** (igual a `tools\defender-exclusion.ps1`): adiciona ou remove (`-Remove`) as pastas do Archive Code nas exclusões locais do Defender (`-Install`, padrão `%LOCALAPPDATA%\Programs\ArchiveOpencode`; também `%APPDATA%\ai.archive.desktop`, `%USERPROFILE%\.config\archive` e `%TEMP%\opencode`), consulta o estado (`-Status`) e devolve JSON (`-JsonOut`: `ok`, `admin`, `action`, `targets`, `exclusions`, `applied`, `missing`, `readable`, `error`, `at`). Sem token elevado e sem `-NoElevate`/`-Status`, reabre a si mesmo via `Start-Process powershell.exe -Verb RunAs -Wait` numa janela visível intitulada `Archive Code - exclusoes do Windows Defender` e lê o JSON do filho; UAC cancelado devolve `ok:false` e saída 2; `-NoElevate` sem admin sai 3.
- **Instalador**: a etapa pós-extração chama o helper com `-ExecutionPolicy RemoteSigned -Install <dir> -JsonOut <temp>` quando a caixa está marcada; se o marcador `%APPDATA%\ai.archive.desktop\archive-defender.json` já tem `applied:true`, não repete o UAC; UAC cancelado ou falha não abortam a instalação (vira nota).
- **Preferências → Archive Code → Exclusões do Windows Defender**: estado real ao vivo (só legível com admin; sem admin o helper pede UAC no clique), botões para adicionar e remover as exclusões (IPC `archive:defender-status`/`-exclude`, preload `defenderStatus`/`defenderExclude`).
- O helper é chamado sempre com `-ExecutionPolicy RemoteSigned` (nunca `Bypass`), sem janela oculta.

### Skills e antivírus
- **Poda pelo scan completo do Defender**: o scan `MpCmdRun -ScanType 3` do Setup 2.20.0 acusou 18 entradas; saíram do pacote 11 skills inteiras (`combo-dumper` com o driver kernel `Cormem.sys`, `conducting-pass-the-ticket-attack`, `conducting-internal-network-penetration-test`, `supply-chain-attack-recon`, `performing-external-network-penetration-test`, `performing-active-directory-bloodhound-analysis`, `hunting-for-dcom-lateral-movement`, `hunt-deserialization`, `exploiting-aws-with-pacu`, `eradicating-malware-from-infected-systems`, `detecting-ransomware-encryption-behavior`) e 7 arquivos de referência/script saíram sozinhos mantendo as skills donas (`auditing-entra-id-with-aadinternals\references\api-reference.md`, `pentest-tools\src-hunter\references\playbooks\intranet-postexp.md`, `pentest-tools\references\web-attack-cheatsheet.md`, `md-document\scripts\interactivity_injector.py`, `malware-analysis\references\yara-sigma-rules.md`, `detecting-mimikatz-execution-patterns\scripts\agent.py` e `detecting-mimikatz-execution-patterns\references\api-reference.md`). O pacote padrão fica com 5.007 skills (entrou `arsenal`).
- **Build e Setup podam proativamente**: `tools\build-archive.js` (`AV_BLOCKED_SKILLS`/`AV_BLOCKED_RE`, `copyTree`, `pruneAvDir`) e `tools\build-setup.cjs` (`avBlockedSkills`/`avBlockedRe`) removem essas skills e arquivos de qualquer instalação anterior antes de montar o payload e falham o build se algo sobrar na instalação.

## 2.20.0 — 2027-01-02

### Rede — Psiphon (egress grátis)

- **Método `psiphon` no painel Rede**: novo radio "Psiphon (egress grátis)" ao lado do WARP e do comando próprio, novo valor em `IP_METHODS` (`runtime/agents-settings.cjs`, `runtime/warp.cjs`, `runtime/autowarp.mjs`), rótulo `PSIPHON` e textos próprios no status, no toast e nas notas de troca de método (`overlay/renderer/archive-custom.js`). O binário `runtime/bin/psiphon-tunnel-core.exe` (28.419.584 B, sha256 `1e211bdd7a584faa9f9bad345595ed57249e6b867d17bb5da4c70a6f0e041db4`) abre um proxy HTTP em `127.0.0.1:18121`; o relay local do Archive aponta para ele em modo `warp`, então o motor existente sai pelo Psiphon sem reiniciar quando nasceu com o relay no env.
- **`runtime/psiphon.cjs`**: config do tunnel core (`ClientVersion "45"`, `PropagationChannelId "92AACC5BABE0944C"`, `SponsorId "1BC527D3D09985CF"`, `LocalHttpProxyPort 18121`), 31 regiões (`EgressRegion`), `nextRegion` (nunca repete a anterior), `startPsiphon`/`stopPsiphon`/`stopPsiphonChild`, descoberta do core (`ARCHIVE_PSIPHON_CORE`, `runtime/bin`, `resources/bin`, programa instalado Psiphon3, PATH), porta do app oficial em `HKCU\Software\Psiphon3\PsiphonProxyInfo`, sonda de IP pelo proxy (`cdn-cgi/trace`/`api.ipify.org`) e estado em `psiphon-state.json` na pasta de config do Archive.
- **Rede no main**: `runtime/network.cjs` ganhou o controlador Psiphon (`status/rotate/useSystem/ensure`, rotação com até 4 tentativas, região diferente, fallback para o melhor servidor e confirmação de IP novo pelo proxy), `leavePsiphon`, `ensurePsiphonProxyMode` e `psiphonProxyAllowed`; `prepare` sobe relay + Psiphon em 6 s e derruba o WARP; `rotate`/`useSystem` sincronizam o relay; `runtime/warp.cjs` ganhou `setSystemMode` para o "Internet normal" (flag `systemMode` em `warp-burned.json`) valer também para o Psiphon. Em `archive:save` (`overlay/main/archive-custom.js`): sair do Psiphon para o core e devolve o relay; entrar em WARP/Psiphon limpa o systemMode; vindo do WARP, o Psiphon sobe na hora.
- **AutoWARP 3.2.0**: `rotatePsiphonDaemon` derruba o core, sobe em outra região (fallback melhor servidor), só aceita IP novo confirmado pelo proxy e grava o estado; o `handleEvent` ganhou o branch `net.ipMethod === 'psiphon'` (com Internet normal ligada não reconecta o Psiphon) e o relay é re-apontado após cada rotação; o log de saída lista o método Psiphon.

### Skills

- **Pacote padrão com 5017 skills**: entraram `reverse-engineer-anything` (REA, 274 ferramentas), `combo-dumper` (driver kernel assinado `Cormem.sys`, `\\.\CORMEM`, com `combo-dumper.exe`, fontes C++/C# e SKILL.md adaptada), `elevenlabs`, `reelforge`, `dark-moon` e `combo-afiliados`; `reverse-engineering` já estava no pacote.

### Versão

- **Versão 2.20.0** no app, runtime, MCP (`archive-skills`), AutoWARP (`3.2.0`) e instalador.

## 2.19.7 — 2027-01-02

### Desempenho — digitação sem travar

- **Observers do overlay ignoram digitação e streaming**: `mountObserver` (`archive-custom.js` → `mount()`), `domObserver` (`archive-infinity.js` → `syncAll()`) e o observer de `archive-providers.js` reagiam a toda mutação de `childList` do `document.body`; o editor do composer é um `contenteditable`, então cada tecla (e cada token da resposta em streaming) disparava um `mount()`/`syncAll()` completo. Agora os três descartam mutações dentro de `form[data-component="composer"]`, `[data-component="composer-editor"]`, `[contenteditable="true"]`, `textarea`, `input`, `[data-timeline-key]`, `[data-component="message"]` e `[data-slot="session-messages"]`, e rodam o trabalho com debounce (140–180 ms) em vez de a cada quadro.
- **`archive-motion.js` sem observer morto no skin Infinity**: o observer de `document.body` que só alimentava wordmark/halo (inexistentes no skin Infinity) não é mais criado. Nos outros skins ele também ignora digitação/streaming e roda com debounce.
- **`syncAll` não força layout por chamada**: a leitura de `clientWidth` da lateral a cada `syncAll` saiu; a marca `infCompact` é medida uma vez e o `ResizeObserver` cuida das mudanças de largura.
- **Brilho do composer com metade dos repaints**: `gb-beam-spin` (animação de `--gb-beam` no `::after` do composer, ativa durante o foco/digitação) caiu de `steps(91)` para `steps(30)` em 3,8 s (~8 quadros/s) e de `steps(168)` para `steps(72)` fora do foco.
- **`scheduleAutoWarpCheck` só agenda depois do mount**: a verificação do limite grátis não é mais remarcada a cada mutação do body; ela segue agendada pelo mount com debounce e pelo intervalo de 1 s.

### Versão

- **Versão 2.19.7** no app, runtime, MCP (`archive-skills`) e instalador.

## 2.19.6 — 2027-01-01

### Rede — VPN universal

- **Método padrão `auto` (VPN universal)**: o painel Rede nasce em `VPN universal (detectar automaticamente)`. O runtime (`runtime/vpn.cjs`, `runtime/network.cjs`, `runtime/agents-settings.cjs`) olha adaptadores e processos do Windows, reconhece a VPN conectada e o `Rotacionar IP` roda pelo método dela: Windscribe (`windscribe-cli ip rotate`, fallback `disconnect` + `connect best`), Proton (reinício do cliente), Mullvad (`mullvad reconnect`), IVPN (`ivpn disconnect` + `ivpn connect`), WARP (`reconnect`, `rotate-keys`, `registration new`, endpoints MASQUE); Kaspersky é detectado e a troca é manual no app. Entre VPNs reconhecidas, ganha a que tem adaptador de túnel `Up` — serviço rodando sem túnel não conta. VPN desconhecida cai no Comando próprio. `IP_METHODS` virou `['auto', 'warp', 'custom']`; valor antigo ou inválido cai em `auto`. WARP continua como opção explícita.
- **WARP sem deslogar**: o fluxo de rotação não usa mais `['registration', 'delete']` — o registro nunca é apagado, então o cliente não perde a sessão. A ordem virou `reconnect` → `tunnel rotate-keys` → `registration new` (só quando necessário) → endpoints MASQUE; `createRegistration()` restaura o modo proxy/porta e reconecta. Se o cliente responder `MissingRegistration`, a recuperação roda uma vez com `registration new` e reconecta. O daemon AutoWARP 3.1.0 (`runtime/autowarp.mjs`) usa as mesmas estratégias (`['reconnect', 'rotate-keys', 'registration-new']`) e o mesmo `registerNew()` sem `delete`.
- **Instalador sem WARP**: `ArchiveCodeSetup.cs` não instala mais o Cloudflare WARP — saíram `EnsureWarp`, `WarpMsiUrl`, a flag `/no-warp` e o `using System.Net`; o texto virou "VPN universal". O instalador só extrai o app, cria atalhos e registra em Aplicativos instalados, sem UAC.
- **Barra do compositor em uma única linha**: `.archive-tools` usa `flex-wrap: nowrap` (CSS base e skin Infinity) com os grupos `rede` (`flex: 1 1 auto`) e `ações` (`flex: 0 1 auto`), `min-width: 0` e rótulo longo em reticências; botão do skin com `padding: 4px 8px !important`. Nada mais quebra para a segunda linha.

### Rotação grátis e tokens

- **Rotacionador free automático** (`runtime/free-router.cjs` + `runtime/gateway.cjs`): quando o provedor conectado devolve 429 ou limite grátis, o gateway tenta rotas keyless em rodízio por uso menos recente (Kilo Auto Free, OVHcloud AI Endpoints, Pollinations); cada rota que toma limite entra em descanso com backoff (base 60 s, erro 15 s, teto 1 h) e, se todas descansam, o gateway espera o menor cooldown (até 12 s) antes de devolver o erro original. Estado em `free-router-state.json` no perfil de configuração. Duas ferramentas MCP novas: `free_status` (rotas, descanso, última falha) e `free_rotate` (força a troca de rota).
- **Queima de tokens domada no perfil**: `seedTokenBurn` (`runtime/paths.cjs`) grava `tool_output` (`max_lines: 400`, `max_bytes: 16384`) e `compaction` (`buffer: "30%"`) no `opencode.json` do perfil — só quando a chave ainda não existe; escolha do operador vence. `TOKEN_BURN_DEFAULTS` é exportado para o teste.

### Agentes, skills e MCP

- **3 agentes de etapa novos**: `devops`, `qa-testes` e `documentador` em `runtime/defaults/agents/` (todos `mode: subagent`, pelo roteador de skills) — o runtime agora tem 22 agentes de etapa + `master` (23 personas).
- **Biblioteca com 5.010 skills instaladas**: cresceu de 2.586 para 5.011 diretórios com `SKILL.md` no código-fonte (2.425 novos, incluindo o merge do arquivo ClawHub `javimosch/open-claw-skills`; filtro de frontmatter válido, tamanho 900–20000 bytes, padrão suspeito excluído e deduplicação por slug). A skill legada duplicada `jailbreak-creatorsk-v12` fica de fora da instalação — 5.010 indexadas em `runtime/defaults/skills-index.json`, regenerado no build.
- **MCP `archive-skills`**: 54 ferramentas (`36` nativas + `18` SKW via proxy), agora com `free_status` e `free_rotate`.
- **Documentação**: README com a seção "VPN universal — passo a passo" (10 passos com check por passo, tabela de detecção/troca por VPN e exemplos de Comando próprio), contagens atualizadas (23 personas, 5.010 skills, 54 ferramentas) e texto do instalador sem WARP.

### Versão

- **Versão 2.19.6** no app, runtime, MCP (`archive-skills`) e instalador.

## 2.19.5 — 2026-12-30

### Atualização

- **Updater sem depender da cota da API do GitHub**: a API REST limita por IP (60 consultas/h sem token) e em VPN/proxy o IP de saída é compartilhado — com a cota zerada, `/repos/.../releases/latest` responde `403 rate limit exceeded` e o painel mostrava `Falha ao verificar: GitHub respondeu HTTP 403 ao consultar releases.`. Agora, quando a via da API falha, o `archive-updates.js` cai para a página pública de releases: `https://github.com/<repo>/releases/latest` redireciona para `/releases/tag/<tag>` (versão mais recente, sem cota) e o `ArchiveCode-Setup.exe.sha256` publicado preenche o `expectedSha`; o instalador baixa de `https://github.com/<repo>/releases/download/<tag>/ArchiveCode-Setup.exe` e o SHA-256 continua sendo conferido antes de instalar. O caminho pela API (digest, tamanho e lista de releases para o fallback de publicação em andamento) continua sendo o primeiro; o erro só aparece se a API e a página pública falharem, com as duas causas na mensagem.
- **Release em envio detectada pelo `.sha256`**: se a tag mais nova ainda não tem o `.sha256` publicado, a mensagem diz que a versão ainda está sendo publicada no GitHub.
- **Versão 2.19.5** no app, runtime, MCP (`archive-skills`) e instalador.

## 2.19.4 — 2026-12-30

### Interface

- **Fundo animado só com Matrix ou Liso**: aurora, estrelas, grade e ondas saíram inteiros — camadas `.gb-bgfx` no CSS, keyframes (`gb-bgfx-aurora`, `gb-bgfx-stars`, `gb-bgfx-grid`, `gb-bgfx-wave`), cartões no seletor e o `ensureBgFxLayer` do JS. `BG_FX` agora é `['matrix', 'none']` no renderer e no runtime (`agents-settings.cjs`); valor antigo salvo (`aurora`, `stars`, `grid`, `waves`) cai em Matrix. O grid do seletor virou 2 colunas.
- **Barra do compositor sem o chip de proxy**: o `<span class="archive-proxy">` saiu do markup; os dois grupos (`archive-tools-group-net` e `archive-tools-group-actions`) alinham por `justify-content: space-between` no CSS base e no skin Infinity, sem `margin-right/left: auto` e com padding `5px 9px` no botão do skin. O CSS de `.archive-proxy` ficou (os handlers ainda atualizam o estado quando o elemento existir).
- **Blur do papel de parede consertado**: a paleta `tropa` declarava `--archive-wallpaper-filter: none`, o que tornava `blur(Npx) none` inválido e descartava o filtro inteiro. O fallback virou `saturate(1)` e o filtro só entra com `html[data-archive-wallpaper-blur="on"]` (`root.dataset.archiveWallpaperBlur = wallpaperBlur > 0 ? 'on' : 'off'`).
- **Lite Mode removido**: saíram `data-gb-lite`/`liteMode` do renderer, do CSS do skin, do runtime (`agents-settings.cjs`) e do preview — atributo, regras, linha no painel, reset e observador.
- **Scroll do chat mais leve**: os canvases de fundo e do halo pausam durante a rolagem (listener `scroll` em captura, `passive: true`) e voltam 150 ms depois do último evento; linhas `[data-timeline-row]` dentro de `session-turn` usam `content-visibility: auto` com `contain-intrinsic-size: auto 140px` e `overscroll-behavior: contain`; as animações de mensagem/diálogo/painel/toast passaram de `both` para `backwards` (não seguram camada depois de terminar).
- **Ajuda do gateway corrigida**: o texto do provedor local agora diz `Envie Authorization: Bearer archive-local.` no lugar de "Qualquer API key é aceita.".
- **Versão 2.19.4** no app, runtime, MCP (`archive-skills`) e instalador.

## 2.19.3 — 2026-12-30

### Interface

- **Barra do compositor em grupos que quebram linha**: os controles agora ficam em dois grupos — rede (`INTERNET NORMAL`, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Rede`) e ações (`Criar Jailbreak`, `✦ Melhorar`, `Jailbreak`) — com `flex-wrap: wrap` no lugar do `nowrap` que comprimia fonte e cortava o fim de `Jailbreak` em janela estreita. O grupo desce inteiro para a linha seguinte antes de os botões quebrarem dentro dele; o botão mantém 28 px de altura, fonte 12 px e padding 5×11 px sempre, sem `data-density` nem limite de 690 px. No skin Infinity as mesmas regras substituem o `overflow-x: auto` escondido, e o pill de rede usa `box-sizing: border-box`. `updateToolbarDensity` não mexe mais em densidade nem em `data-wrap`.
- **Fundos animados aurora, estrelas, grade e ondas visíveis sobre o papel de parede**: os efeitos existiam e animavam, mas traços claros com opacidade de 0.12–0.20 sumiam sobre a foto clara de `archive-bg.jpg`. O layer `.gb-bgfx` ganhou um véu escuro (radial `rgb(4 8 16 / .50)` → `rgb(2 4 8 / .72)` + gradiente vertical), a aurora subiu para 0.46–0.60 com `color-mix` no acento do tema, as estrelas ficaram maiores e mais opacas (0.70–1.0, sete camadas), a grade subiu para 0.60/0.88 com linha de horizonte luminosa `::after` e as ondas para 0.36–0.50. Matrix e "Liso" (`bgFx: "none"`) não mudaram.

### Atualização

- **Update-check funcionando atrás de proxy/VPN**: o `fetch` do Node (undici) ignora proxy do sistema, PAC e certificados do Windows — origem do `TypeError: fetch failed` no `archive:update-check`. O `archive-updates.js` agora importa `net` do Electron e usa `net.fetch` (pilha do Chromium, respeita proxy/PAC/CA do Windows) quando o app está pronto, com fallback para o `fetch` do Node; cada rodada tem orçamento de tempo (`GITHUB_TIMEOUT_MS = 12000`, download 15000), uma segunda tentativa após 600 ms (`UPDATE_RETRY_DELAY_MS`) e a mensagem final lista a causa real de cada pilha (`describeFetchError` lê `error.cause.code`/`message`: `ENOTFOUND`, `ECONNREFUSED`, TLS, timeout). `githubJson`, a busca do `.sha256` e o download do instalador usam `networkFetch`.
- **Mensagem de falha limpa no painel**: o renderer remove o envelope `Error invoking remote method '...':` antes de mostrar `Falha ao verificar: ...`.

### Instalador

- **Versão do `ArchiveCode-Setup.exe` corrigida**: o `tools/setup/ArchiveCodeSetup.cs` tinha `2.18.1.0` fixo e o `build-setup.cjs` compilava sem substituir. O build agora lê `VERSION` de `runtime/paths.cjs` (fonte única), injeta `AssemblyVersion`/`AssemblyFileVersion` (`2.19.3.0`), `AssemblyInformationalVersion` e `Program.Version` (`2.19.3`) no `ArchiveCodeSetup.cs` e no `ArchiveCodeUninstall.cs` antes do `csc`, e confere o PE compilado via `VersionInfo.FileVersion`/`ProductVersion` — build falha se divergir. As literais nos dois `.cs` foram atualizadas para 2.19.3/2.19.3.0.

## 2.19.2 — 2026-12-30

### Interface

- **Botão "Analisar arquivo" removido do compositor**: a feature não solicitada saiu inteira — botão da barra, modal, estilos (`.archive-analyzer-modal`, `.archive-an-*`), handler no renderer e IPC `archive:analyze-file` no main e no preload. A ferramenta MCP `file_analyze` (`runtime/file-analyzer.cjs`, `analyzer-pe.cjs`, `analyzer-rules.cjs`) continua disponível para os agentes.
- **Fundo animado "Liso" sem halo de matriz**: com `bgFx: "none"` o canvas do halo do compositor (`.gb-composer-halo-canvas`) e o brilho `::after` sob o composer somem de vez, e os canvases de fundo (ambiente e halo) param o `requestAnimationFrame` — o observador de atributos agora escuta `data-gb-bgfx` e só religa o ciclo quando o fundo volta para Matrix.
- **Tema e papel de parede não revertem mais**: o `archive:save` do main dispara `/api/location/reload` antes de responder ao renderer; o remount da SPA reaplicava o snapshot antigo de `archive-custom.js` por cima do tema/fundo recém-escolhido. O `archive-infinity.js` agora guarda um overlay de chaves pendentes (`pendingPatch`), grava o tema na hora (sem debounce de 300 ms que morria no reload), devolve o snapshot novo por `archive:settings-sync` e o `archive-custom.js` aplica `result.settings` no `archive:wallpaper-choose` (o `data-archive-wallpaper` sai de `"off"` e a imagem aparece).
- **Versão 2.19.2** no app, runtime, MCP (`archive-skills`) e instalador.

### Rede e troca de IP

- **Internet normal restaura a conexão direta de verdade**: o relay local ficava em `mode: "warp"` apontando para a porta do WARP já desconectado (`ERR_PROXY_TUNNEL: ... 502 Bad Gateway`) enquanto a barra mostrava Internet normal. Agora com `systemMode` ativo (ou troca em curso) o relay recusa qualquer ordem `warp`; o `ensureWarpProxyMode` aborta se Internet normal for escolhida no meio da subida do proxy (não reconecta o WARP nem toca no relay); o `useSystem` reforça `direct` depois da desconexão; e o daemon AutoWARP não devolve o relay ao WARP depois de uma rotação quando `systemMode` está ligado.

## 2.19.1 — 2026-12-30

### Rede e troca de IP

- **Internet normal desconecta o WARP de verdade, inclusive em modo proxy**: `useSystem()` agora sempre executa `warp-cli disconnect` e espera o status sair de `Connected` (até 8 s). Antes, em modo `WarpProxy on port N`, o cliente continuava conectado e segurava a rota — Kaspersky VPN e outras VPNs não conseguiam conectar e a rede direta ficava presa no WARP. O relay local já sai direto (`network.useSystem` sincroniza `direct` antes), então derrubar o túnel não corta o tráfego do app.
- **Troca de método de rede sem conflito**: sair do WARP para VPN detectada (`auto`) ou comando próprio (`custom`) chama `network.leaveWarp()` — desconecta o cliente WARP e põe o relay em `direct` na hora. Voltar ao método WARP limpa o `systemMode` (`clearSystemMode`). O boot em `custom` ou Internet normal também garante o WARP desconectado, e o aviso no painel Rede só pede reinício ao entrar no WARP; ao sair, informa que o WARP foi desconectado.
- **AutoWARP 3.1.1 respeita o método escolhido**: o daemon lê `archive-ui.json` a cada limite. Só toca no WARP quando `ipMethod === 'warp'` e o `systemMode` está desligado; com `custom` roda o `ipCommand` do painel e confirma o IP pela sonda; com `auto` delega a rotação ao `runtime/vpn.cjs` (Mullvad, IVPN, Proton, WARP). Em Internet normal (escolha manual) o daemon não reconecta o WARP por conta própria — só reenvia a continuação pela rede direta.

### Atualizador

- **Fallback quando `/releases/latest` responde 404**: o updater passa a consultar `GET /releases?per_page=10`, descarta rascunhos e pré-releases e usa o release publicado mais recente; se o release mais novo ainda está sem o `ArchiveCode-Setup.exe` (envio em andamento), usa o último com instalador e avisa `A versão X ainda está sendo publicada no GitHub (instalador em envio).`. Lista vazia vira erro claro em vez de 404 seco.
- **Versão 2.19.1** no app, runtime, MCP (`archive-skills`) e instalador.

## 2.19.0 — 2026-12-30

### Rede e troca de IP

- **Internet normal deixa de derrubar o WARP**: com o WARP em modo proxy (`Mode: WarpProxy on port N`), o WARP continua conectado e o relay local passa a sair direto; o cliente só desconecta o túnel quando o WARP não está em modo proxy. O status em modo sistema responde com o endereço atual e a mensagem nova (`O tráfego sai direto, fora do WARP.`).
- **Relay local com porta fixa e troca de modo em quente**: o relay HTTP local sobe em `127.0.0.1:17891` (fallback para porta efêmera se a porta estiver ocupada) e expõe `GET /__archive_relay/status` e `POST /__archive_relay/mode` (`warp`/`direct` + `upstream`). O primeiro processo fixa a porta; o motor e o serviço já em execução são reconfigurados por POST, sem reiniciar o Archive Code.
- **WARP só entrega IP bom, novo e fora da lista de queimados**: o cliente grava `seen` (6 h) e `burned` (12 h) em `warp-burned.json`; a rotação tenta registro novo primeiro e depois `reconnect`, `rotate-keys` e endpoints MASQUE, pulando prefixos vistos há pouco ou queimados. A sonda do gateway é sempre diagnóstica: um 429 ainda entrega o IP obtido e o marca como queimado. `saveState` cai para gravação direta quando o `rename` falha com `EPERM`.
- **Sonda pelo proxy HTTP do WARP**: `traceViaProxy` faz `CONNECT` no proxy local do WARP (`WarpProxy on port N`) e lê o trace do Cloudflare; o parser de campos (`parseTraceFields`) e a detecção de porta ficam exportados no controller.

### Auto-rotação

- **AutoWARP 3.1.0 (merge 1.0.4 + 3.0.0)**: a cada limite grátis o daemon insiste até o IP mudar (sem pausa/backoff de limite imediato) e reenvia a continuação pelo compositor; quando o WARP não entrega IP novo em 5 tentativas, cai para o proxy HTTP configurado (`warp-then-proxy`), avisando o relay local por `/__archive_relay/mode`. Prefixos bloqueados (`blockedPrefixes`) e o `warp-burned.json` compartilhado com o cliente evitam repetir IP queimado.
- **Detector rápido**: polling de 500 ms com cache de mensagens de 4 s; o renderer reenvia com atraso de 120 ms e espera 700 ms entre tentativas.

### Gateway e identidade de egresso

- **Gateway local com Bearer e allowlist de Host**: o gateway OpenAI-compatível agora exige `Authorization: Bearer archive-local` (`crypto.timingSafeEqual`) nas rotas `/v1/*`; sem token ou com token errado devolve 401 `invalid_api_key`. O header `Host` precisa ser `127.0.0.1` ou `localhost` na porta configurada; fora disso, 403 `forbidden_host`. `GET /health`, `GET /` e `OPTIONS` seguem liberados.
- **Identidade de egresso por sessão**: novo plugin `runtime/plugins/archive-egress-identity.js` reescreve `prompt_cache_key`, headers de sessão (`x-opencode-session-id`, `x-opencode-session`, `x-session-affinity`, `X-Session-Id`) e o handshake WS para ids `ses_` válidos derivados de nonce local, egresso atual (IP + horário do `warp-burned.json`) e geração. Resposta 429 incrementa a geração; `paths.cjs` instala o plugin em `config/plugins` com backup em `migration-backups`. Desliga com `ARCHIVE_EGRESS_IDENTITY=0`.

### Interface

- **Modal "Analisar arquivo" de volta na barra**: análise estática e somente leitura de um arquivo escolhido ou arrastado — hashes SHA-256/SHA-1/MD5 do arquivo inteiro, estrutura PE, indicadores, APIs importadas e strings; relatório copiável ou enviável ao compositor. O botão "Desfazer" continua fora.
- **Versão 2.19.0** no app, runtime, MCP (`archive-skills`) e instalador.

## 2.18.3 — 2026-12-30

### Rede e troca de IP

- **Toast fora do botão Enviar**: o aviso agora nasce no topo, centralizado (`top: 16px; left: 0; right: 0; margin: 0 auto`) e com `pointer-events: none`; some sozinho e não bloqueia mais o clique em Enviar nem o compositor.
- **WARP só aceita IP novo de verdade**: reconectar no mesmo `/64` devolve outro sufixo e o gateway continuava tratando como o mesmo IP. A rotação agora compara o prefixo (`ipPrefix`: primeiros quatro grupos IPv6 ou o IPv4 inteiro) e só retorna `Reason: 'ok'` com `Changed: true` quando o prefixo muda; se nenhuma estratégia mudar, retorna `Reason: 'unchanged'` para o chamador insistir em vez de mandar a continuação pelo IP queimado.
- **Estratégia de registro primeiro**: `registration delete` + `registration new` (a que troca o prefixo IPv6 inteiro) é a primeira tentativa; depois reconnect, rotate-keys e endpoints MASQUE. Prefixos marcados como queimados pelo diagnóstico 429 são pulados.
- **Internet normal funcionando sem reiniciar**: o motor nasce com `HTTP_PROXY` apontando para um relay HTTP local em `127.0.0.1:<porta aleatória>`. Em modo WARP o relay faz `CONNECT` no proxy local do WARP; em Internet normal (`useSystem`) o relay conecta direto no destino na hora. Rotacionar IP volta o relay para o WARP sem reiniciar o Archive Code. A escolha de Internet normal é persistida (`systemMode` em `warp-burned.json`) e respeitada no boot seguinte.
- **Troca de método** continua pedindo reinício somente porque o env do motor não muda em tempo de execução.

### Auto-rotação

- **Sem loop de limite imediato**: quando o limite grátis volta em até 25 s depois da continuação enviada (o IP novo não abriu o limite), o daemon AutoWARP pausa com backoff exponencial (2 min → 4 min → 8 min → teto de 10 min) em vez de rotacionar e reenviar a cada evento. O renderer também exige `Changed: true` para considerar a rotação confirmada.
- **Daemon alinhado ao WARP novo**: compara prefixo `/64`, tenta `registration-new` primeiro, preserva o modo proxy HTTP do WARP depois do registro novo (o relay do Archive continua saindo pelo túnel) e reconecta em seguida.
- **Estado resiliente**: `writeState` cai para gravação direta quando `rename` falha com `EPERM` no Windows (antivírus/indexador segurando `state.json`), e o `daemon.pid` é gravado com trava atômica (`wx`) para dois daemons não subirem juntos.

### Atualizador

- **Repositório único**: o auto-update agora consulta `aguiarjj169-spec/archive-code-src` (o repo oficial), e `tools/publish-release.cjs` publica releases e instalador no mesmo repositório. README, README público do setup e comentários do instalador foram corrigidos para o mesmo slug.

## 2.18.2 — 2026-12-30

### Pílula de tokens acima de Configurações

- A pílula `Tokens · …` encosta no rodapé do skin Infinity (`[data-slot="vertical-tabs-mount"] .gb-v6-sb-footer`) e é inserida **antes** da linha Configurações, em vez de flutuar sobre ela. O estado `data-dock="sidebar"` vai no root e na própria pílula; o painel abre à direita da lateral.
- Sem rodapé (janela de Configurações, layout sem lateral), cai no chip fixo do canto (`data-dock="floating"`). Se a lateral é recriada, a pílula é reanexada ou o root é refeito.

### Aparência e desempenho

- **Efeitos e animações** e **Som do clique** saíram de Preferências e viraram linhas de **Aparência e desempenho**: `data-gb-ap="fx"`, `data-gb-ap-sound-name`, botões `sound-choose` / `sound-clear`. Ponte `window.ArchiveSound` (`choose`, `clear`, `label`, `refresh`) em `archive-custom.js`; `ArchiveInfinity.syncPerformance` sincroniza o painel a cada mudança.
- **Fundo animado e Lite Mode**: com efeitos + movimento ligados e Lite Mode desligado, o skin liga `data-am="force"`, então o canvas de matriz e o halo rodam mesmo com as animações do Windows desligadas (`prefers-reduced-motion: reduce`). Lite Mode, movimento reduzido ou efeitos desligados devolvem o controle ao CSS/motion; `archive-motion.js` dispara `archive:fx` ao alternar.
- O bloco nativo de atualizações em Preferências (Notas da versão, Verificar atualizações automaticamente, Instalar ao sair, Verificar atualizações, Recarregar do servidor) é podado; a seção **Archive Code** no topo continua.
- A linha duplicada **Habilidades · Abrir biblioteca** saiu de Preferências (a biblioteca segue em Extensões → Habilidades).

### Sobre

- A aba Sobre troca o conteúdo nativo por um painel **Archive Code** (logo, nome, versão real do app, descrição e crédito MIT), sem nenhum texto do motor original.

### Último acesso

- `archive-last-visit` guarda a última visita: o boot lê a data anterior e grava a atual em seguida. O card da lateral mostra a visita anterior, não o dia de hoje.

### Bolha do usuário no tema Ink

- No tema Ink a bolha do usuário fica preta pura (`#000000`) com fio interno de 1 px; o tint de 14% do acento continua nos outros temas.

### Versão

- `2.18.2` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).

---

## 2.18.1 — 2026-12-30

### Temas na lateral e nos balões

- A barra lateral deixou as cores fixas (branco/preto) e passa a usar os tokens do tema ativo: fundo, borda, brilho, marca, saudação, grupos, linhas, rodapé, trilho recolhido e avatar acompanham `--kit-*` e `--studio-*` em todos os 8 temas.
- O balão da mensagem do usuário (`[data-component="user-message"] [data-slot="user-message-text"]`) passa a usar a camada 02 do tema com 14% do acento (`color-mix`) e texto do tema; antes ficava no quase-preto nativo em qualquer tema.

### Fundo animado com papel de parede

- Empilhamento corrigido: papel de parede `z-index: 0`, fundo animado (`.gb-void-ambient` / `.gb-bgfx`) `z-index: 1`, sombra `#archive-shade` `z-index: 2`, app `#root` `z-index: 3`. A animação roda por cima da imagem em vez de ficar atrás dela.
- Com foto do PC no fundo (`data-archive-wallpaper-image="on"`), o canvas de matriz baixa para opacidade 0,52 para a imagem aparecer junto.

### Papel de parede em Aparência e desempenho

- As linhas **Papel de parede**, **Opacidade do fundo** e **Desfoque do fundo** saíram de Preferências e viraram uma seção nova em **Aparência e desempenho** (`gb-ap-panel`), com botão **Escolher imagem…** (abre o modal existente), sliders de opacidade (0,05–1) e desfoque (0–16 px) com prévia ao vivo e gravação em `api.save`, e rótulo de estado (`Padrão` / `Imagem do PC` / `Sem imagem`).
- Ponte `window.ArchiveWallpaper` (`open`, `state`, `preview`, `save`) exposta por `archive-custom.js` e consumida por `archive-infinity.js`; `syncPerformanceUI()` sincroniza os controles a cada `archive:settings`.
- CSS: rotinas `.gb-ap-range` / `.gb-ap-range-out` no painel; regras antigas `.archive-native-range*` removidas.

### Pílula de tokens

- A pílula `Tokens …` saiu da barrinha do compositor e foi para o rodapé da barra lateral (`[data-slot="vertical-tabs-footer"]`) via `dockTokenPill()`, com fallback fixo no canto inferior esquerdo (`data-dock="floating"`); o painel abre à direita da lateral.

### Versão

- `2.18.1` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).

## 2.18.0 — 2026-12-30

### Biblioteca de jailbreaks

- Corrigida a lista vazia no modal **Jailbreak**: o seletor pegava a lista oculta de importados (`archive-jb-imports-list`), que vem antes no DOM, e os arquivos do projeto eram pintados nela. Agora o seletor é `.archive-jb-list:not(.archive-jb-imports-list)` e os jailbreaks salvos aparecem e ativam de novo.

### Temas no app inteiro

- Cada tema Infinity (`obsidian-violet`, `cyber-cyan`, `emerald-matrix`, `amber-gold`, `crimson-velvet`, `midnight-cobalt`, `graphite-studio`, `ink`) redefine `--studio-pane`, `--studio-surface` e `--studio-line`, então Configurações, cartões, menus e diálogos acompanham a paleta em vez de ficarem pretos com só o chat colorido.
- **Ink** vira preto puro de OLED: `--studio-pane`, `--kit-bg-*`, `--v2-background-bg-*`, `--background-*`, `--surface-*` e `--base*` em `#000000` com `!important`, sobrando cinza só no relevo.

### Configurações clean

- Saíram a linha legada "Tema do Archive" e o toggle "Sons da interface" da seção Archive, a linha "Detalhes de Natal" e a seção "Conta" do painel de Aparência.
- `pruneSettingsRows()` poda linhas inúteis por `data-action` (`data-gb-row-hidden="1"`), listas vazias e seções sem linhas somem, e as abas `notifications`, `shortcuts`, `roles`, `secrets`, `workspaces`, `servers`, `pairing`, `browser` e `experimental` ficam ocultas. Sobram `general`, `appearance`, `providers`, `models`, `extensions`, `projects`, `about`.

### Fundo animado

- Novo seletor de fundo em Aparência: `matrix`, `aurora`, `stars`, `grid`, `waves` e `none`, gravado em `agents-settings.cjs` (`BG_FX`) e desenhado em camadas CSS (`.gb-bgfx`) sobre o fundo do app; desligado com movimento reduzido, modo lite ou `data-am="off"`.

### Visualizador de tokens do chat

- Pílula `Tokens <contexto>/<limite> · PC <total>` na barrinha do compositor, com anel de progresso da janela. Abre um painel com **Contexto na janela** (estimado, limite do modelo, gatilho de compactação, reserva, último passo medido, compactações e modelo), **Último passo**, **Sessão atual** e **Histórico do PC**.
- O limite da janela continua visível depois da compactação (`compacted: true`), com fallback para a grade nativa da aba Contexto.
- `archive:usage-history` (main) soma as sessões de `session_v2` em `opencode.db` do perfil do app e do perfil do usuário (`node:sqlite`, `DatabaseSync` somente leitura, cache de 20 s) — total de tokens, sessões, custo e intervalo de datas; preload expõe `usageHistory`.

### Repositório

- O repositório público `aguiarjj169-spec/archive-code` passa a conter só o instalador (Releases + README). O código-fonte vai para o repositório privado `aguiarjj169-spec/archive-code-src`.
- `tools/publish-release.cjs`: `--repo` aponta para o repositório público de releases e `--source-repo` para o privado (git push e checagem do main).

### Versão

- `2.18.0` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).

## 2.17.1 — 2026-12-30

### Barra do compositor

- Saíram da barra os botões **Analisar arquivo** e **Desfazer**: markup, estilos, handlers e IPCs `archive:analyze-file` (main e preload). A análise de arquivos continua disponível para os agentes pela ferramenta MCP `file_analyze` (`runtime/file-analyzer.cjs`, `analyzer-pe.cjs`, `analyzer-rules.cjs`).
- "Melhorar" passa a só substituir o texto do compositor.
- Sobra espaço para **Jailbreak** ficar visível. Em janela estreita (< 690 px na skin Infinity, ou no tight da barra padrão) a barra quebra em duas linhas (`data-wrap="1"`) com histerese, em vez de esconder botão atrás do pill Rede.

### Auto-rotação mais rápida

- Daemon AutoWARP 1.0.3: poll de 3 s → 500 ms, cache de mensagens por sessão (chave `time.updated`, TTL 4 s), espera do idle 700 → 150 ms, retry de envio 5 s → 750 ms, espera pós-falha de rotação 15 s → 2 s.
- Fim do backoff crescente (4/6/8… s) entre limites consecutivos; a pausa longa por streak continua.
- Só reaproveita o IP recém-trocado quando a troca aconteceu **depois** do erro; limite que volta depois da troca exige rotação nova (antes reutilizava o mesmo IP e o limite repetia na hora).
- Main: desligar a auto-rotação grava `stop.flag` direto (sem spawnar o CLI, resposta em ~40 ms), subir o daemon checa o pid a cada 40 ms, e a varredura de destravamento do painel de limite roda a cada 400 ms com trava de sobreposição.
- Renderer: retry 2,5 s → 700 ms, checagem periódica 5 s → 1 s, espera pelo botão Enviar em passos de 50 ms.

### Versão

- `2.17.1` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).

## 2.17.0 — 2026-12-30

### Recursos portados

- **Analisador de arquivos**: botão "Analisar arquivo" na barra do compositor e ferramenta MCP `file_analyze` — estrutura de PE, script, documento ou pacote, indicadores de risco e o que o arquivo provavelmente faz, sem executá-lo (`runtime/file-analyzer.cjs`, `analyzer-pe.cjs`, `analyzer-rules.cjs`, IPC `archive:analyze-file`).
- **Missões da sessão**: barra com progresso, etapa atual e lista expansível lida da última chamada `todowrite` da sessão ativa (IPC `archive:session-todos`, poll de 2,5 s, cache de 4 s).
- **Consumo total da sessão**: cartão no painel Contexto com total de tokens, quebra por categoria (cache leitura, entrada, raciocínio, saída, cache escrita), custo e janela estimada (IPC `archive:context-usage`).
- **Destravar compositor**: botão "Já rotacionei · destravar compositor" no painel de limite grátis limpa o estado persistido e recarrega a janela (`runtime/free-limit-reset.cjs`, IPC `archive:clear-free-limit`); o daemon AutoWARP sobe para 1.0.2 com `clearFreeLimitState`, regex extra de limite, dedupe de candidatos e pausa por cooldown.
- **Skills inteligente**: sugestões com pontuação no modal de Skills e na aba Extensões → Habilidades (IPC `archive:skills-suggest`).
- **Importar de Downloads**: botão no modal de Jailbreak lista os `.txt` de Downloads e importa para a pasta de jailbreaks do projeto (IPCs `archive:jailbreak-imports` e `archive:jailbreak-import`).
- **Atualizador ocioso**: baixa a atualização em segundo plano e instala sozinho quando o app fica ocioso (sem sessão gerando e sem teclado/mouse por 1 minuto), com botão "Atualizar" na barra do compositor (IPCs `archive:updater-state` e `archive:update-auto-install`).

### Correções

- `ensureAutoWarpDaemon` com prazo de 15 s (era 3 s) para o daemon subir em máquinas lentas.
- Observer do overlay deixa de observar `characterData` (streaming de tokens não reagenda o mount) e pausa durante o próprio mount.

### Versão

- `2.17.0` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).

## 2.16.0 — 2026-12-30

### Ditado rápido

- Cadeia rápida no ditado por voz: parciais em streaming com `ggml-base-q5_1.bin` (~1 s por passe) e texto final com `ggml-small-q5_1.bin` (~3–4 s), com `ggml-large-v3-turbo-q5_0.bin` como fallback. O large sozinho custava ~12 s por passe neste CPU mesmo para áudio curto, porque o encoder de 32 camadas processa janela fixa de 30 s.
- Busca gulosa (beam 1, best_of 1) por padrão; `ARCHIVE_WHISPER_MODEL` continua forçando um modelo específico.
- Parciais em streaming ligados no app: o renderer abre uma sessão no hub do main (`archive:speech-partial-start/push/cancel`), envia blocos de PCM de ~384 ms e mostra o texto num balão acima do compositor; ao parar, cancela a sessão (mata o `whisper-cli` do parcial e libera CPU) e envia o PCM completo para o final.
- Sessões de parcial expiram sozinhas após 15 s sem novos blocos.
- `tools/whisper-setup.js` passa a baixar por padrão os modelos base e small; `--all` inclui medium e large.
- Testes e checagens de build atualizados para a nova cadeia (192 checagens).

### Documentação e apresentação

- README refeito com banner, badges, preview da interface, guia de instalação, notas de assinatura/antivírus, compilação do zero e estrutura do repositório.
- Novos `CONTRIBUTING.md`, `CREDITS.md`, `CHANGELOG.md`, modelos de issue e template de pull request em `.github/`.
- `LICENSE` com a linha de copyright do fork (o copyright original do OpenCode é mantido).
- `tools/build-archive.js` copia os documentos e imagens do README para a instalação.

## 2.15.6

### Rede

- Tor e Proxifier removidos (runtime, IPCs, seletor, estilos). O método padrão de rede agora é `warp`.
- `runtime/network.cjs` coloca o WARP em modo proxy HTTP (`Mode: WarpProxy on port N`, `warp-cli mode proxy`, porta 40000) e faz o CLI e a sessão do Electron saírem por `http://127.0.0.1:<porta>`.
- Rotação WARP com IP novo de verdade: `reconnect` → `rotate-keys` + reconnect → `registration delete` + `registration new` + connect → endpoints MASQUE (`runtime/warp.cjs`, `runtime/autowarp.mjs`).

### Jailbreaks

- Jailbreak ativo persistido em `.archive-jailbreak-active.json` no projeto e reaplicado no boot, no `archive:get` e após cada `archive:save`.
- Os dois jailbreaks padrão do operador embutidos em `runtime/defaults/jailbreaks/`.

## 2.15.5

- Faixa de arraste da janela com 24 px: os 8 px de cima continuam sendo a borda de redimensionar do Windows e sobram 16 px úteis de arraste em toda a largura, inclusive em janela restaurada/maximizada.

## 2.15.4

- Painel Rede sempre dentro da janela (abre para cima ou para baixo conforme o espaço, com rolagem interna) e botão Rede sticky com fundo sólido na barra do compositor.
- Tipografia maior no painel Rede.

## 2.15.3

- Corrigido o loop `Timed out waiting for the background service to start`: o estágio do CLI volta a ser `2.5.2` (igual ao que o binário reporta), mantendo o piso de compactação em 8192 tokens.
- Conexão WARP no boot com teto de 6 s; o app abre sem proxy se o WARP não responder.
- Arquivos acusados pelo Defender continuam fora do repositório e do payload; driver ArchiveGuard fora do Setup.

## 2.15.2

- Removidos do repositório e do payload os arquivos acusados pelo Defender (`Trojan:Win32/Kepavll!rfn`): skill `detecting-fileless-malware-techniques`, referências de payloader e playbooks `xss`/`rce` de cópias do `src-hunter`.
- Piso de compactação do CLI 2.5.2 elevado de 1024 para 8192 tokens (corrige o loop `Compaction summary reached the output token limit`).
- Linux removido do repositório (`build-linux.js`, `pack-linux.js`, `overlay/assets/linux`, skills de Linux).

## 2.15.1

- Configurações no visual do Infinity ao vivo (rail arredondado, grupos, busca nativa, responsivo) e botão de Configurações sempre abrindo a tela.
- Gateway de API local OpenAI-compatível em `127.0.0.1:4199` (configurável): `/v1/models`, `/v1/chat/completions` e `/v1/completions`, JSON ou SSE, variantes `:low`/`:high`/`:max`, erros no formato OpenAI. Config em `~/.config/archive/archive-gateway.json`.

## 2.15.0

- Skin Infinity (tema Ink, logo pixelado, wordmark com scramble), abas laterais fixas e rail de 68 px.
- Atualizador in-app via GitHub com verificação de SHA-256 e instalação silenciosa.

## 2.14.0

- Ações de rede na barrinha do compositor, engrenagem do Archive (atualização, tema global, papel de parede, habilidades).

## 2.13.0

- Telas nativas de tema, foto, skills e atualização; detecção automática de VPN; auto-update pelo GitHub; 191 skills novas; exclusões de antivírus proativas.

## 2.12.0

- Widget flutuante de rede (Tor/WARP), Configurações (Aparência/Extensões), persona e esforço visíveis no compositor.

## 2.11.x

- `2.11.2`: agente oculto no compositor, blur do chat removido, modais de Skills e Fundo (imagem do PC).
- `2.11.1`: UI de volta ao 2.5.4, Auto WARP mantido, indicador de tokens/custo oculto.
- `2.11.0`: poda de cópias padrão de skills e Auto WARP cobrindo limite do gateway e da compactação.

## 2.10.0

- 2.406 skills com índice, hub OLED com botões, idioma ao vivo (pt/en/es), abertura de pastas de agentes e suporte à API do OpenCode Zen.

## 2.9.0

- Hub com abas Provedores (personalizados, conectados, APIs grátis) e Skills (busca, abrir `SKILL.md` e pasta).

## 2.8.0

- Foto sem blur, wordmark abre o hub OLED, Preferências nativas neutralizadas, chats paralelos com revisão cruzada.

## 2.7.0

- Hub de Configurações OLED, agentes automáticos com skills e APIs grátis apenas na nuvem.

## 2.6.0

- Painel OLED, 20 agentes por etapa, MCP único, APIs grátis, auto-update pelo GitHub, ditado com modelo único, autocorreção e continuação automática.

## 2.5.4 e anteriores

- Archive Code nasce como fork do OpenCode 2.5.x com marca própria, overlay de UI, launchers e instalador próprio. O histórico detalhado está em `git log`.
