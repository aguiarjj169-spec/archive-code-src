## Archive Code 2.19.4

### O que mudou

- **Fundo animado só com Matrix ou Liso**: aurora, estrelas, grade e ondas foram removidos do CSS, do JS e do seletor. Quem já tinha um desses salvo cai em Matrix. O grid do seletor ficou com 2 colunas.
- **Barra do compositor limpa**: o chip de proxy saiu da barra; os grupos de rede e de ações ficaram alinhados com `space-between` no CSS base e no skin Infinity.
- **Blur do papel de parede funcionando**: o filtro da paleta `tropa` usava `none`, o que invalidava `blur(Npx) none`. Agora o fallback é `saturate(1)` e o blur só é aplicado quando está acima de zero.
- **Lite Mode removido**: sem atributo, sem regras no CSS, sem opção no painel, sem campo no runtime.
- **Scroll do chat mais leve**: os canvases de fundo e halo pausam durante a rolagem e voltam 150 ms depois; as linhas da timeline usam `content-visibility: auto`; as animações de mensagem deixaram de reter camada (`backwards`).
- **Ajuda do gateway**: agora mostra `Envie Authorization: Bearer archive-local.`.
- **Versão 2.19.4** no app, runtime, MCP (`archive-skills`) e instalador.

### Instalação

Baixe o `ArchiveCode-Setup.exe` e confira o SHA-256 publicado no release.
