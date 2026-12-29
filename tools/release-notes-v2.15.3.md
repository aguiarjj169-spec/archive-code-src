## Archive Code 2.15.3

### Boot corrigido
- Corrigido o loop `Timed out waiting for the background service to start` que impedia o app de abrir na 2.15.2. O desktop procurava o CLI no estágio `2.5.2-archive.2`, mas o binário grava o serviço como `2.5.2`; ficava um `version-mismatch` matando e recriando o sidecar. O estágio agora é `2.5.2`, igual ao que o binário reporta.
- A conexão do WARP no boot ganhou teto de 6 s: se o WARP não responder, o app abre sem proxy em vez de travar; o botão Rede conecta depois.
- O CLI continua com o piso de compactação em 8192 tokens (correção do loop `Compaction summary reached the output token limit`).

### Antivírus
- Os arquivos que o Defender acusava (`Trojan:Win32/Kepavll!rfn`) continuam fora do repositório e do payload, e o build poda resíduos na instalação.
- Scan do Defender no instalador e na instalação: zero detecções.
- O `ArchiveCode-Setup.exe` segue sem assinatura Authenticode (não há certificado de code signing nesta máquina), então o SmartScreen pode mostrar "Editor desconhecido" no primeiro download — é reputação de editor, não detecção de vírus.
- O driver ArchiveGuard (`driver/archive-guard`) continua no repositório, fora do Setup; carregar exige assinatura de kernel EV/atestada e instalação como administrador.

### Instalação
Baixe o `ArchiveCode-Setup.exe` abaixo e execute. O SHA-256 está em `ArchiveCode-Setup.exe.sha256` e no `digest` do asset no GitHub.
Quem está na 2.15.2 com o erro de boot precisa baixar e rodar este Setup manualmente; quem está em versão anterior recebe a atualização pelo próprio app.
SHA-256: `0f90d6109ccaf2b1e2d1a723271f40f7f507b0d2b069542526ac829cf5b392d0` (987944448 bytes)
