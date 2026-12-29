<#
.SYNOPSIS
  Instala, liga/desliga e remove o driver ArchiveGuard (archive_guard.sys).

.DESCRIPTION
  Copia o driver para %SystemRoot%\System32\drivers, cria a chave de servico
  com a instancia do minifilter (Altitude 329995, grupo FSFilter Anti-Virus),
  grava HKLM\SOFTWARE\ArchiveCode\Guard com InstallPathNT e tenta iniciar.

  Exige PowerShell como Administrador. O driver precisa de assinatura de
  codigo de kernel valida (EV ou atestada) para carregar com Secure Boot
  ligado; sem ela a instalacao cria o servico mas o start falha com 577.

.PARAMETER InstallDir
  Pasta de instalacao do Archive Code (padrao: %LOCALAPPDATA%\Programs\ArchiveOpencode).
  Precisa estar em uma unidade com letra (C:\...); a raiz NT sai de QueryDosDeviceW.

.PARAMETER SysPath
  Caminho do archive_guard.sys compilado. Padrao: out\archive_guard.sys ao lado do script.

.PARAMETER Uninstall
  Para o driver, apaga o servico, o .sys em drivers e a chave de configuracao.

.PARAMETER Disable
  Grava Enabled=0 em HKLM\SOFTWARE\ArchiveCode\Guard e recarrega o driver se estiver rodando.

.PARAMETER Enable
  Grava Enabled=1 e (re)inicia o driver.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File install.ps1 -InstallDir "$env:LOCALAPPDATA\Programs\ArchiveOpencode"

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File install.ps1 -Disable

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File install.ps1 -Uninstall
#>
[CmdletBinding()]
param(
  [string]$InstallDir = '',
  [string]$SysPath = '',
  [switch]$Uninstall,
  [switch]$Disable,
  [switch]$Enable
)

$ErrorActionPreference = 'Stop'
$ServiceName = 'ArchiveGuard'
$DriverFile = 'archive_guard.sys'
$ConfigKey = 'HKLM:\SOFTWARE\ArchiveCode\Guard'
$ServiceKey = "HKLM:\SYSTEM\CurrentControlSet\Services\$ServiceName"
$Altitude = '329995'

function Test-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($id)
  return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not ('Ag.Native' -as [type])) {
  Add-Type -Namespace Ag -Name Native -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode, SetLastError = true)]
public static extern uint QueryDosDeviceW(string deviceName, System.Text.StringBuilder targetPath, uint max);
'@
}

