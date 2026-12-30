# Archive Code 2.19.1

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e alguns extras: interface no skin fiel ao Infinity com logo e wordmark `Archive Code`, troca de IP (Cloudflare WARP em modo proxy local, detecção automática de VPN e comando próprio) com auto-rotação no limite grátis, ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks, modal **Analisar arquivo** e a barra clássica da UI 2.5.4 no compositor. O motor é o OpenCode (MIT, `LICENSE`); o resto é este build. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar

Baixe o `ArchiveCode-Setup.exe` no [release mais recente](https://github.com/aguiarjj169-spec/archive-code-src/releases) e dê duplo clique; se o SmartScreen avisar que o exe não é reconhecido, clique em **Mais informações** → **Executar assim mesmo**.

O instalador extrai em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria o atalho `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e instala o Cloudflare WARP se ele estiver faltando (pede UAC só para isso). Se houver um Archive Code aberto na pasta de destino, ele fecha antes de sobrescrever — ou passe `/wait-pid=<pid>` para esperar o app sair.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres.

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar |
| `/silent` | sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-warp` | não mexe com o WARP |
| `/no-launch` | não mostra o botão "Abrir Archive Code" |
| `/wait-pid=<pid>` | espera o processo indicado sair antes de extrair |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualizações.** Em **Preferências → Aparência → Atualização** o app consulta o último release no GitHub, baixa o `ArchiveCode-Setup.exe`, confere o SHA-256 e instala por cima (a verificação automática ao abrir pode ser desligada na mesma seção); alternativamente, rode o `ArchiveCode-Setup.exe` do release novo por cima.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## O que tem aqui dentro

- **Skin Infinity com marca Archive Code e barra única no compositor** (UI 2.5.4): tema Ink fiel ao Infinity, logo pixelado (o "A" em anel octogonal) e wordmark `Archive Code` com scramble na tela inicial; barra com estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Analisar arquivo`, `Melhorar` e `Jailbreak`; seletor nativo de variante/esforço visível; microfone ao lado de Enviar; sem hub OLED e sem indicador de uso de tokens/custo no cabeçalho. O seletor de agente lista só `master` — os 19 agentes de etapa são subagentes acionados por ele. **Analisar arquivo** abre um modal de análise estática e somente leitura (arrastar ou escolher): hashes do arquivo inteiro, estrutura PE, indicadores, APIs importadas e strings.
- **Configurações dentro das telas nativas**: Preferências → Aparência ganha tema (paleta do Archive — Padrão, Aurora, Nebulosa, Grade, Monocromático), papel de parede (foto do seu PC, opacidade e desfoque), efeitos e sons com **som de clique personalizado** (qualquer áudio do PC) e a seção Atualização; Extensões → Habilidades ganha a biblioteca completa de skills do Archive com busca e paginação, e o botão **Abrir pasta** segue a subaba ativa (habilidades, MCP ou plug-ins). Sem botão/modal próprio de configurações e sem desfoque sobre o fundo.
- **Menu enxuto e colar print limpo**: o menu ≡ mantém só `Recarregar`, `Reiniciar`, `Arquivo → Configurações` e `Ajuda → Exportar logs…`; print colado no compositor vira anexo direto, sem números no chat. O **Criar Jailbreak** usa a skill `jailbreak-creator-v12` v12.1: entrevista curta de 4 perguntas com padrões anunciados, apelido com que a persona chama você e nível de agressividade (0 leve a 3 brutal).
- **Rede (botão flutuante no canto da tela):** **detecção automática de VPN** — o painel identifica a VPN em uso (WARP, Mullvad, IVPN, Proton, Kaspersky VPN) e Rotacionar IP usa o método dela; também Cloudflare WARP em modo proxy local (`Mode: WarpProxy on port N`, o mesmo do Free do Infinity: o Archive põe o WARP nesse modo sozinho, conecta e usa `http://127.0.0.1:<porta>`), comando próprio e internet normal, com auto-rotação no limite grátis. A rede Tor foi removida.
- **Auto-update**: Preferências → Aparência → Atualização verifica o último release no GitHub, baixa o instalador com progresso, confere o SHA-256 e instala por cima (com aviso ao abrir quando há versão nova).
- **MCP único `archive-skills`** com 51 ferramentas: 33 nativas + 18 do CRACKER SKW v3 com prefixo `skw_` (`skw_crackear` é a porta de entrada). A biblioteca traz **2.586 skills** com índice em `runtime/defaults/skills-index.json` gerado no build. As skills padrão ficam só na instalação: a inicialização e o sync do projeto removem cópias integrais antigas de `~/.config/archive/skills` e `<projeto>/.opencode/skills`, mantendo skills próprias ou editadas, e o CLI não injeta todas as skills no system prompt.
- **20 agentes** em `runtime/defaults/agents`: `master` é a persona padrão e a única opção do seletor do compositor; os outros 19 agentes de etapa são `mode: subagent` (analisador, treze do fluxo de vídeo, cinco gerais), acionados pelo `master` via delegação ou em chats paralelos pela API local, todos passando pelo roteador de skills.
- **Provedores**: modal "Adicionar provedor customizado" (nome, URL, chave, modelo, detectar modelos e salvar). Sem catálogo de APIs grátis nem cadastro de chaves na nuvem.
- **Ditado offline rápido**: parciais em streaming com `ggml-base-q5_1.bin`, final com `ggml-small-q5_1.bin` (fallback `ggml-large-v3-turbo-q5_0.bin`); PCM mono 16 kHz, transcrição pelo `whisper.cpp` local e envio no Enviar durante a gravação. O áudio não sai do PC.
- **Troca de IP**: detecção automática da VPN em uso (WARP, Mullvad, IVPN, Proton; Kaspersky VPN é detectada mas a troca é manual no app) com rotação pelo método dela, WARP em modo proxy local (reconectar, rotate-keys, `registration delete`+`new` e endpoints MASQUE) ou comando próprio do operador; auto-rotação no limite grátis com continuação automática. Estado em `%USERPROFILE%\.config\archive\archive-auto-warp.json`. Nenhum driver de kernel próprio é instalado — o driver do WARP é o da Cloudflare.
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
