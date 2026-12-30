## Archive Code 2.16.0

### Ditado rápido (a latência saiu de ~12–19 s para ~3–4 s)

- **Cadeia rápida no whisper.cpp**: parciais em streaming com `ggml-base-q5_1.bin` e texto final com `ggml-small-q5_1.bin`; `ggml-large-v3-turbo-q5_0.bin` vira fallback e `ARCHIVE_WHISPER_MODEL` continua forçando um modelo específico.
- **Busca gulosa** (`-bs 1 -bo 1`): o beam 5 padrão do large custava mais caro sem ganho prático no ditado.
- **Parciais em streaming no app**: o renderer abre uma sessão no hub do main (`archive:speech-partial-start/push/cancel`), envia blocos de ~384 ms de PCM16 e mostra o texto num balão acima do compositor ("Ouvindo" / "Finalizando"). Ao parar, a sessão parcial é cancelada (mata o `whisper-cli` do parcial e libera CPU) e o PCM completo vai para o final.
- Sessões de parcial expiram sozinhas após 15 s sem novos blocos; o hub é encerrado no `before-quit`.
- `tools/whisper-setup.js` baixa por padrão `ggml-base-q5_1.bin` e `ggml-small-q5_1.bin`; `--model ggml-large-v3-turbo-q5_0.bin` ou `--all` inclui o fallback.
- **Medido nesta máquina** (Ryzen 5 5600): antes large-v3-turbo ~12,2 s para 2,1 s de áudio (11,7 s só de encode, janela fixa de 30 s) e 13,2 s para áudio longo; agora small-q5_1 ~3,0–3,9 s no final e parciais base-q5_1 a cada ~0,8–1,1 s.

### Documentação e apresentação

- README refeito: banner, badges (versão 2.16.0, Windows, MIT, base OpenCode 2.5.2), preview da interface, instalação com conferência de SHA-256, notas de assinatura/antivírus, compilação do zero e estrutura do repositório.
- Novos `CONTRIBUTING.md`, `CREDITS.md`, `CHANGELOG.md`, modelos de issue (`bug_report.yml`, `feature_request.yml`, `config.yml`) e template de pull request.
- `LICENSE` com a linha de copyright do fork, mantendo o copyright original do OpenCode.
- `tools/build-archive.js` leva os documentos e imagens do README para a instalação.

### Versão

- `2.16.0` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`); SHA-256 publicado em `ArchiveCode-Setup.exe.sha256` e no digest do asset.