function ConvertTo-NtPath([string]$Path) {
  $full = [System.IO.Path]::GetFullPath($Path)
  if ($full -notmatch '^([A-Za-z]):\\(.*)$') {
    throw "Caminho fora de letra de unidade (ex.: C:\...): $full"
  }
  $drive = $Matches[1] + ':'
  $rest = $Matches[2].TrimEnd('\')
  $buffer = New-Object System.Text.StringBuilder 1024
  $written = [Ag.Native]::QueryDosDeviceW($drive, $buffer, 1024)
  if ($written -eq 0) {
    $code = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
    throw "QueryDosDeviceW falhou para $drive (erro $code)"
  }
  $device = $buffer.ToString().TrimEnd('\')
  if (-not $device.StartsWith('\Device\')) {
    throw "O dispositivo de $drive nao e um volume NT: $device"
  }
  if ($rest) { return $device + '\' + $rest }
  return $device
}

function Test-ServiceRunning {
  $state = (& sc.exe query $ServiceName 2>&1 | Out-String)
  return ($state -match 'RUNNING')
}

if (-not (Test-Admin)) {
  Write-Host 'ERRO: execute este script como Administrador.'
  exit 1
}

if (-not $SysPath) { $SysPath = Join-Path $PSScriptRoot "out\$DriverFile" }
$dest = Join-Path $env:SystemRoot "System32\drivers\$DriverFile"

if ($Uninstall) {
  & fltmc.exe unload $ServiceName 2>$null | Out-Null
  & sc.exe stop $ServiceName 2>$null | Out-Null
  Start-Sleep -Milliseconds 700
  if (Test-Path $ServiceKey) { Remove-Item -Path $ServiceKey -Recurse -Force }
  if (Test-Path $dest) { Remove-Item -Path $dest -Force -ErrorAction SilentlyContinue }
  if (Test-Path $ConfigKey) { Remove-Item -Path $ConfigKey -Recurse -Force }
  Write-Host 'ArchiveGuard desinstalado: servico, driver e configuracao removidos.'
  exit 0
}

if ($Disable -or $Enable) {
  if (-not (Test-Path $ConfigKey)) { New-Item -Path $ConfigKey -Force | Out-Null }
  $value = 1
  if ($Disable) { $value = 0 }
  New-ItemProperty -Path $ConfigKey -Name 'Enabled' -PropertyType DWord -Value $value -Force | Out-Null
  $wasRunning = Test-ServiceRunning
  if ($wasRunning) {
    & fltmc.exe unload $ServiceName 2>$null | Out-Null
    Start-Sleep -Milliseconds 900
  }
  if ($value -eq 1 -and (Test-Path $ServiceKey)) {
    & sc.exe start $ServiceName | Out-Null
    Start-Sleep -Milliseconds 700
    if (Test-ServiceRunning) {
      Write-Host 'ArchiveGuard: Enabled=1 e driver rodando.'
    } else {
      Write-Host 'ArchiveGuard: Enabled=1 gravado, mas o driver nao iniciou (assinatura invalida ou ausente).'
      exit 1
    }
  } else {
    Write-Host "ArchiveGuard: Enabled=$value gravado; configuracao vale no proximo carregamento do driver."
  }
  exit 0
}

if (-not $InstallDir) {
  $InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\ArchiveOpencode'
}
if (-not (Test-Path -LiteralPath $InstallDir -PathType Container)) {
  Write-Host "ERRO: pasta de instalacao nao encontrada: $InstallDir"
  exit 1
}
if (-not (Test-Path -LiteralPath $SysPath -PathType Leaf)) {
  Write-Host "ERRO: driver nao encontrado: $SysPath (rode: node build.cjs)"
  exit 1
}

$ntPrefix = ConvertTo-NtPath $InstallDir
$signature = Get-AuthenticodeSignature -LiteralPath $SysPath
$secureBoot = $false
try {
  $secureBoot = [bool](Confirm-SecureBootUEFI -ErrorAction Stop)
} catch {
  $secureBoot = $false
}
if ($signature.Status -ne 'Valid') {
  Write-Host "AVISO: $SysPath sem assinatura valida (status: $($signature.Status))."
  if ($secureBoot) {
    Write-Host 'Secure Boot esta ligado: o carregamento sera recusado (erro 577/1275) ate o driver ser assinado com certificado EV ou atestado.'
  }
}

Copy-Item -LiteralPath $SysPath -Destination $dest -Force

if (Test-Path $ServiceKey) { Remove-Item -Path $ServiceKey -Recurse -Force }
New-Item -Path $ServiceKey -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'Type' -PropertyType DWord -Value 1 -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'Start' -PropertyType DWord -Value 3 -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'ErrorControl' -PropertyType DWord -Value 1 -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'ImagePath' -PropertyType ExpandString -Value "\SystemRoot\System32\drivers\$DriverFile" -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'Group' -PropertyType String -Value 'FSFilter Anti-Virus' -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'DisplayName' -PropertyType String -Value 'Archive Code Guard' -Force | Out-Null
New-ItemProperty -Path $ServiceKey -Name 'SupportedFeatures' -PropertyType DWord -Value 1 -Force | Out-Null
New-Item -Path "$ServiceKey\Instances" -Force | Out-Null
New-ItemProperty -Path "$ServiceKey\Instances" -Name 'DefaultInstance' -PropertyType String -Value $ServiceName -Force | Out-Null
New-Item -Path "$ServiceKey\Instances\$ServiceName" -Force | Out-Null
New-ItemProperty -Path "$ServiceKey\Instances\$ServiceName" -Name 'Altitude' -PropertyType String -Value $Altitude -Force | Out-Null
New-ItemProperty -Path "$ServiceKey\Instances\$ServiceName" -Name 'Flags' -PropertyType DWord -Value 0 -Force | Out-Null

if (-not (Test-Path $ConfigKey)) { New-Item -Path $ConfigKey -Force | Out-Null }
New-ItemProperty -Path $ConfigKey -Name 'InstallPathNT' -PropertyType String -Value $ntPrefix -Force | Out-Null
New-ItemProperty -Path $ConfigKey -Name 'Enabled' -PropertyType DWord -Value 1 -Force | Out-Null

& fltmc.exe unload $ServiceName 2>$null | Out-Null
$startOut = (& sc.exe start $ServiceName 2>&1 | Out-String).Trim()
Start-Sleep -Milliseconds 700
if (-not (Test-ServiceRunning)) {
  $altOut = (& fltmc.exe load $ServiceName 2>&1 | Out-String).Trim()
  Start-Sleep -Milliseconds 700
  $startOut = ($startOut + "`n" + $altOut).Trim()
}

if (Test-ServiceRunning) {
  Write-Host "ArchiveGuard rodando. InstallPathNT = $ntPrefix"
  Write-Host 'Confira com: fltmc filters'
  exit 0
}

Write-Host 'ERRO: servico e configuracao criados, mas o driver nao iniciou.'
Write-Host $startOut
Write-Host 'Saida do servico:'
Write-Host ((& sc.exe query $ServiceName 2>&1 | Out-String).Trim())
Write-Host 'Sem assinatura de kernel valida (EV/atestada) o carregamento e recusado com Secure Boot ligado.'
exit 1
