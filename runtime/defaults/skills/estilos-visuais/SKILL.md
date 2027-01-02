---
name: estilos-visuais
description: Escolher o estilo visual de uma producao da AI-VIDEO-STUDIO a partir do roteiro, usando o catalogo local (132 estilos). Use antes de storyboard ou render, ou quando pedirem estilos e templates disponiveis.
---
# Estilos visuais (sob demanda)

Nao leia as bibliotecas inteiras nem o catalogo completo. Na raiz `C:/AI-VIDEO-STUDIO`:

1. `engines/.venv/Scripts/python.exe scripts/estilos.py escolher <roteiro|piece.json|"texto"> --formato 9:16`
2. Leia apenas o `doc` do estilo escolhido e copie o `templates` para a pasta da peca (nao edite a biblioteca).
3. Antes de usar, confira `status`, `npm_faltando`, `voz_no_original` e `licenca`.
4. Regras: sem Kokoro (ignore etapas de TTS do template; use audios gravados), sem APIs pagas, sem instalar nada ou usar `npx` que baixe pacotes sem aprovacao do CEO, preview de ate 5 s antes do render completo.

Novo estilo ou categoria: editar `styles/catalogo/curadoria.json` e rodar `scripts/estilos.py gerar`.

Combinar estilos: `estilos.py combinar <roteiro>` (estilo principal + tecnicas por cena); detalhes de uma tecnica: `estilos.py ver <tecnica>`. Seguir `regras_direcao`.

Antes de storyboard ou render, aplicar `styles/DIRECAO-DE-ARTE.md` (obrigatorio).
