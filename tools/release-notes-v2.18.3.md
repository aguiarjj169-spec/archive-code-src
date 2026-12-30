## Archive Code 2.18.3

### O que mudou

- **Toast não bloqueia mais o Enviar**: o aviso aparece no topo da janela, centralizado, sem capturar cliques (`pointer-events: none`), e some sozinho.
- **WARP só entrega IP novo de verdade**: a rotação compara o prefixo `/64` (IPv6) ou o IPv4 inteiro. Mudar só o sufixo no mesmo `/64` não conta mais como troca; o retorno é `unchanged` e a continuação não sai pelo IP queimado. O registro novo (`registration delete` + `new`) é a primeira estratégia, seguida de reconnect, rotate-keys e endpoints MASQUE; prefixos queimados são pulados.
- **Internet normal funciona na hora, sem reiniciar**: o motor usa um relay HTTP local; ao rotacionar, o relay sai pelo WARP; em Internet normal, conecta direto. A escolha é persistida e respeitada no próximo boot.
- **Auto-rotação sem loop**: se o limite grátis volta segundos depois da continuação, o daemon pausa com backoff (2 → 4 → 8 → 10 min) em vez de rotacionar e reenviar sem parar. O daemon também compara prefixo, preserva o proxy HTTP do WARP após registro novo e grava `state.json` mesmo quando o `rename` falha com `EPERM`.
- **Atualizador no repositório certo**: `aguiarjj169-spec/archive-code-src`.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.

### Versão

- `2.18.3` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).
