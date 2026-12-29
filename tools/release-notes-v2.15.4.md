## Archive Code 2.15.4

### Rede: painel dentro da janela, botoes legiveis
- O painel Rede (botao na barrinha do compositor) agora fica sempre dentro da janela do Archive Code: escolhe o lado (acima ou abaixo do botao) com mais espaco, limita a altura ao espaco livre e rola por dentro quando o conteudo nao cabe. Antes, em janela mais baixa, o painel subia alem do topo e o titulo sumia cortado.
- O botao Rede fica preso a direita da barra (`position: sticky`), com fundo solido: quando a barra do compositor rola na horizontal, ele nao e mais cortado para fora da janela.
- Tipografia do painel maior: titulo 14 px, opcoes 13 px, descricao 12 px, botoes 12,5 px com 32 px de altura e mais respiro.

### Base
- Mantem as correcoes da 2.15.3: estagio do CLI `2.5.2` igual ao binario (fim do `version-mismatch` no boot), WARP com teto de 6 s no boot, piso de compactacao 8192, arquivos acusados pelo Defender fora do payload, driver ArchiveGuard fora do Setup.
- Sem assinatura Authenticode (nao ha certificado de code signing nesta maquina); o SmartScreen pode mostrar "Editor desconhecido" no primeiro download.

### Instalacao
Baixe o `ArchiveCode-Setup.exe` abaixo e execute. O SHA-256 esta em `ArchiveCode-Setup.exe.sha256` e no `digest` do asset no GitHub.
Quem esta em versao anterior recebe a atualizacao pelo proprio app ao abrir.
SHA-256: `19eedf04d0c17f2ebd8ebbd18bd3c17017365d3e80dd603ada0c1cf6d4b0a27d` (987944960 bytes)
