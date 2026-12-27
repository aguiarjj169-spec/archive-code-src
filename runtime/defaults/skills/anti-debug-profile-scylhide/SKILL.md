---
id: anti-debug-profile-scylhide
name: Anti-Debug Profile (ScyllaHide)
description: Ative quando Themida/VMProtect detecta debugger. Perfil minimo de ScyllaHide/TitanHide por sintoma, sem ligar tudo.
---

# Anti-Debug Profile (ScyllaHide)

## Regra
Ligar o minimo necessario. Tudo ligado pode quebrar o unpack.

## Perfis por sintoma
- **Fecha ao attach**: PEB BeingDebugged, NtGlobalFlag, HeapFlags.
- **NtQueryInformationProcess**: hook QIP (ProcessDebugPort/DebugFlags/ObjectHandle).
- **Timing/RDTSC**: Timing hooks (so se preciso).
- **NtClose/handle invalido**: NtClose hook.
- **Thread hide**: NtSetInformationThread (ThreadHideFromDebugger).

## Passo
1. Comecar com PEB+NtGlobalFlag+HeapFlags.
2. Testar. Se ainda detecta, adicionar 1 categoria por vez.
3. Registrar qual combo funcionou (nota no caso).
