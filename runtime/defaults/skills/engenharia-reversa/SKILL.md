---
name: engenharia-reversa
description: Engenharia reversa no Windows com kit próprio em Python. Analisar .exe e .dll (PE, seções, strings, xrefs), processo vivo (módulos, ler memória, AOB scan, cadeia de ponteiros), offsets, Il2Cpp dump.cs da Unity, SDK da Unreal e Source 2, descompilar com Ghidra, exportar para IDA, x64dbg, ReClass e tabela .CT do Cheat Engine. Reverse engineering, reversing, disassemble, decompile, memory scan, offsets, malware analysis, crackme, CTF.
---

# Engenharia reversa

Kit de linha de comando nesta pasta (`reagent/`). Só precisa de Python 3.11+, sem instalar pacotes. Rode sempre com `run_command`, usando a pasta da skill como caminho:

```powershell
$env:PYTHONPATH='<pasta da skill>'; python -m reagent --help
```

Sem Python: `winget install -e --id Python.Python.3.12`. A saída é JSON.

## Quando vale
Programa da própria pessoa, jogo offline ou de um jogador, mod, interoperabilidade, recuperar projeto perdido, análise de malware em máquina isolada, crackme e CTF. Não ajude a furar anti-cheat, trapacear em jogo online contra outras pessoas, quebrar licença ou roubar conta: diga isso em uma frase e ofereça o caminho legítimo.

## Roteiro
1. Defina a pergunta: achar um valor, entender uma função, um formato de arquivo, o que um programa faz.
2. Comece pelo arquivo parado, que não quebra nada: `pe`, `strings`, `xrefs`.
3. Identifique o motor: `detect <pid>`. Unity Il2Cpp, Unity Mono, Unreal, Source 2, Godot ou genérico. Cada um tem um atalho.
4. Só então o processo vivo: `modules`, `scan`, `read`, `pointer`, `chain`.
5. Função importante: descompile com o Ghidra, dê nomes, escreva o que cada campo faz.
6. Confirme de dois jeitos (estático e vivo; antes e depois de reabrir o programa).

## Comandos
| Para | Comando (depois de `python -m reagent`) |
|---|---|
| Achar o processo | `processes --filter nome` |
| Módulos | `modules <pid> --filter dll` |
| Motor do jogo | `detect <pid>` |
| Ler memória | `read <pid> "Game.dll+0x1A2B3C" 32` |
| Padrão de bytes | `scan <pid> "48 8B 05 ?? ?? ?? ??" --module Game.dll --max 16` |
| Ponteiro estático | `pointer <pid> Game.dll --address 0x... --depth 3` |
| Conferir a cadeia | `chain <pid> Game.dll 0x1A2B3C 0x10 0x20 --read-size 8` |
| Salvar um módulo | `dump <pid> Game.dll saida.bin` |
| Cabeçalho PE | `pe arquivo.exe` |
| Textos | `strings arquivo.exe --find texto --limit 20` |
| Quem usa um endereço | `xrefs arquivo.exe 0x1000` |
| Unity Il2Cpp | `il2cpp dump.cs --class Nome --methods --save nome --out pasta` |
| Gerar SDK | `sdk dump.cs --class-filter Nome --out-dir pasta` |
| Programas de RE instalados | `retools` |
| Ghidra | `ghidra import arq.exe --project-dir p`, `ghidra decompile p 0x1000` |
| Exportar | `export cheat_table --config cfg.json --out tabela.CT` (ou `ida_script`, `x64dbg_script`, `reclass`) |

`cfg.json` da tabela: `{"module":"Game.exe","entries":[{"description":"Vida","rva":"0x1A2B3C","type":"float","offsets":["0x10"]}]}`.

## Regras
- O kit só lê a memória. Para mudar valores ao vivo, use o Cheat Engine: plugin `cheat-engine` em `connect_app`, e a skill `cheat-engine`.
- Nunca invente offset, assinatura ou nome de função: todo número vem de uma saída que você viu.
- `AccessDenied`: o alvo roda como administrador, ou é protegido. No primeiro caso peça para abrir o Astro AI como administrador; no segundo, pare.
- Prefira assinatura de bytes a endereço fixo: ela costuma sobreviver a atualizações. Troque deslocamentos e endereços por `??` e confira que há um resultado só.
- Arquivo suspeito nunca é executado fora de máquina isolada.

Pronto quando: a pergunta foi respondida com a evidência (comando e saída) e os passos dá para repetir.
