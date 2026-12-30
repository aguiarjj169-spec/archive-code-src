# Contribuindo com o Archive Code

Obrigado pelo interesse. O projeto é mantido em uma única máquina de desenvolvimento e o fluxo é enxuto: issue objetiva, mudança pequena, verificação antes do PR.

## Abrindo uma issue

- Procure antes se já existe uma issue igual.
- Use os modelos em `.github/ISSUE_TEMPLATE` (**Relatar um bug** ou **Sugerir uma ideia**).
- Em bugs, informe a versão do Archive Code (Configurações → Preferências), a versão do Windows, o que aconteceu, o que você esperava e os passos para reproduzir.
- Anexe prints, logs ou vídeo quando ajudar. **Remova dados pessoais, tokens, chaves de API e caminhos com seu nome de usuário antes de publicar.**
- Uma issue por assunto. Pedido de recurso e bug são coisas diferentes.

## Enviando um pull request

1. Faça um fork e crie uma branch a partir de `main`.
2. Rode o build e a suíte antes de abrir o PR:

   ```powershell
   node tools\whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
   node tools\build-archive.js
   node tests\runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
   ```

   `node tools\build-archive.js` precisa terminar com `validacao OK` e `tests\runtime.test.js` com `failing: 0`.

3. Se a mudança tocar UI, anexe um print da tela alterada (o preview headless fica em `tools/preview`).
4. Descreva no PR: o que mudou, por quê, como testou e qual é o impacto (instalação, instalador, runtime, UI).
5. Não commite `dist/`, `ArchiveCode-Setup.exe`, modelos `.bin` do Whisper, `runtime/whisper/*.dll`, tokens ou dados do seu perfil.
6. Um PR por assunto. Mudanças de comportamento e refatoração cosmética não vão juntas.

## Estilo do código

- `runtime/*.cjs` é CommonJS sem etapa de transpilação; `overlay/main` e `runtime/plugins` são ESM; `overlay/renderer/archive-custom.js` é script de navegador.
- Nomes de código, campos e canais IPC em inglês; comentários, mensagens de UI e documentação em pt-BR.
- Comentário explica o porquê ou uma restrição oculta; não narra a linha seguinte.
- `tools/build-archive.js` e `tests/runtime.test.js` verificam textos literais do runtime, do overlay e do CSS. Ao mudar um desses arquivos, mantenha os dois coerentes com a nova realidade — teste que falha por causa de string antiga é tão ruim quanto o bug que ele deveria pegar.
- Erros viram valor ou mensagem clara; sem `catch {}` silencioso fora de limpeza de recurso.
- Nada de dependência nova no runtime sem justificativa (o app roda offline e sem `npm install` em produção).

## O que não entra

- Conteúdo que viole os princípios da licença MIT ou remova o copyright original do OpenCode.
- Ofuscação de código, binários opacos sem fonte ou coleta de dados do usuário.
- Mudança que quebre a instalação silenciosa ou o fluxo de atualização sem nota explícita no PR.

## Dúvidas

Abra uma issue com a etiqueta de ideia ou comentário no PR em aberto mais próximo. Respostas podem demorar — o projeto é mantido por uma pessoa.
