# Archive Code 2.20.0

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e alguns extras: interface no skin fiel ao Infinity com logo e wordmark `Archive Code`, VPN universal (método `auto`: detecta e rotaciona a VPN que você já usa — Windscribe, Proton, Mullvad, IVPN, WARP; Kaspersky detectada com troca manual; comando próprio como saída) com auto-rotação no limite grátis, ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks e a barra clássica da UI 2.5.4 no compositor. O motor é o OpenCode (MIT, `LICENSE`); o resto é este build. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar

Baixe o `ArchiveCode-Setup.exe` no [release mais recente](https://github.com/aguiarjj169-spec/archive-code-src/releases) e dê duplo clique; se o SmartScreen avisar que o exe não é reconhecido, clique em **Mais informações** → **Executar assim mesmo**.

O instalador extrai em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria o atalho `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e não instala VPN nenhuma: você instala a que quiser e configura no painel Rede. Se houver um Archive Code aberto na pasta de destino, ele fecha antes de sobrescrever — ou passe `/wait-pid=<pid>` para esperar o app sair.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres.

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar |
| `/silent` | sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-launch` | não mostra o botão "Abrir Archive Code" |
| `/wait-pid=<pid>` | espera o processo indicado sair antes de extrair |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualizações.** Em **Preferências → Aparência → Atualização** o app consulta o último release no GitHub, baixa o `ArchiveCode-Setup.exe`, confere o SHA-256 e instala por cima (a verificação automática ao abrir pode ser desligada na mesma seção); alternativamente, rode o `ArchiveCode-Setup.exe` do release novo por cima.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## O que tem aqui dentro

- **Skin Infinity com marca Archive Code e barra única no compositor** (UI 2.5.4): tema Ink fiel ao Infinity, logo pixelado (o "A" em anel octogonal) e wordmark `Archive Code` com scramble na tela inicial; barra com estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Melhorar` e `Jailbreak`; seletor nativo de variante/esforço visível; microfone ao lado de Enviar; sem hub OLED e sem indicador de uso de tokens/custo no cabeçalho. O seletor de agente lista só `master` — os 22 agentes de etapa são subagentes acionados por ele.
- **Configurações dentro das telas nativas**: Preferências → Aparência ganha tema (paleta do Archive — Padrão, Aurora, Nebulosa, Grade, Monocromático), papel de parede (foto do seu PC, opacidade e desfoque), efeitos e sons com **som de clique personalizado** (qualquer áudio do PC) e a seção Atualização; Extensões → Habilidades ganha a biblioteca completa de skills do Archive com busca e paginação, e o botão **Abrir pasta** segue a subaba ativa (habilidades, MCP ou plug-ins). Sem botão/modal próprio de configurações e sem desfoque sobre o fundo.
- **Menu enxuto e colar print limpo**: o menu ≡ mantém só `Recarregar`, `Reiniciar`, `Arquivo → Configurações` e `Ajuda → Exportar logs…`; print colado no compositor vira anexo direto, sem números no chat. O **Criar Jailbreak** usa a skill `jailbreak-creator-v12` v12.1: entrevista curta de 4 perguntas com padrões anunciados, apelido com que a persona chama você e nível de agressividade (0 leve a 3 brutal).
- **Rede (botão flutuante no canto da tela):** **VPN universal** — o método padrão é `auto`: o painel detecta a VPN que você já usa (Windscribe, Proton, Mullvad, IVPN, WARP; Kaspersky é detectada e a troca é manual) e Rotacionar IP usa o método dela; Cloudflare WARP aparece como opção (modo proxy local `Mode: WarpProxy on port N`, o Archive põe o WARP nesse modo sozinho, conecta e usa `http://127.0.0.1:<porta>`), comando próprio e internet normal, com auto-rotação no limite grátis. Sem VPN detectada e sem WARP instalado, cai no comando próprio. A rede Tor foi removida. GUIA no README do repositório: "VPN universal — passo a passo".
- **Auto-update**: Preferências → Aparência → Atualização verifica o último release no GitHub, baixa o instalador com progresso, confere o SHA-256 e instala por cima (com aviso ao abrir quando há versão nova).
- **MCP único `archive-skills`** com 54 ferramentas: 36 nativas + 18 do CRACKER SKW v3 com prefixo `skw_` (`skw_crackear` é a porta de entrada), incluindo `free_status` e `free_rotate` para a rotação de provedores free. A biblioteca traz **5.010 skills** com índice em `runtime/defaults/skills-index.json` gerado no build. As skills padrão ficam só na instalação: a inicialização e o sync do projeto removem cópias integrais antigas de `~/.config/archive/skills` e `<projeto>/.opencode/skills`, mantendo skills próprias ou editadas, e o CLI não injeta todas as skills no system prompt.
- **23 agentes** em `runtime/defaults/agents`: `master` é a persona padrão e a única opção do seletor do compositor; os outros 22 agentes de etapa são `mode: subagent` (analisador, treze do fluxo de vídeo, oito gerais: programador, designer-ui, redator, revisor, seguranca-re, devops, qa-testes, documentador), acionados pelo `master` via delegação ou em chats paralelos pela API local, todos passando pelo roteador de skills.
- **Provedores**: catálogo de APIs grátis na nuvem (Google AI Studio, Groq, OpenRouter, Cloudflare Workers AI, Cohere, SambaNova, NVIDIA NIM, Z.ai, BigModel, ModelScope, AionLabs, Pollinations, trials Alibaba/Scaleway/Cerebras/Novita/AIHubMix) com link de signup, além de provedor customizado. Quando o provedor conectado devolve 429/limite grátis, o gateway local (127.0.0.1:4199) tenta rotas keyless em rodízio — Kilo Auto Free, OVHcloud AI Endpoints e Pollinations — cada rota que toma limite entra em descanso e o estado fica em `free-router-state.json`; todas em descanso, espera o menor cooldown antes de devolver erro.
- **Queima de tokens reduzida**: o perfil nasce com `tool_output` (`max_lines: 400`, `max_bytes: 16384`; padrão do motor é 2000/51200) e `compaction` (`buffer: "30%"`), só quando a chave ainda não existe no `opencode.json` — escolha do operador vence.
- **Ditado offline rápido**: parciais em streaming com `ggml-base-q5_1.bin`, final com `ggml-small-q5_1.bin` (fallback `ggml-large-v3-turbo-q5_0.bin`); PCM mono 16 kHz, transcrição pelo `whisper.cpp` local e envio no Enviar durante a gravação. O áudio não sai do PC.
- **Troca de IP**: método `auto` (padrão) detecta e rotaciona a VPN em uso — Windscribe (`windscribe-cli.exe ip rotate`, fallback `disconnect`+`connect best`), Proton (restart do launcher/cliente), Mullvad/IVPN (CLI), WARP (proxy local: reconnect, rotate-keys, `registration new` e endpoints MASQUE; o registro nunca é apagado, então o cliente não desloga) e Kaspersky (detectada, troca manual); comando próprio do operador como saída. Auto-rotação no limite grátis com continuação automática. Estado em `%USERPROFILE%\.config\archive\archive-auto-warp.json`. Nenhum driver de kernel próprio é instalado — o driver do WARP é o da Cloudflare.
- **Computer-use** (mouse, teclado, janelas, OCR, UI Automation, stream de tela) e **jailbreaks** em `jailbreaks\` do projeto, criados pela skill `jailbreak-creator-v12` (a pasta já nasce com os jailbreaks padrão do operador; o jailbreak ativo fica verde até você desativar).
- Instalação nova começa sem provedor e sem projeto padrão; você conecta o que quiser.
- **Atualizações**: pelo app em Preferências → Aparência → Atualização (baixa do GitHub, confere SHA-256 e instala), ou rodando o `ArchiveCode-Setup.exe` novo por cima.


## Pastas

```
runtime/      motor do mod (MCP, WARP, ditado, computer-use, skills e jailbreak-creator v12, whisper + modelo)
electron/     ArchiveCode.exe e o opencode-cli.exe do motor (porta 3088)
shortcuts/    atalhos e ícones
```

Perfil em `%APPDATA%\ai.archive.desktop`; config em `%USERPROFILE%\.config\archive`.
