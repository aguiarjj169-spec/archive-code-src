## Archive Code 2.19.2

### O que mudou

- **Botão "Analisar arquivo" removido do compositor**: o botão da barra, o modal, os estilos, o handler no renderer e o IPC `archive:analyze-file` no main e no preload saíram do app. A análise de arquivos continua disponível aos agentes pela ferramenta MCP `file_analyze`.
- **Fundo animado "Liso" sem halo de matriz**: com o fundo "Liso" (`bgFx: "none"`), o halo de matriz do compositor e o brilho sob o composer somem de vez, e os canvases do fundo param de rodar.
- **Tema e papel de parede não revertem mais**: trocar o tema ou escolher uma imagem de fundo não volta mais para o valor anterior quando o app recarrega a página durante o salvamento. O tema grava na hora, o renderer recebe o snapshot novo e o papel de parede escolhido aparece mesmo saindo do modo "desligado".
- **Internet normal restaura a conexão direta**: o relay local não fica mais preso em modo WARP com o WARP já desconectado (o que causava `502 Bad Gateway` no chat). Com Internet normal ativa, o relay permanece direto e ordens atrasadas de WARP (boot, rotação automática) são ignoradas.
- **Versão 2.19.2** no app, runtime, MCP (`archive-skills`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.
