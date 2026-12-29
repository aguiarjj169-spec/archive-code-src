# ArchiveGuard

Driver de kernel x64 para Windows 10/11 que impede processos de antivírus de
abrir, terminar, escrever ou injetar nos processos e arquivos do Archive Code.
Fica fora do `ArchiveCode-Setup.exe`: exige assinatura de código de kernel
(EV ou atestada) para carregar com Secure Boot e não é instalado pelo app.

## O que ele faz

Dois ganchos, ambos configuráveis em `HKLM\SOFTWARE\ArchiveCode\Guard`:

| Gancho | Mecanismo | Efeito |
| --- | --- | --- |
| Handles de processo/thread | `ObRegisterCallbacks` (altitude `329996`) | Para os processos da lista `AvNames`, remove de `DesiredAccess` em `ArchiveCode.exe`, `ArchiveCode-Setup.exe`, `opencode-cli.exe`, `node.exe` e `whisper-cli.exe`: `TERMINATE`, `VM_WRITE`, `VM_OPERATION`, `CREATE_THREAD`, `SET_INFORMATION`, `SUSPEND_RESUME` (processo) e `TERMINATE`, `SET_CONTEXT`, `SET_INFORMATION`, `SUSPEND_RESUME` (thread). Cobre criação e duplicação de handle. |
| Abertura de arquivos | Minifilter `IRP_MJ_CREATE` (altitude `329995`, grupo `FSFilter Anti-Virus`) | Se o processo requisitante está em `AvNames` e o caminho normalizado cai dentro de `InstallPathNT`, retorna `STATUS_ACCESS_DENIED`. O antivírus não consegue ler, gravar nem apagar os arquivos da instalação. |

As duas listas comparam o nome de imagem que `PsGetProcessImageFileName`
devolve, limitado pelo Windows a 15 caracteres (com extensão quando cabe).
Por isso nomes longos aparecem truncados: `MpDefenderCoreService.exe` vira
`MpDefenderCoreS`, `opencode-cli.exe` vira `opencode-cli.ex`.

### Configuração (`HKLM\SOFTWARE\ArchiveCode\Guard`)

| Valor | Tipo | Default | Uso |
| --- | --- | --- | --- |
| `Enabled` | `REG_DWORD` | `1` | `0` desliga os dois ganchos e o driver fica ocioso. Lido uma vez no `DriverEntry`; mude com `install.ps1 -Disable` / `-Enable`, que recarrega o driver. |
| `InstallPathNT` | `REG_SZ` | vazio | Caminho NT da instalação, ex. `\Device\HarddiskVolume3\Users\<user>\AppData\Local\Programs\ArchiveOpencode`. Sem ele o minifilter não bloqueia nada. O `install.ps1` deriva de `QueryDosDeviceW`. |
| `AvNames` | `REG_MULTI_SZ` | 51 nomes | Nomes de processo tratados como antivírus. Presente e não vazio substitui a lista padrão inteira. |
| `ProtectedNames` | `REG_MULTI_SZ` | 5 nomes | Nomes protegidos pelo `ObRegisterCallbacks`. Presente e não vazio substitui a lista padrão. |

Lista padrão de antivírus: Defender (`MsMpEng.exe`, `MsMpEngCP.exe`,
`NisSrv.exe`, `MpDefenderCoreS`, `MpCmdRun.exe`, `MpUXSrv.exe`,
`MpCopyAccelerato`, `MpDlpService.ex`, `SecurityHealthS`, `SgrmBroker.exe`,
`SgrmAgent.exe`, `WdNisSvc.exe`, `smartscreen.exe`, `mrt.exe`), Kaspersky
(`avp.exe`, `avpui.exe`, `kavfs.exe`),
ESET (`ekrn.exe`, `egui.exe`, `eguiProxy.exe`), Avast/AVG (`avastsvc.exe`,
`avastui.exe`, `avastbrowser.ex`, `avgui.exe`, `avgsvc.exe`, `avgnsx.exe`,
`avgwdsvc.exe`), McAfee (`McShield.exe`, `McAPExe.exe`), Bitdefender
(`vsserv.exe`, `bdagent.exe`), Malwarebytes (`MBAMService.exe`, `mbamtray.exe`),
Webroot (`WRSA.exe`, `WRSAup.exe`), CrowdStrike (`CSFalconService`,
`CSFalconContain`), SentinelOne (`SentinelAgent.e`, `SentinelService`,
`SentinelStaticE`), Sophos (`SophosHealth.ex`), Trend Micro (`TmListen.exe`,
`coreServiceShel`), Fortinet (`FortiClient.exe`, `FortiVpnSvc.exe`), Symantec
(`ccSvcHst.exe`, `NortonSecurity.`), Tencent (`QQPCTray.exe`, `QQPCRTP.exe`),
Huorong (`HipsDaemon.exe`, `HipsTray.exe`).

## Compilar

Requisitos: Windows x64, Visual Studio 2022 Build Tools com a carga C++
(`vcvars64.bat`), Node 22+ e os headers/libs de kernel do WDK. O caminho mais
curto para o WDK é o pacote NuGet `Microsoft.Windows.WDK.x64`, que traz
`c\Include\10.0.26100.0\km`, `km\crt` e `Lib\10.0.26100.0\km\x64`:

