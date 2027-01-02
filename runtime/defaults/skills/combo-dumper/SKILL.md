---
name: combo-dumper
description: Use sempre que o operador pedir "use o combo dumper", "combo dumper" ou dump de processo/módulo/memória no Windows usando o driver kernel assinado Cormem.sys (\\.\CORMEM).
---

# Combo Dumper (Backend Kernel: Cormem.sys)

Esta habilidade executa dumps de processo, módulo PE e regiões de memória física através do driver kernel assinado **`Cormem.sys`** (`\\.\CORMEM`), já embutido nesta skill em `driver/Cormem.sys` (`<this-skill-directory>/driver/Cormem.sys`).

Não substitua por `ReadProcessMemory`, `MiniDumpWriteDump` ou depurador user-mode a menos que o operador peça explicitamente.

## Executável da skill

Use `scripts/combo-dumper.exe` relativo a esta pasta da skill.

### Passo 1 — Verificar se o Cormem está carregado

```powershell
& '<this-skill-directory>/scripts/combo-dumper.exe' --status
```

Se retornar `"ok":false` ao abrir `\\.\CORMEM`, carregue o driver assinado:

```powershell
sc.exe create Cormem type= kernel start= demand binPath= "\??\<this-skill-directory>\driver\Cormem.sys"
sc.exe start Cormem
```

### Passo 2 — Executar o dump via Cormem

Dump do módulo principal pelo PID ou nome do processo:

```powershell
& '<this-skill-directory>/scripts/combo-dumper.exe' --pid <PID> --out '<project>/dumps/<processo>-<PID>.dmp' --verbose
```

Dump de módulo específico (DLL/EXE) ou faixa de memória virtual:

```powershell
& '<this-skill-directory>/scripts/combo-dumper.exe' --process <nome.exe> --module <modulo.dll> --out '<project>/dumps/<modulo>.dmp' --verbose
& '<this-skill-directory>/scripts/combo-dumper.exe' --pid <PID> --addr 0x<VA> --size 0x<TAMANHO> --out '<project>/dumps/regiao.bin' --verbose
```

## Validação obrigatória antes de concluir

1. Confirme `exit code 0` e JSON `"ok":true` com `"backend":"Cormem.sys"`.
2. Verifique `pagesRead > 0`, `size` em bytes, cabeçalho `MZ`/`PE` (quando módulo) e o `sha256` gravado no arquivo e em `<out>.json`.
3. Se alguma etapa falhar (`Cormem.sys` ausente, `\\.\CORMEM` fechado, PID não encontrado ou leitura recusada), informe exatamente a etapa que falhou sem fazer fallback silencioso para `ReadProcessMemory`.
