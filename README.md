# Archive Code

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e algumas coisas que o OpenCode não tem: troca de IP com Cloudflare WARP, rede Tor e comando próprio (auto-rotação no limite grátis), ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks e a barra clássica da UI 2.5.4 no compositor. O motor continua sendo o OpenCode (MIT, `LICENSE`); o resto é este repositório. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar no Windows

Baixe o `ArchiveCode-Setup.exe` no [release v2.14.0](https://github.com/aguiarjj169-spec/archive-code/releases/tag/v2.14.0) (uns 900 MB, com o payload embutido) e dê duplo clique. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**. Veja "Assinatura e falsos positivos" abaixo. Quem já está numa versão anterior atualiza pelo app: engrenagem **⚙** na barra do compositor → **Atualização** (o app avisa quando há versão nova no GitHub).

O instalador extrai tudo em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria os atalhos `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e confere o Cloudflare WARP: se estiver faltando, baixa o MSI oficial e pede UAC só para instalar em silêncio. Se tiver um Archive Code aberto na pasta de destino, ele fecha as instâncias antes de sobrescrever.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres. Administrador só é necessário para o WARP — o resto roda por usuário.

Opções de linha de comando, se precisar:

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar (padrão `%LOCALAPPDATA%\Programs\ArchiveOpencode`) |
| `/silent` | roda sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-warp` | não mexe com o Cloudflare WARP |
| `/no-launch` | esconde o botão "Abrir Archive Code" |
| `/wait-pid=<pid>` | espera o processo indicado (o app antigo) sair antes de extrair; mata depois de 20 s |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualizações.** Engrenagem **⚙** na barra do compositor → **Atualização**: verifica o último release no GitHub, baixa o `ArchiveCode-Setup.exe` com progresso, confere o SHA-256 publicado e instala por cima (o app fecha e reabre). A verificação automática ao abrir é desligável na mesma seção; `ARCHIVE_DISABLE_UPDATE=1` desativa tudo por ambiente.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também `%APPDATA%\ai.archive.desktop` e `%USERPROFILE%\.config\archive`).

## O que tem dentro

