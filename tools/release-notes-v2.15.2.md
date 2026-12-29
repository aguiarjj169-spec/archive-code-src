## Archive Code 2.15.2

### Antivírus
- Saíram do repositório e do payload os arquivos que o Defender acusava como `Trojan:Win32/Kepavll!rfn`: a skill `detecting-fileless-malware-techniques`, as referências de payloader e os playbooks `xss`/`rce` das cópias do `src-hunter`. O build agora também poda resíduos dessas entradas na instalação.
- Scan do Defender no repositório, na instalação e no instalador: zero detecções.

### Compactação da sessão
- Corrigido o loop `Compaction summary reached the output token limit` ("Falha na compactação da sessão", repetindo a cada envio). O CLI 2.5.2 limitava o resumo da compactação a 1024 tokens quando o contexto estava quase cheio; o piso subiu para 8192 no binário. O app reestagia o CLI como `2.5.2-archive.2` na próxima abertura.

### Linux fora
- Removidos do repositório `tools/build-linux.js`, `tools/pack-linux.js`, `overlay/assets/linux` e as 9 skills de Linux. A instalação Windows não muda.

### README
- README reescrito, mais curto, e versão 2.15.2.

### Instalação
Baixe o `ArchiveCode-Setup.exe` abaixo e execute. O SHA-256 está em `ArchiveCode-Setup.exe.sha256` e no `digest` do asset no GitHub.
SHA-256: `e9910b2c4ca7e940dd01283ad33b32a9c2d89940ce8e1c7d0df33cf65b3acc79` (987943936 bytes)
