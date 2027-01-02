## Archive Code 2.19.7

### O que mudou

- **Digitação sem travar**: os observers do overlay (`mountObserver` do `archive-custom.js`, `domObserver` do `archive-infinity.js` e o observer de `archive-providers.js`) reagiam a toda mutação de `childList` do `document.body` — e cada tecla no editor do composer (`contenteditable`) disparava um `mount()`/`syncAll()` completo, quadro a quadro. Agora eles ignoram mutações dentro do composer, do editor, de inputs/textarea e da timeline de mensagens, e rodam o trabalho com debounce (140–180 ms).
- **`archive-motion.js`**: no skin Infinity o observer que só alimentava wordmark/halo (inexistentes nesse skin) não é mais criado; nos outros skins ele também ignora digitação/streaming.
- **`syncAll` sem leitura de layout por chamada**: o `clientWidth` da lateral é lido uma vez e o `ResizeObserver` cuida do resto.
- **Brilho do composer mais leve**: `gb-beam-spin` caiu de `steps(91)` para `steps(30)` em 3,8 s (~8 quadros/s) durante o foco e de `steps(168)` para `steps(72)` fora do foco.
- **Versão 2.19.7** no app, runtime, MCP (`archive-skills`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.
