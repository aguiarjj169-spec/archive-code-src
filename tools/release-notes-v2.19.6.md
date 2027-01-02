## Archive Code 2.19.6

### O que mudou

- **VPN universal como método padrão (`auto`)**: o painel Rede detecta a VPN conectada (WARP, Windscribe, Proton, Mullvad, IVPN; Kaspersky aparece para troca manual) e o `Rotacionar IP` roda pelo método dela. Você instala e usa a sua VPN do jeito de sempre; o instalador não instala VPN nenhuma (o WARP saiu do instalador: `EnsureWarp`, `WarpMsiUrl`, `/no-warp`). WARP continua como opção explícita e liga sozinho quando é a VPN detectada.
- **WARP não desloga mais**: o fluxo de rotação nunca apaga o registro (`registration delete` removido). A ordem agora é `reconnect` → `tunnel rotate-keys` → `registration new` (só quando preciso) → endpoints MASQUE, e `createRegistration()` restaura o proxy e reconecta. `MissingRegistration` tem recuperação única com `registration new`. O daemon AutoWARP usa as mesmas estratégias.
- **Barra do compositor em uma linha só**: `flex-wrap: nowrap` no CSS base e no skin Infinity, grupos `rede`/`ações` que encolhem com reticências no rótulo longo; sem quebra para segunda linha.
- **Rotação free automática em 429/limite**: `runtime/free-router.cjs` põe Kilo Auto Free, OVHcloud AI Endpoints e Pollinations em rodízio quando o provedor conectado estoura; cada rota que toma limite descansa com backoff e, com todas descansando, o gateway espera o menor cooldown antes de devolver o erro original. Ferramentas MCP novas: `free_status` e `free_rotate`. Estado em `free-router-state.json`.
- **Menos queima de tokens**: `opencode.json` do perfil nasce com `tool_output` (`max_lines: 400`, `max_bytes: 16384`) e `compaction` (`buffer: "30%"`) — gravado só quando a chave não existe.
- **3 agentes novos**: `devops`, `qa-testes` e `documentador` (22 agentes de etapa + `master`).
- **5.010 skills** instaladas (eram 2.586; 2.425 diretórios novos no código-fonte, incluindo o merge ClawHub; a skill legada duplicada fica fora da instalação) e `archive-skills` com 54 ferramentas (36 nativas + 18 SKW).
- **README**: seção "VPN universal — passo a passo" e contagens atualizadas.
- **Versão 2.19.6** no app, runtime, MCP (`archive-skills`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.