```powershell
cd driver\archive-guard
$wdk = Join-Path $PWD '.wdk'
New-Item -ItemType Directory -Force $wdk | Out-Null
Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.windows.wdk.x64/10.0.26100.6584/microsoft.windows.wdk.x64.10.0.26100.6584.nupkg' -OutFile "$wdk\wdk.zip"
Expand-Archive "$wdk\wdk.zip" -DestinationPath $wdk -Force
node build.cjs
```

`build.cjs` procura o WDK em `--wdk <pasta>`, `WDK_DIR`, `.wdk\c` ou
`%ProgramFiles(x86)%\Windows Kits\10`; chama `vcvars64.bat`, compila com
`cl /c /W4 /WX /wd4324 /GS- /kernel /D_AMD64_ /DAMD64` e liga com
`link /DRIVER /SUBSYSTEM:NATIVE /ENTRY:DriverEntry /NODEFAULTLIB` contra
`ntoskrnl.lib BufferOverflowK.lib hal.lib wdmsec.lib fltMgr.lib`. Saída:
`out\archive_guard.sys` (x64, subsistema nativo, importa só `ntoskrnl.exe` e
`FLTMGR.SYS`) e o SHA-256 impresso no fim.

## Instalar

Com um console elevado, a partir de `driver\archive-guard`:

```powershell
powershell -ExecutionPolicy Bypass -File install.ps1 -InstallDir "$env:LOCALAPPDATA\Programs\ArchiveOpencode"
```

O script copia `out\archive_guard.sys` para
`%SystemRoot%\System32\drivers\archive_guard.sys`, cria
`HKLM\SYSTEM\CurrentControlSet\Services\ArchiveGuard` com `Type=1`, `Start=3`,
`ErrorControl=1`, `Group=FSFilter Anti-Virus`, `ImagePath=\SystemRoot\System32\drivers\archive_guard.sys`,
`Instances\DefaultInstance=ArchiveGuard`, `Instances\ArchiveGuard\Altitude=329995`,
`Flags=0`, grava `HKLM\SOFTWARE\ArchiveCode\Guard` (`InstallPathNT` e `Enabled=1`)
e tenta `sc start ArchiveGuard` (caindo para `fltmc load ArchiveGuard`).

Conferir:

```powershell
sc.exe query ArchiveGuard          # STATE : 4 RUNNING
fltmc.exe filters                  # ArchiveGuard na lista
Get-ItemProperty 'HKLM:\SOFTWARE\ArchiveCode\Guard'
```

Ligar/desligar sem remover: `install.ps1 -Disable` / `install.ps1 -Enable`.
Remover tudo: `install.ps1 -Uninstall` (descarga o filtro, apaga o serviço, o
`.sys` e a chave de configuração).

### Assinatura (obrigatória com Secure Boot)

O kernel só aceita `ObRegisterCallbacks` de imagem com assinatura de kernel
válida (`STATUS_ACCESS_DENIED` caso contrário) e o Secure Boot recusa carregar
`.sys` sem assinatura encadeada em autoridade confiável. Caminhos:

- **Produção:** certificado EV/atestado (ex.: Azure Trusted Signing). Assinar
  `archive_guard.sys` com `signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /kc <cert> /f <pfx> archive_guard.sys`;
  para distribuir via `archive_guard.inf`, gerar o catálogo com
  `inf2cat /driver:. /os:10_X64` e assinar o `.cat`.
- **Máquina de teste:** `bcdedit /set testsigning on`, assinar o `.sys` com
  certificado de teste e instalar o certificado em `LocalMachine\Trusted Root`
  e `Trusted Publishers`. Não funciona com Secure Boot ligado sem chave de
  teste (`bcdedit /set testsigning on` exige Secure Boot desligado).

O `install.ps1` avisa quando a assinatura não é válida e mostra o erro do
`sc start` (577/1275) se o carregamento for recusado.

## Limites e estado

- **Não foi carregado nem testado nesta máquina**: compilação e inspeção do PE
  apenas. A máquina não tem sessão de administrador nem certificado de kernel,
  então `install.ps1` não foi executado aqui. Antes de usar, valide em VM com
  checkpoints: `fltmc filters`, abertura de arquivo pelo `MsMpEng.exe` e
  encerramento do processo pelo Gerenciador de Tarefas.
- Só pega os nomes listados em `AvNames`; antivírus fora da lista continua com
  acesso. O bloqueio de arquivo vale só para o prefixo `InstallPathNT` no
  momento da carga.
- Scan de driver/kernel de antivírus, EDR em modo kernel e captura de disco
  fora do minifilter não são cobertos pelo bloqueio.
- Bug no driver derruba a máquina (bugcheck). Caminho de erro em kernel é
  pouco tolerante; o código evita alocação em IRQL alto e não faz cópia de
  ponteiro de user-mode.
- O `ArchiveCode-Setup.exe` continua sem o driver. `tools\sign-release.ps1`
  assina só os executáveis do app.
