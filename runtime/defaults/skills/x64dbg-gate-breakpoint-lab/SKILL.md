---
id: x64dbg-gate-breakpoint-lab
name: x64dbg Gate Breakpoint Lab
description: Ative para achar gate de licenca/trial/login no x64dbg com breakpoints estrategicos (API, string, memory, conditional).
---

# x64dbg Gate Breakpoint Lab

## BPs que mais acham gate
### Mensagem/UI
- `MessageBoxA/W`, `MessageBoxExA/W`, `TaskDialog`, `DialogBox*`
- BP -> roda -> quando popup aparecer, ver stack/caller.

### Registro (trial/licenÃ§a)
- `RegOpenKeyExA/W`, `RegQueryValueExA/W`, `RegSetValueExA/W`, `RegCreateKeyExA/W`

### Arquivo (license file)
- `CreateFileA/W`, `ReadFile`, `WriteFile`, `GetPrivateProfileStringA/W`

### Rede (ativaÃ§Ã£o/login)
- `WinHttpSendRequest`, `WinHttpReceiveResponse`, `HttpSendRequestA/W`, `InternetReadFile`, `connect`, `send`, `recv`

### Tempo (trial)
- `GetLocalTime`, `GetSystemTime`, `GetSystemTimeAsFileTime`, `GetTickCount64`

### Hardware/HWID
- `GetVolumeInformationA/W`, `GetAdaptersInfo`, `DeviceIoControl`

### Anti-debug
- `IsDebuggerPresent`, `CheckRemoteDebuggerPresent`, `NtQueryInformationProcess`

## EstratÃ©gia
1. ComeÃ§ar por string/badboy (mais direto).
2. Se nÃ£o tiver string: BP em APIs por categoria.
3. Filtrar por mÃ³dulo (break only on user module / hide system).
4. Quando parar: `Ctrl+K` (call stack) -> voltar pro mÃ³dulo alvo.
5. Achar `cmp/test/jcc` decisor.

## Dicas
- Use ScyllaHide/TitanHide quando anti-debug.
- Logging breakpoints (nÃ£o pausar sempre) para mapear fluxo.
- Conditional BP: sÃ³ quando arg contÃ©m string interessante.


