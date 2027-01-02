---
name: arsenal
description: "Usa as ferramentas de engenharia reversa que ja vem instaladas no Archive Code (runtime/arsenal): Ghidra 12.2 com JDK 25, x64dbg + ScyllaHide, dnSpyEx, ILSpy, jadx-gui, apktool, Detect It Easy (die/diec), PE-bear, UPX, Il2CppDumper e 7-Zip. Use quando o pedido for desmontar, descompilar, depurar, inspecionar, desempacotar ou editar um binario PE/.NET/APK/Unity IL2CPP: abrir no Ghidra, analisar em headless com analyzeHeadless, quebrar no x64dbg, abrir assembly no dnSpy ou ILSpy, abrir APK no jadx/apktool, detectar packer com DIE, inspecionar cabecalho com PE-bear, descompactar UPX, dump de il2cpp, extrair arquivo com 7za, ou checar/instalar o Arsenal pelo arsenal-setup.cjs."
---

# Arsenal de engenharia reversa

As ferramentas existem fora do caminho padrao do sistema. O app as instala em
`<instalacao>\runtime\arsenal` (variavel `ARCHIVE_ARSENAL_ROOT` no ambiente do app),
com shims `.cmd` em `runtime\arsenal\bin` ja no `PATH`. No Windows, a instalacao
padrao e `%LOCALAPPDATA%\Programs\ArchiveOpencode`.

## Onde cada ferramenta fica

