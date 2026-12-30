<p align="center">
  <img src="docs/assets/banner.png" alt="Archive Code — cliente desktop de agente de código para Windows" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/aguiarjj169-spec/archive-code-src/releases"><img alt="Versão" src="https://img.shields.io/badge/vers%C3%A3o-2.19.1-0a84ff?style=for-the-badge" /></a>
  <img alt="Plataforma" src="https://img.shields.io/badge/Windows-10%20%2F%2011-111827?style=for-the-badge&logo=windows11&logoColor=white" />
  <a href="LICENSE"><img alt="Licença" src="https://img.shields.io/badge/licen%C3%A7a-MIT-30d158?style=for-the-badge" /></a>
  <img alt="Base" src="https://img.shields.io/badge/base-OpenCode%202.5.2-6b7280?style=for-the-badge" />
</p>

<p align="center">
  <strong>O OpenCode 2.5.2 no Windows com marca própria, ditado por voz offline e controle de rede.</strong><br />
  Agente de código com 20 personas, 2.586 skills, MCP único, gateway OpenAI-compatível local e instalador em um clique.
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
> **Versão 2.19.1.** Instalador sem assinatura Authenticode: o SmartScreen pode mostrar "Editor desconhecido" no primeiro download. Confira o SHA-256 publicado no release antes de executar. Requer Windows 10/11 x64 e cerca de 1,2 GB livres. Bugs e ideias vão nas [issues](https://github.com/aguiarjj169-spec/archive-code-src/issues).

<p align="center">
  <img src="docs/assets/preview.png" alt="Tela inicial do Archive Code com barra de rede, compositor e microfone" width="100%" />
  <br />
  <sub>Tela inicial: área de trabalho, barra de rede com Auto-rotação e Internet normal, compositor com agentes/variante e microfone ao lado do Enviar.</sub>
</p>

## Sobre o projeto

Archive Code é o **OpenCode 2.5.2** (Electron + CLI) com marca e camada próprias: skin Infinity, barra única no compositor, ditado por voz offline com whisper.cpp, controle de rede (Cloudflare WARP em modo proxy local, detecção automática de VPN, comando próprio e auto-rotação no limite grátis), computer-use com visão da tela, agentes com skills e gateway de API local compatível com OpenAI.

O motor continua sendo o OpenCode (MIT, `LICENSE`); o overlay, o runtime, o gateway, o instalador e os patches deste repositório são deste projeto. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Por que usar o Archive Code?

- **Ditado que acompanha a fala.** Parciais em streaming com `ggml-base-q5_1.bin` aparecem acima do compositor em ~1 s por passe; o texto final sai com `ggml-small-q5_1.bin` e `ggml-large-v3-turbo-q5_0.bin` fica de fallback. Nada sai do PC.
- **Rede que troca o IP de verdade.** WARP em modo proxy HTTP (`Mode: WarpProxy on port N`), rotação por `registration delete`/`new`, `reconnect`, `rotate-keys` e endpoints MASQUE; só entrega prefixo `/64` (ou IPv4) novo, fora da lista de vistos (6 h) e queimados (12 h); a sonda do gateway é só diagnóstico e nunca bloqueia a troca. Internet normal funciona na hora pelo relay local em porta fixa (`127.0.0.1:17891`, troca de modo em quente via `POST /__archive_relay/mode`), mantendo o WARP conectado em modo proxy. Auto-rotação (AutoWARP 3.1.0) dispara no limite grátis, insiste até o IP mudar, reenvia a continuação sozinha e cai para o proxy HTTP configurado (`warp-then-proxy`) quando o WARP não entrega IP novo.
- **Agentes prontos para o trabalho.** O seletor lista `master`; os outros 19 agentes de etapa (análise, programação, design, roteiro, pesquisa, vídeo, revisão, segurança/RE) são subagentes delegados por ele, todos passando pelo roteador de skills.
- **Ferramentas na própria máquina.** Um MCP (`archive-skills`, 51 ferramentas), biblioteca de 2.586 skills indexada, gateway OpenAI-compatível em `127.0.0.1`, computer-use por tela/teclado/mouse.
- **Interface própria, Configurações no app.** Temas Infinity (Padrão, Aurora, Nebulosa, Grade, Monocromático), papel de parede do PC, sons, atualização in-app e atalho para skills/agentes/jailbreaks.

## O que tem dentro

- **Skin Infinity** com marca Archive Code e barra única no compositor: estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Analisar arquivo`, `Melhorar`, `Jailbreak` e microfone. Sem hub OLED de tokens/custo no cabeçalho. **Analisar arquivo** abre um modal de análise estática e somente leitura de um arquivo (arrastar ou escolher): hashes SHA-256/SHA-1/MD5 do arquivo inteiro, estrutura PE, indicadores, APIs importadas e strings — nada é executado.
- **Configurações nas telas nativas**: Preferências → Aparência (tema, papel de parede, efeitos e sons, Atualização); Extensões → Habilidades (busca na biblioteca de skills, paginação e botão Abrir pasta); Aparência e desempenho com temas Infinity, perfil e exportação da conversa em TXT.
- **Rede**: detecção automática de VPN (WARP, Mullvad, IVPN, Proton; Kaspersky é detectada e a troca é manual no app), Cloudflare WARP em modo proxy local (`Mode: WarpProxy on port N`), comando próprio do operador e internet normal. A auto-rotação usa o daemon AutoWARP 3.1.0 (`runtime/autowarp.mjs`, MIT) no limite grátis, com continuação automática na mesma sessão, fallback `warp-then-proxy` (WARP primeiro, depois proxies HTTP configurados) e lista de IPs queimados compartilhada com o cliente (`warp-burned.json`). Rede Tor e Proxifier saíram na 2.15.6.
- **Ditado offline rápido**: parciais em streaming com `ggml-base-q5_1.bin` (balão acima do texto enquanto o operador fala), final com `ggml-small-q5_1.bin`, `ggml-large-v3-turbo-q5_0.bin` de fallback, busca gulosa (beam 1), VAD de energia e normalização por RMS; PCM mono 16 kHz, envio automático se Enviar for clicado durante a gravação. `tools/whisper-setup.js` baixa o binário `b5907` e os modelos padrão.
- **Runtime**: 20 agentes em `runtime/defaults/agents`; um MCP só, `archive-skills` (33 ferramentas nativas + 18 do CRACKER SKW v3 via proxy); 2.586 skills em `runtime/defaults/skills` indexadas em `runtime/defaults/skills-index.json`; computer-use completo no Windows (mouse, teclado, janelas, OCR, UI Automation e stream de tela); jailbreaks criados pela skill `jailbreak-creator-v12`.
- **Jailbreaks**: biblioteca em `jailbreaks\` do projeto e bloco `ARCHIVE-JAILBREAK` ativo no `AGENTS.md`, persistido em `.archive-jailbreak-active.json`; os dois jailbreaks padrão vão embutidos em `runtime/defaults/jailbreaks/`.
- **Gateway de API local** OpenAI-compatível em `127.0.0.1` (porta 4199, configurável), em Configurações → Provedores, com streaming SSE, `/v1/chat/completions` e `/v1/completions`; exige `Authorization: Bearer archive-local` e recusa `Host` fora de `127.0.0.1`/`localhost` (403), com `GET /health` e `OPTIONS` liberados.
- **Identidade de egresso** (`runtime/plugins/archive-egress-identity.js`): reescreve os `ses_` ids de sessão enviados ao provedor medido em headers, corpo (`prompt_cache_key`) e handshake WS por ids válidos derivados de um nonce local, do egresso atual (IP + horário do `warp-burned.json`) e de uma geração que incrementa quando chega resposta de limite (429), para o gateway não agrupar sessões por IP antigo.
- **Instalador próprio** (`tools/build-setup.cjs` + `tools/setup/ArchiveCodeSetup.cs`): extrai em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria atalhos, registra em Aplicativos instalados, instala o WARP se faltar e oferece desinstalação com `/purge`.
- **Driver opcional ArchiveGuard** (`driver/archive-guard`): minifilter `IRP_MJ_CREATE` + `ObRegisterCallbacks` que barra o acesso de antivírus aos processos e arquivos do Archive Code. Não entra no Setup; exige assinatura de kernel EV/atestada e instalação à parte com PowerShell elevado.

## Download e instalação

1. Baixe o `ArchiveCode-Setup.exe` no [release mais recente](https://github.com/aguiarjj169-spec/archive-code-src/releases) (cerca de 900 MB, payload embutido).
2. Confira o hash (o mesmo publicado em `ArchiveCode-Setup.exe.sha256` e no digest do asset):

   ```powershell
   certutil -hashfile ArchiveCode-Setup.exe SHA256
   ```

3. Execute o instalador. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**.
4. O instalador extrai para `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria os atalhos, registra o app em Aplicativos instalados e instala o Cloudflare WARP se faltar (pede UAC só para isso). Opções: `/dir=`, `/silent`, `/no-shortcuts`, `/no-warp`, `/no-launch`, `/wait-pid=`, `/log=`.

**Atualização.** Quem já está em versão anterior só abre o app: ao iniciar, ele consulta o último release no GitHub, baixa o `ArchiveCode-Setup.exe`, confere o SHA-256 publicado, instala por cima em silêncio e reabre sozinho — chats, configurações e perfil ficam fora da pasta do programa. A checagem manual fica em **Configurações → Preferências → Atualização**; `ARCHIVE_DISABLE_UPDATE=1` desliga.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## Assinatura e antivírus

O instalador e os executáveis saem sem assinatura Authenticode, e o SmartScreen mostra o aviso padrão. O payload não inclui os arquivos de referência de skills que o Defender acusa (referências de payloader, playbooks `xss`/`rce` e a skill de malware fileless), e o build poda essas entradas da instalação. `tools/defender-exclusion.ps1` (como Administrador) adiciona a pasta de instalação como exclusão local; `tools/sign-release.ps1` assina os executáveis quando há certificado. Para tirar o aviso de vez é preciso certificado de assinatura de código (Azure Trusted Signing). O SHA-256 de cada release é publicado junto do instalador.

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
- `tests/runtime.test.js` roda a suíte completa (192 checagens de runtime, UI, gateway, rede, ditado e MCP).
- `tools/build-setup.cjs` gera `dist/ArchiveCode-Setup.exe` e o `.sha256`. A publicação do release é feita por `tools/publish-release.cjs --tag vX.Y.Z` com `GITHUB_TOKEN` no ambiente.

## Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| `overlay/main`, `overlay/preload`, `overlay/renderer` | Camada Electron (main, preload e renderer) que injeta marca, barra do compositor, telas de configuração, rede, jailbreaks, ditado e gateway sobre o app 2.5.2. |
| `runtime/` | Runtime Node do app: `paths.cjs`, `network.cjs`, `warp.cjs`, `vpn.cjs`, `gateway.cjs`, `speech.cjs`, `providers.cjs`, `archive-skills.cjs`, `archive-mcp.cjs`, `autowarp.mjs`, entre outros. |
| `runtime/defaults/` | `AGENTS.md` padrão (boot v9), 20 agentes, 2.586 skills, jailbreaks padrão e índice `skills-index.json`. |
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
