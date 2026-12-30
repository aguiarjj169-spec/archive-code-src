## Archive Code 2.18.1

### Temas na lateral e nos balões

- A barra lateral deixou as cores fixas (branco/preto) e passa a usar os tokens do tema ativo: fundo, borda, brilho, marca, saudação, grupos, linhas, rodapé, trilho recolhido e avatar acompanham a paleta em todos os 8 temas.
- O balão da mensagem do usuário passa a usar a camada 02 do tema com 14% do acento e texto do tema; antes ficava no quase-preto nativo em qualquer tema.

### Fundo animado com papel de parede

- Empilhamento corrigido: papel de parede no fundo, fundo animado por cima, sombra e depois o app. A animação roda junto com a imagem em vez de ficar escondida atrás dela.
- Com foto do PC no fundo, o canvas de matriz baixa para opacidade 0,52 para a imagem aparecer junto.

### Papel de parede em Aparência e desempenho

- As linhas **Papel de parede**, **Opacidade do fundo** e **Desfoque do fundo** saíram de Preferências e viraram uma seção nova em **Aparência e desempenho**: botão **Escolher imagem…** (abre o modal existente), sliders de opacidade (0,05–1) e desfoque (0–16 px) com prévia ao vivo e gravação, e rótulo de estado (`Padrão` / `Imagem do PC` / `Sem imagem`).

### Pílula de tokens

- A pílula `Tokens …` saiu da barrinha do compositor e foi para o rodapé da barra lateral, com fallback fixo no canto inferior esquerdo; o painel abre à direita da lateral.

### Versão

- `2.18.1` no app, no runtime, no MCP (`archive-skills`) e no instalador (`ArchiveCode-Setup.exe`).
- SHA-256 em `ArchiveCode-Setup.exe.sha256` e no digest do asset.
