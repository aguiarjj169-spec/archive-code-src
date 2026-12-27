---
id: anti-debug-bypass-quick
name: Anti-Debug Bypass Quick Pack
description: Ative quando debugger/anexar/tracing e bloqueado (IsDebuggerPresent, NtQueryInformationProcess, timing, traps). Aplicar bypass seletivo.
---

# Anti-Debug Bypass Quick Pack

## Checks comuns
- `IsDebuggerPresent`, `CheckRemoteDebuggerPresent`
- `NtQueryInformationProcess` (ProcessDebugPort/Flags/ObjectHandle)
- `NtSetInformationThread` (HideThreadFromDebugger)
- `OutputDebugString` timing
- `RDTSC`/`QueryPerformanceCounter` delta
- PEB.BeingDebugged / NtGlobalFlag / HeapFlags
- INT3/INT2D/close invalid handle

## Bypass rápido
- x64dbg: ScyllaHide/TitanHide profile.
- Frida: hook APIs e forçar retorno.
- Patch: NOP/jmp sobre check.

## Cuidado
- Não desativar tudo cego; alguns checks fazem init.
- Bypass seletivo e teste após cada mudança.