A interface é a da barra única do Archive Code 2.5.4 no compositor — sem o hub OLED e sem o indicador de uso de tokens/custo no cabeçalho. A barra traz o estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Melhorar`, `Desfazer`, `Jailbreak` (biblioteca do projeto) e a engrenagem **⚙** do Archive; o microfone fica ao lado de Enviar; o wordmark `ARCHIVE CODE` aparece na tela inicial. O seletor de agente (persona) e o de variante/esforço **nativos** do compositor ficam visíveis — sem duplicar nenhum dos dois. As Configurações de provedor ficam no modal "Adicionar provedor customizado" (nome, URL, chave e modelo; `Detectar modelos` e `Salvar`).

As configurações do Archive moram na engrenagem **⚙** da barra — nada é injetado nas telas nativas: **Atualização** (verifica o último release no GitHub, baixa com progresso, confere o SHA-256 e instala), **Tema do Archive** (paleta completa do app: remapeia fundo, textos, botões e destaques — `Padrão`, `Aurora`, `Nebulosa`, `Grade`, `Monocromático`), **papel de parede** (foto do PC em PNG/JPG/WEBP/GIF/BMP/AVIF até 30 MB, fundo padrão ou sem fundo, opacidade e desfoque só na foto) e **Habilidades** (a biblioteca completa de skills da instalação além das nativas: busca, abrir `SKILL.md` e pasta). As telas nativas de Preferências ficam transparentes sobre o papel de parede, sem painel arredondado nem blur; a lista de skills do app aparece só em **Extensões → Habilidades**.

O motor de runtime é o da linha 2.14.x. São **20 agentes** em `runtime/defaults/agents`: o seletor do compositor lista `master` (persona padrão) e os outros 19 agentes de etapa (`analisador`, treze do fluxo de vídeo — roteirista, pesquisador, diretor-criativo, storyboard, prompt-visual, gerador-imagens, animador, locutor, trilha-sonora, editor-video, legendas, renderizador, publicador — e cinco gerais: programador, designer-ui, redator, revisor, seguranca-re). Eles são escolhíveis à mão e continuam sendo acionados pela própria IA como subagentes quando a etapa pede. Todo agente e subagente é obrigado a passar pelo roteador de skills e carregar as skills da tarefa.

Tem **um MCP só**, o `archive-skills`, com 51 ferramentas: as 33 nativas (skills, memória do projeto, computer-use, scan de padrão) mais as 18 do CRACKER SKW v3 com prefixo `skw_`, sendo `skw_crackear` a porta de entrada. O `AGENTS.md` (boot v8) manda a IA consultar as skills em todo pedido, e a biblioteca traz **2.597 skills** em `runtime/defaults/skills`; o build gera `runtime/defaults/skills-index.json` (índice versionado por skill com nome, descrição, pasta e bytes; o texto só é lido do disco quando a skill é aberta). As skills padrão ficam só na instalação e são lidas pelo MCP: a inicialização e o sync do projeto podam cópias integrais deixadas por builds antigos em `~/.config/archive/skills` e `<projeto>/.opencode/skills`, preservando skills próprias ou editadas — assim o CLI não injeta mais as 2.406 skills no system prompt e não estoura o contexto. Os nomes antigos de MCP são limpos do config ao iniciar.

O **ditado** usa whisper.cpp com um modelo só, `ggml-large-v3-turbo-q5_0.bin`, grava PCM mono a 16 kHz pelo ScriptProcessor (2048 amostras), envia pelo IPC `archive:speech-transcribe` e insere o texto no compositor; clicar em Enviar durante a gravação termina de transcrever e envia em seguida.

A **troca de IP** tem duas partes: as ações **Rotacionar IP**, **Auto-rotação** e **Internet normal** ficam na **barrinha** do compositor; o botão flutuante **Rede** (canto inferior direito da tela) guarda só os métodos:

- **Rede Tor** (padrão) — usa o `tor.exe` do **Tor Browser** (detectado automaticamente ou escolhido no painel): sobe o processo com SOCKS/Control em `127.0.0.1`, rotaciona o circuito com `SIGNAL NEWNYM` e confirma o IP de saída em `check.torproject.org`. O painel abre o download oficial do Tor Browser e o botão **Regra Proxifier (só o Archive)** gera `proxifier-archive.ppx` no perfil: um proxy SOCKS5 `127.0.0.1:9050` com regra só para `ArchiveCode.exe`, `opencode-cli.exe` e `runtime\node.exe` (o resto do PC segue direto), abrindo o Proxifier se estiver instalado. Só o Archive Code sai pelo Tor. Nenhum driver é instalado pelo Archive Code neste método.
- **Detecção automática de VPN** — identifica a VPN em uso no sistema (adaptador + processo: Cloudflare WARP, Mullvad, IVPN, Proton e outras conhecidas) e **Rotacionar IP** usa o método dela (`warp-cli`, `mullvad reconnect`, `ivpn disconnect/connect`, reinício do app Proton). VPN desconhecida é nomeada no painel e rotaciona pelo comando próprio.
- **Cloudflare WARP** — reconectar, `rotate-keys` e endpoints MASQUE alternativos; IP novo confirmado pela sonda `cdn-cgi/trace`.
- **Comando próprio** — um comando do operador que troca o IP na ferramenta dele, com comando de restauração opcional.
- **Internet normal** — encerra Tor/WARP e volta à conexão do PC.

Com a **auto-rotação** ligada, quando aparece o limite grátis no chat (a resposta real do gateway `Free usage limit reached...`, o erro de compactação ou os avisos antigos em linhas `Error`/`Notice` desde a última mensagem do usuário), o app fecha o aviso, troca o IP pelo método escolhido e manda a IA continuar de onde parou. O estado fica em `%USERPROFILE%\.config\archive\archive-auto-warp.json`; o estado do Tor fica em `tor-state.json`/`tor-data` no perfil. O resto do runtime segue igual: computer-use completo no Windows (mouse, teclado, janelas, OCR, UI Automation e stream de tela em MJPEG) e jailbreaks em `jailbreaks\` do projeto, com `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` nos padrões.

## Assinatura e falsos positivos

O Archive Code **não instala nenhum driver de kernel próprio**: é tudo user-mode (Electron/Node/PowerShell) mais o cliente oficial da Cloudflare WARP, cujo driver já vem assinado pela Cloudflare. Um `.sys` assinado não se fabrica no build — assinatura de kernel exige certificado EV + atestação da Microsoft, e um driver desnecessário só aumentaria os alertas.

Os executáveis do release (`ArchiveCode-Setup.exe`, `ArchiveCode.exe`, `uninstall.exe`) saem **sem assinatura Authenticode** enquanto não houver certificado. Sem assinatura, o SmartScreen mostra o aviso padrão e alguns antivírus marcam falso positivo pela combinação instalador-grande + scripts de automação. O que já está feito contra isso:

- o payload do Setup exclui os arquivos de referência de skills que o antivírus do host bloqueia na leitura e, proativamente, as árvores `references/payloader` e playbooks `xss`/`rce` de pentest — a mesma regra vale para a cópia da instalação no build, então o Defender apita menos na máquina de quem desenvolve;
- na máquina do operador, `tools/defender-exclusion.ps1` (como Administrador) adiciona a pasta de instalação como exclusão do Defender — caminho oficial para silenciar falso positivo local sem mexer no instalador;
- o SHA-256 de cada release é publicado junto do instalador (`ArchiveCode-Setup.exe.sha256`);
- `tools/sign-release.ps1` assina os três executáveis com `signtool` quando um certificado está disponível (local, `Cert:\CurrentUser\My`, ou Azure Trusted Signing) e confere a assinatura no fim.

Para tirar o aviso de vez, o mantenedor precisa de um certificado de assinatura de código (Azure Trusted Signing é o caminho barato hoje) e rodar o script antes de publicar o release. Usuário que recebeu alerta pode conferir o SHA-256 do release e submeter o arquivo como falso positivo em https://www.microsoft.com/en-us/wdsi/filesubmission e pelo botão "Não é vírus" do VirusTotal.

Não há catálogo de APIs grátis, autocorreção de digitação nem continuação automática nesta build. A atualização é pelo app (engrenagem **⚙** → **Atualização**: consulta o release no GitHub, baixa com progresso, confere o SHA-256 e instala por cima) ou rodando o `ArchiveCode-Setup.exe` do release novo.


## Linux

O AppImage Linux continua no **release v2.5.4** e não foi mexido neste update. Para usar:

```bash
sha256sum -c ArchiveCode-linux-x86_64.AppImage.sha256
chmod +x ArchiveCode-linux-x86_64.AppImage
./ArchiveCode-linux-x86_64.AppImage
```

É o OpenCode Desktop 2.5.1 com o mod 2.5.4 (barra, WARP, jailbreaks, 140 skills e dois MCPs), sem updater. Precisa de FUSE 2; se faltar, `--appimage-extract` e depois `./squashfs-root/AppRun`. A versão Linux do ditado e o WARP via `warp-cli` do sistema continuam iguais aos do 2.5.4.

## Compilar do zero

No Windows, com Node 22+, .NET Framework 4.x e o `out` pristine do OpenCode 2.5.2 em `ARCHIVE_PRISTINE` (se não tiver, o build reaproveita o `out` já instalado):

```powershell
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out dist
```

O build Linux (AppImage 2.5.4) é feito no Windows com `node tools/build-linux.js` e `node tools/pack-linux.js`; as variáveis `ARCHIVE_LINUX_*` e os caminhos padrão estão comentados no topo dos dois scripts, e a saída vai para `dist\`. A validação dele é estática — nunca rodou em Linux de verdade aqui.

## Créditos

- Base: OpenCode 2.5.2 no Windows e OpenCode Desktop 2.5.1 no Linux (MIT).
- Ditado: whisper.cpp `b5907` (MIT) e os pesos do Whisper da OpenAI.
- Skills de terceiros: CRACKER SKW v3 (by skw v3), Thox UI 2.3 e o pacote de design & motion, com os originais em `runtime\defaults\skills`.
- Runtime, overlay, Auto WARP, stream de tela, build Linux e instalador: este repositório.
