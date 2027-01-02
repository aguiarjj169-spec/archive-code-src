<#
.SYNOPSIS
  Liga ou desliga as exclusoes do Microsoft Defender para o Archive Code.

.DESCRIPTION
  O Archive Code carrega runtime com node/opencode-cli, skills de pentest e o Arsenal de
  engenharia reversa (Ghidra, x64dbg, dnSpy...). O motor do Defender marca parte disso
  como falso positivo. Este helper adiciona a pasta de instalacao, o perfil do app, a
  configuracao e a pasta temporaria do opencode em Exclusions\Paths.

  Sem privilegio de administrador, a alteracao relanca o proprio script elevado
  (Start-Process -Verb RunAs) e devolve o resultado em JSON. O resultado tambem e
  gravado em -JsonOut quando informado.

  Uso direto (o script e local, nao precisa baixar politica de execucao):
    powershell -ExecutionPolicy RemoteSigned -File tools\defender-exclusion.ps1
    powershell -ExecutionPolicy RemoteSigned -File tools\defender-exclusion.ps1 -Remove
    powershell -ExecutionPolicy RemoteSigned -File tools\defender-exclusion.ps1 -Status

  Exit codes: 0 ok; 1 falha na operacao; 2 elevacao negada/cancelada ou sem resultado;
  3 sem administrador com -NoElevate.
#>
[CmdletBinding()]
param(
  [string]$Install = '',
  [switch]$Remove,
  [switch]$Status,
  [string]$JsonOut = '',
  [switch]$NoElevate
)

$ErrorActionPreference = 'Stop'

