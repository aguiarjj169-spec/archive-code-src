# Archive Code

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e extras: troca de IP (Cloudflare WARP em modo proxy local, comando próprio) com auto-rotação no limite grátis, ditado por voz offline, computer-use com visão da tela, agentes com skills, jailbreaks, gateway de API local compatível com OpenAI e a barra da UI 2.5.4 no compositor. O motor continua sendo o OpenCode (MIT, `LICENSE`); o resto é este repositório. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar no Windows

Baixe o `ArchiveCode-Setup.exe` no [release v2.15.6](https://github.com/aguiarjj169-spec/archive-code/releases/tag/v2.15.6) (uns 900 MB, com o payload embutido) e dê duplo clique. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**. Quem já está numa versão anterior só abre o app: ao iniciar, ele consulta o último release, baixa o `ArchiveCode-Setup.exe`, confere o SHA-256 publicado, instala por cima em silêncio e reabre sozinho — chats, configurações e perfil ficam fora da pasta do programa. A checagem manual fica em **Configurações → Preferências** (seção Archive).

O instalador extrai em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria os atalhos, registra o app em Aplicativos instalados e instala o Cloudflare WARP se faltar (pede UAC só para isso). Precisa de Windows 10/11 x64 e uns 1,2 GB livres. Opções: `/dir=`, `/silent`, `/no-shortcuts`, `/no-warp`, `/no-launch`, `/wait-pid=`, `/log=`.

**Atualizar / desinstalar.** A atualização também roda manualmente em **Configurações → Preferências** (seção Archive); `ARCHIVE_DISABLE_UPDATE=1` desliga. Para desinstalar: Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## O que tem dentro

- **Skin Infinity** com marca Archive Code e barra única no compositor: estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Melhorar`, `Desfazer`, `Jailbreak` e microfone. O seletor de agente lista só `master`; os 19 agentes de etapa são subagentes.
- **Configurações nas telas nativas**: Preferências → Aparência (tema, papel de parede, efeitos e sons, Atualização); Extensões → Habilidades (busca na biblioteca de skills e botão Abrir pasta); **Aparência e desempenho** com temas Infinity, perfil e exportação da conversa em TXT.
- **Rede**: detecção automática de VPN, Cloudflare WARP em modo proxy local (`Mode: WarpProxy on port N`, o mesmo do Free do Infinity: o Archive põe o WARP nesse modo sozinho, com `connect` automático e rotação por reconnect, `tunnel rotate-keys`, `registration delete`+`new` e endpoints MASQUE), comando próprio e internet normal. A auto-rotação usa o daemon AutoWARP (`runtime/autowarp.mjs`, MIT) no limite grátis, com continuação automática na mesma sessão.
- **Runtime**: 20 agentes em `runtime/defaults/agents`; um MCP só, `archive-skills` (33 ferramentas nativas + 18 do CRACKER SKW v3); 2.586 skills em `runtime/defaults/skills` indexadas em `runtime/defaults/skills-index.json`; computer-use completo no Windows; jailbreaks criados pela skill `jailbreak-creator-v12`.
- **Ditado offline rápido** com whisper.cpp: parciais em streaming com `ggml-base-q5_1.bin` (texto ao vivo acima do compositor), final com `ggml-small-q5_1.bin` e `ggml-large-v3-turbo-q5_0.bin` de fallback; o áudio não sai do PC.
- **Gateway de API local** OpenAI-compatível em `127.0.0.1` (porta 4199, configurável), em Configurações → Provedores.

## Assinatura e antivírus

O instalador e os executáveis saem sem assinatura Authenticode, e o SmartScreen mostra o aviso padrão. O payload não inclui os arquivos de referência de skills que o Defender acusa (referências de payloader, playbooks `xss`/`rce` e a skill de malware fileless), e o build poda essas entradas da instalação. `tools/defender-exclusion.ps1` (como Administrador) adiciona a pasta de instalação como exclusão local; `tools/sign-release.ps1` assina os executáveis quando há certificado. Para tirar o aviso de vez é preciso certificado de assinatura de código (Azure Trusted Signing). O SHA-256 de cada release é publicado junto do instalador.

Em `driver/archive-guard` fica o driver de kernel opcional ArchiveGuard (minifilter `IRP_MJ_CREATE` + `ObRegisterCallbacks`) que barra o acesso dos antivírus aos processos e arquivos do Archive Code. Ele não entra no Setup: exige assinatura de kernel EV/atestada para carregar com Secure Boot e é instalado à parte por `install.ps1` com PowerShell elevado.

## Compilar do zero

No Windows, com Node 22+, .NET Framework 4.x e o `out` pristine do OpenCode 2.5.2 em `ARCHIVE_PRISTINE` (se não tiver, o build reaproveita o `out` já instalado):

```powershell
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out dist
```

## Créditos

- Base: OpenCode 2.5.2 (MIT).
- Ditado: whisper.cpp `b5907` (MIT) e os pesos do Whisper da OpenAI.
- Skills de terceiros: CRACKER SKW v3, Thox UI 2.3 e o pacote de design & motion, com os originais em `runtime\defaults\skills`.
- AutoWARP: `ckfranckk/autowarp` (MIT), incluído em `runtime/autowarp.mjs` com a licença em `runtime/autowarp.LICENSE`.
- Runtime, overlay, Auto WARP, stream de tela, patch de compactação do CLI e instalador: este repositório.