| Comando (shim) | Pasta | Tipo | Para que serve |
|---|---|---|---|
| `ghidra` | `ghidra\` | GUI | Suite de engenharia reversa com descompilador. Abre via `ghidraRun.bat`. Tambem ha `ghidra\support\analyzeHeadless.bat`. |
| `x64dbg`, `x32dbg` | `x64dbg\release\x64` e `release\x32` | GUI | Debugger x86/x64, com ScyllaHide (`plugins\ScyllaHideX64DBGPlugin.dp64` / `.dp32`) ja carregado. |
| `dnspy`, `dnspy-console` | `dnspy\` | GUI / console | dnSpyEx: descompila, edita IL e depura assemblies .NET. |
| `ilspy` | `ilspy\` | GUI | Decompilador .NET self-contained (suporta o formato de projeto e PDB embutido). |
| `jadx-gui` | `jadx\` | GUI | Decompilador Android com JRE embutida; abre APK/DEX diretamente. |
| `apktool` | `apktool\apktool.jar` | CLI (jar) | Decodifica APK para smali/recursos e reempacota. |
| `die`, `diec` | `die\` | GUI / console | Detect It Easy: identifica packer, compilador, protecao. `diec` e a versao de linha de comando. |
| `pe-bear` | `pebear\` | GUI | Visualizador/editor de PE (headers, secoes, imports, recursos). |
| `upx` | `upx\` | CLI | Desempacota e reempacota executaveis UPX. |
| `il2cppdumper` | `il2cppdumper\` | GUI | Extrai tipos/metodos de Unity IL2CPP (`GameAssembly.dll` + `global-metadata.dat`) e gera `dump.cs` e script para Ghidra. |
| `7za` | `sevenzip\` | CLI | Extrai 7z, zip, rar, cab e afins. |
| `java`, `javac`, `jar` | `temurin25\` | CLI | Eclipse Temurin JDK 25, exigido pelo Ghidra 12.2 e usado por apktool/jadx. |

`JAVA_HOME` aponta para `runtime\arsenal\temurin25` quando o JDK esta instalado e o app
ja subiu com ele presente; os shims definem o proprio `JAVA_HOME`/`PATH` na hora de rodar.
Se um comando nao for achado, prefira o caminho absoluto: `%ARCHIVE_ARSENAL_ROOT%\<pasta>\...`.

## Uso por tarefa

### Ghidra (GUI e headless)

- Abrir a interface: `ghidra` (ou `"%ARCHIVE_ARSENAL_ROOT%\ghidra\ghidraRun.bat"`).
- Importar e analisar sem interface (gera o projeto e o programa importado):
  ```bat
  "%ARCHIVE_ARSENAL_ROOT%\ghidra\support\analyzeHeadless.bat" "%TEMP%\ghidra-proj" Alvo -import "C:\caminho\alvo.exe" -overwrite
  ```
  Depois abra o projeto gerado no Ghidra (`File > Open Project`). Em projeto de script:
  `-postScript <Script.java>` e `-scriptPath <pasta>`; para rodar de novo sem reimportar,
  use `-process alvo.exe -noanalysis` ou `-process` com o nome do programa.
- `Il2CppDumper` traz `ghidra.py` na pasta dele: no Ghidra, `Window > Script Manager`,
  adicione a pasta e rode o script apontando para `script.json`/`dump.cs` gerados.

### x64dbg + ScyllaHide

- `x64dbg` abre o debugger de 64 bits; `x32dbg` o de 32 bits. O ScyllaHide ja esta em
  `Plugins > ScyllaHide` (perfis de ocultacao de debugger por processo).
- Para depurar um alvo: arraste o `.exe` para a janela ou `File > Open` e escolha o arquivo.
- Breakpoints: `F2` (software), `F4` no painel de memoria/registradores (hardware), `F9` roda.
- Se o alvo tem anti-debug, ative o perfil do ScyllaHide para o processo antes de rodar.

### .NET (dnSpy / ILSpy)

- `dnspy <assembly>` (ou abra `dnSpy.exe` e arraste o binario): descompila C#, edita IL/metodo
  e depura. `dnspy-console` e o `dnSpy.Console.exe` para operacoes sem interface.
- `ilspy <assembly>` abre o decompilador; em `File > Open` aceita `.dll`, `.exe`, pasta com
  `.deps.json` e arquivos `.pdb`.

### Android (jadx / apktool)

- `jadx-gui <app.apk>` abre o APK direto no decompilador.
- Fluxo de patch com apktool:
  ```bat
  apktool d "C:\tmp\app.apk" -o "C:\tmp\app-out"
  apktool b "C:\tmp\app-out" -o "C:\tmp\app-patched.apk"
  ```
  O APK recompilado precisa ser alinhado e reassinado antes de instalar
  (`zipalign`/`apksigner` nao vem no Arsenal; use o build-tools do Android SDK se existir).
- `apktool` usa o Java do Arsenal pelo shim; para usar outro JDK, chame
  `java -jar "%ARCHIVE_ARSENAL_ROOT%\apktool\apktool.jar" ...` com o Java que quiser.

### Inspecao estatica (DIE, PE-bear) e UPX

- `diec "C:\caminho\alvo.exe"` imprime as assinaturas detectadas (packer, compilador,
  protecao). `die` abre a mesma analise na interface grafica.
- `pe-bear <arquivo>` abre o PE nos headers; use para conferir secoes, tamanho bruto/virtual,
  imports e recursos.
- `upx -l alvo.exe` lista o packer; `upx -d alvo.exe` desempacota no lugar (ou `-o saida.exe`).
- Reempacotar so quando o objetivo pedir: `upx --best alvo.exe`.

### Unity IL2CPP (Il2CppDumper)

- Abra `il2cppdumper` (GUI) e carregue, na ordem: o binario (ex.: `GameAssembly.dll`,
  `libil2cpp.so`) e o `global-metadata.dat` do jogo. Sem `global-metadata.dat`, passe o APK
  quando aplicavel.
- Saida tipica na pasta `DummyDll/`: `dump.cs`, `script.json`, `il2cpp.h`, `DummyDll\*.dll`.
  Use esses arquivos para achar classes/metodos e nos scripts de Ghidra/IDA.

### 7-Zip

- `7za x "arquivo.7z" -o"C:\destino"` extrai; `7za l "arquivo.7z"` lista;
  `7za a "saida.7z" "C:\pasta"` compacta. Em `-o` nao existe espaco entre a opcao e a pasta.

## Checar, instalar ou reparar o Arsenal

Status (JSON, nao baixa nada):

```bat
"%LOCALAPPDATA%\Programs\ArchiveOpencode\runtime\node.exe" "%LOCALAPPDATA%\Programs\ArchiveOpencode\runtime\arsenal-setup.cjs" --status --json
```

Instalar o que falta (o manifesto e `runtime\defaults\arsenal.json`; toda origem e HTTPS
com SHA-256 conferido antes de extrair):

```bat
"%LOCALAPPDATA%\Programs\ArchiveOpencode\runtime\node.exe" "%LOCALAPPDATA%\Programs\ArchiveOpencode\runtime\arsenal-setup.cjs" --install
```

Opcoes: `--only ghidra,temurin25` (subconjunto por id), `--force` (reinstala), `--cache <pasta>`
(guarda os zips baixados), `--json` (progresso por linha). Codigos de saida: 0 completo,
1 alguma ferramenta falhou, 2 uso/manifesto invalido, 3 cancelado.

Na janela do app, o mesmo controle fica em Preferencias > Archive Code > Arsenal de
engenharia reversa: lista das 13 ferramentas, barra de progresso e botao de instalar.
Se um download cair no meio, rodar `--install` de novo retoma do arquivo parcial.

## Regras praticas

- Nao invente offset nem versao: confira a versao instalada com `arsenal-setup.cjs --status`
  e leia `runtime\arsenal\state.json` (campos `version`, `sha256`, `at`).
- Antes de abrir GUI em sessao automatizada, rode a versao de linha de comando quando
  existir (`diec`, `ghidra\support\analyzeHeadless.bat`, `upx -l`, `7za l`, `dnspy-console`).
- Ferramentas de RE (x64dbg, dnSpy, UPX) podem ser marcadas como falso positivo por
  antivirus de terceiros. No Archive Code, Preferencias > Archive Code > Exclusoes do
  Windows Defender adiciona as pastas do app as exclusoes do Defender.
