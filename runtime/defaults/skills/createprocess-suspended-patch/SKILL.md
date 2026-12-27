---
id: createprocess-suspended-patch
name: CreateProcess Suspended Patch
description: Ative para iniciar alvo suspenso e patchar antes de rodar (anti-tamper/startup checks).
---

# CreateProcess Suspended Patch

## Uso
- Check roda no startup antes de voce attachar.
- Precisa patchar memoria no entrypoint.

## Fluxo
1. `CreateProcess` com `CREATE_SUSPENDED`.
2. Ler/patchar bytes no EP ou no gate.
3. `ResumeThread`.

## PowerShell/C# snippet (conceito)
Criar processo suspenso, WriteProcessMemory no RVA, ResumeThread.
Sempre validar endereco/bytes originais.
