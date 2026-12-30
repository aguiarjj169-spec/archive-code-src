# Créditos e licenças de terceiros

O Archive Code é construído sobre software aberto de terceiros. Os originais e as licenças ficam preservados no repositório e/ou na instalação.

## Base

- **OpenCode 2.5.2** — cliente desktop (Electron) e CLI, base do motor, do gateway de modelos e do servidor de sessão.
  Copyright (c) 2025 opencode · Licença MIT (texto em [`LICENSE`](LICENSE)).
  Este repositório adiciona marca, overlay de UI, runtime próprio, instalador e correções sem alterar a titularidade do código original.

## Ditado por voz

- **whisper.cpp `b5907`** — motor de transcrição local (`whisper-cli.exe`, DLLs e bibliotecas), de ggml-org/whisper.cpp, licença MIT. Binários para Windows x64 obtidos do release oficial `b5907`.
- **Modelos Whisper (ggml)** — pesos convertidos de OpenAI Whisper (MIT), publicados em `ggerganov/whisper.cpp` (Hugging Face). O ditado padrão baixa `ggml-base-q5_1.bin` (parciais) e `ggml-small-q5_1.bin` (final); `ggml-large-v3-turbo-q5_0.bin` é o fallback opcional.

## Skills e MCP

- **CRACKER SKW v3** — pacote de ferramentas e skills (prefixo `skw_`), mantido em `runtime/skw-cracker` e nas skills correspondentes de `runtime/defaults/skills`.
- **Thox UI 2.3** — skills de UI nativa (C++, C#, Rust, layout e motion) em `runtime/defaults/skills/thox-ui*`.
- **Pacote de design & motion** — `frontend-design`, `design-taste`, `unslop`, `impeccable`, `design-system`, `color-expert`, `motion-design`, `ui-animation`, `gsap`, `framer-motion`, `webgl-3d`, `canvas-design`, `animated-components`, entre outras, com os textos originais preservados em cada pasta de skill.
- **Demais skills** — cada pasta em `runtime/defaults/skills` mantém o conteúdo e a autoria originais quando aplicável.

## Rede

- **AutoWARP** — `ckfranckk/autowarp`, licença MIT, embutido em `runtime/autowarp.mjs` com o texto em `runtime/autowarp.LICENSE`.
- **Cloudflare WARP** — cliente externo da Cloudflare (`warp-cli`). O instalador instala o WARP oficial se ele não estiver presente; o Archive Code apenas o opera em modo proxy local. Nada aqui é oficial da Cloudflare.

## Fontes e ícones

- **Inter** e **Silkscreen** — fontes de código aberto (SIL Open Font License) usadas na skin Infinity, com os arquivos em `overlay/renderer/fonts`.
- **Ícone e wordmark** — o "A" pixelado e o wordmark são deste projeto; o ícone .ico/.png é gerado por `tools/make-archive-icon.ps1` e `tools/build-wordmark.js`.

## Este repositório

Runtime Node (`runtime/`), overlay Electron (`overlay/`), integração do AutoWARP, stream de tela, patch de compactação do CLI, instalador e desinstalador C# (`tools/setup`), driver opcional ArchiveGuard (`driver/archive-guard`) e a documentação são deste repositório, sob a licença MIT do [`LICENSE`](LICENSE).

Se você é autor de algum material incluído aqui e acredita que a atribuição está incorreta ou incompleta, abra uma issue para corrigirmos.
