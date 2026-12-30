## Archive Code 2.19.3

### O que mudou

- **Barra do compositor sem corte nem aperto**: os controles ficaram em dois grupos — rede (estado, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Rede`) e ações (`Criar Jailbreak`, `✦ Melhorar`, `Jailbreak`). Em janela estreita o grupo desce inteiro para a linha seguinte e os botões quebram dentro do grupo; nada de fonte comprimida, nada de `Jailbreak` cortado, nada de rolagem escondida. O botão mantém 28 px e fonte 12 px em qualquer largura.
- **Fundos animados visíveis**: aurora, estrelas, grade e ondas ganharam um véu escuro sobre a foto de papel de parede e traços mais fortes no acento do tema. Antes eles rodavam, mas com opacidade tão baixa sobre a foto clara que pareciam não funcionar. Matrix e "Liso" continuam iguais.
- **Verificação de atualização atrás de proxy/VPN**: o updater agora usa a pilha de rede do Chromium (`net.fetch`), que respeita proxy do sistema, PAC e certificados do Windows, com fallback para o `fetch` do Node e uma segunda tentativa. Se ainda falhar, a mensagem mostra a causa real (`ENOTFOUND`, `ECONNREFUSED`, TLS, timeout) em vez de só `fetch failed`, e o painel tira o envelope `Error invoking remote method`.
- **Versão do instalador correta**: o `ArchiveCode-Setup.exe` agora sai com `2.19.3.0` nas Propriedades do Windows (antes ficava em `2.18.1.0`). O build injeta a versão de `runtime/paths.cjs` no código do instalador e do desinstalador e confere o PE compilado antes de empacotar.
- **Versão 2.19.3** no app, runtime, MCP (`archive-skills`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.