if (-not $Install) { $Install = Join-Path $env:LOCALAPPDATA 'Programs\ArchiveOpencode' }
try { $installFull = [IO.Path]::GetFullPath($Install).TrimEnd('\') } catch { $installFull = $Install }
$action = if ($Status) { 'status' } elseif ($Remove) { 'remove' } else { 'add' }

$targets = New-Object System.Collections.Generic.List[string]
function Add-Target([string]$Path) {
  if (-not $Path) { return }
  try { $full = [IO.Path]::GetFullPath($Path).TrimEnd('\') } catch { return }
  foreach ($existing in $targets) {
    if ($existing.ToLowerInvariant() -eq $full.ToLowerInvariant()) { return }
  }
  $targets.Add($full)
}
Add-Target $installFull
Add-Target (Join-Path $env:APPDATA 'ai.archive.desktop')
Add-Target (Join-Path $env:USERPROFILE '.config\archive')
Add-Target (Join-Path $env:TEMP 'opencode')

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

function Normalize-Path([string]$Path) {
  if (-not $Path) { return '' }
  try { $Path = [IO.Path]::GetFullPath($Path) } catch { }
  return $Path.TrimEnd('\').ToLowerInvariant()
}

# Devolve $null quando o Windows nao entrega a lista (usuario comum recebe a string
# "N/A: Must be an administrator to view exclusions" em vez de erro).
function Read-Exclusions {
  try {
    $pref = Get-MpPreference -ErrorAction Stop
  } catch {
    return $null
  }
  $list = New-Object System.Collections.Generic.List[string]
  if ($null -ne $pref.ExclusionPath) {
    foreach ($entry in @($pref.ExclusionPath)) {
      $text = [string]$entry
      if ($text -match '^N/A') { return $null }
      if ($text) { $list.Add($text) }
    }
  }
  return ,$list.ToArray()
}

function Emit($Result, [int]$Code) {
  $json = $Result | ConvertTo-Json -Depth 6 -Compress
  if ($JsonOut) {
    try {
      $dir = Split-Path -Parent $JsonOut
      if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
      [IO.File]::WriteAllText($JsonOut, $json, (New-Object System.Text.UTF8Encoding($false)))
    } catch { }
  }
  [Console]::Out.WriteLine($json)
  exit $Code
}

function Build-Result([bool]$Ok, [string]$ErrorText, [string[]]$Exclusions, [int]$Code) {
  $normalized = @()
  if ($null -ne $Exclusions) {
    foreach ($entry in @($Exclusions)) {
      $n = Normalize-Path ([string]$entry)
      if ($n) { $normalized += $n }
    }
  }
  $targetNorm = @()
  foreach ($t in $targets) { $targetNorm += (Normalize-Path $t) }
  $applied = @()
  $missing = @()
  if ($null -ne $Exclusions) {
    for ($i = 0; $i -lt $targets.Count; $i++) {
      if ($normalized -contains $targetNorm[$i]) { $applied += $targets[$i] } else { $missing += $targets[$i] }
    }
  }
  $exclusionList = @()
  if ($null -ne $Exclusions) { $exclusionList = @($Exclusions) }
  return @{
    ok = $Ok
    admin = $isAdmin
    action = $action
    install = $installFull
    targets = @($targets.ToArray())
    exclusions = $exclusionList
    applied = @($applied)
    missing = @($missing)
    readable = ($null -ne $Exclusions)
    error = $ErrorText
    at = (Get-Date).ToString('o')
  }
}

# --- Status: nao altera nada e nao pede UAC -------------------------------------------------
if ($action -eq 'status') {
  $current = Read-Exclusions
  if ($null -eq $current) {
    $result = Build-Result $false 'O Windows so mostra as exclusoes do Defender para administrador.' @() 1
    $result.admin = $false
    $result.readable = $false
    Emit $result 0
  }
  $result = Build-Result $true '' $current 0
  Emit $result 0
}

# --- Alteracao: precisa de administrador; sem ele, relanca elevado --------------------------
if (-not $isAdmin) {
  if ($NoElevate) {
    $result = Build-Result $false 'Sem privilegio de administrador para alterar as exclusoes.' @() 3
    $result.applied = @()
    $result.missing = @($targets.ToArray())
    Emit $result 3
  }
  $self = $PSCommandPath
  if (-not $self) { $self = $MyInvocation.MyCommand.Path }
  $tempOut = Join-Path $env:TEMP ('archive-defender-' + [Guid]::NewGuid().ToString('N') + '.json')
  $q = {
    param([string]$Value)
    return '"' + ($Value -replace '"', '\"') + '"'
  }
  $argv = @(
    '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned',
    '-File', (& $q $self),
    '-NoElevate',
    '-Install', (& $q $installFull),
    '-JsonOut', (& $q $tempOut)
  )
  if ($Remove) { $argv += '-Remove' }
  $childCode = $null
  try {
    # Janela visivel de proposito: a alteracao aparece no console com o titulo do Archive Code.
    $proc = Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argv -Wait -PassThru
    if ($null -ne $proc) { $childCode = $proc.ExitCode }
  } catch {
    $message = 'Elevacao negada ou cancelada: ' + $_.Exception.Message
    $result = Build-Result $false $message @() 2
    $result.admin = $false
    $result.applied = @()
    $result.missing = @($targets.ToArray())
    Emit $result 2
  }
  if ($null -eq $childCode) { $childCode = 1 }
  $text = ''
  if (Test-Path -LiteralPath $tempOut) {
    try { $text = [IO.File]::ReadAllText($tempOut) } catch { }
    try { Remove-Item -LiteralPath $tempOut -Force -ErrorAction SilentlyContinue } catch { }
  }
  if (-not $text) {
    $message = 'A etapa elevada nao retornou resultado (codigo ' + $childCode + ').'
    $result = Build-Result $false $message @() 2
    $result.admin = $false
    Emit $result 2
  }
  if ($JsonOut) {
    try {
      $dir = Split-Path -Parent $JsonOut
      if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
      [IO.File]::WriteAllText($JsonOut, $text, (New-Object System.Text.UTF8Encoding($false)))
    } catch { }
  }
  [Console]::Out.WriteLine($text)
  exit $childCode
}

# --- Elevado: aplica a mudanca e confere o estado real ---------------------------------------
try { [Console]::Title = 'Archive Code - exclusoes do Windows Defender' } catch { }
$errors = New-Object System.Collections.Generic.List[string]
if ($action -eq 'add') {
  foreach ($t in $targets) {
    [Console]::Error.WriteLine('Archive Code: adicionando exclusao ' + $t)
    try { Add-MpPreference -ExclusionPath $t -ErrorAction Stop }
    catch { $errors.Add(($t + ': ' + $_.Exception.Message)) }
  }
} else {
  foreach ($t in $targets) {
    [Console]::Error.WriteLine('Archive Code: removendo exclusao ' + $t)
    try { Remove-MpPreference -ExclusionPath $t -ErrorAction Stop }
    catch { $errors.Add(($t + ': ' + $_.Exception.Message)) }
  }
}

$current = Read-Exclusions
if ($null -eq $current) {
  $message = 'Nao foi possivel ler as exclusoes do Defender depois da alteracao.'
  if ($errors.Count -gt 0) { $message = $message + ' ' + ($errors -join ' | ') }
  Emit (Build-Result $false $message @() 1) 1
}

$normalized = @()
foreach ($entry in @($current)) { $normalized += (Normalize-Path ([string]$entry)) }
$missing = @()
foreach ($t in $targets) {
  $present = $normalized -contains (Normalize-Path $t)
  if ($action -eq 'add' -and -not $present) { $missing += $t }
  if ($action -eq 'remove' -and $present) { $missing += $t }
}
$ok = ($missing.Count -eq 0) -and ($errors.Count -eq 0)
$errorText = ''
if ($errors.Count -gt 0) { $errorText = ($errors -join ' | ') }
elseif (-not $ok) {
  if ($action -eq 'add') { $errorText = 'Exclusoes nao confirmadas: ' + ($missing -join ', ') }
  else { $errorText = 'Exclusoes ainda presentes: ' + ($missing -join ', ') }
}
Emit (Build-Result $ok $errorText $current $(if ($ok) { 0 } else { 1 })) $(if ($ok) { 0 } else { 1 })
