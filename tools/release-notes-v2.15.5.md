## Archive Code 2.15.5

### Janela: arrastar e reposicionar fora de tela cheia
- A faixa de arraste do topo (`.gb-v6-drag-strip`) tinha 8 px e ficava inteira dentro da borda invisivel de redimensionar do Windows, que tem prioridade no hit-test da janela. Em janela maximizada a borda some e o arraste funcionava; ao restaurar, a faixa voltava a cair na borda e a janela nao saia do lugar.
- A faixa agora tem 24 px: os 8 px de cima continuam sendo a borda de redimensionar e sobram 16 px uteis de arraste em toda a largura, no mesmo ponto em que o conteudo da sidebar comeca. Duplo clique no topo continua maximizando/restaurando, e as bordas continuam redimensionando.
- O arraste por `-webkit-app-region: drag` vale tambem para a janela maximizada: puxar a faixa restaura e move a janela de uma vez.

### Base
- Mantem as correcoes da 2.15.4: painel Rede dentro da janela com botao sticky e tipografia maior, e as da 2.15.3: estagio do CLI `2.5.2` igual ao binario (fim do `version-mismatch` no boot), WARP com teto de 6 s no boot, piso de compactacao 8192, arquivos acusados pelo Defender fora do payload, driver ArchiveGuard fora do Setup.
- Sem assinatura Authenticode (nao ha certificado de code signing nesta maquina); o SmartScreen pode mostrar "Editor desconhecido" no primeiro download.

### Instalacao
Baixe o `ArchiveCode-Setup.exe` abaixo e execute. O SHA-256 esta em `ArchiveCode-Setup.exe.sha256` e no `digest` do asset no GitHub.
Quem esta em versao anterior recebe a atualizacao pelo proprio app ao abrir.
SHA-256: `0c3875ef8747b3d374a134f5441802afc94f82e3e3ac4973ffc44820d3fad45e` (987944960 bytes)
