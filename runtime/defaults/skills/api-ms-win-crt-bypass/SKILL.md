---
id: api-ms-win-crt-bypass
name: MSVC CRT Gate Pattern Bypass
description: Ative para gates comuns em binarios MSVC (strcmp/_stricmp, crt checks, security_cookie nao mexer).
---

# MSVC CRT Gate Patterns

## Padrões
- `call strcmp/_stricmp; test eax,eax; jnz bad`
- `call memcmp; test eax,eax; jne bad`
- `__security_check_cookie` NAO patchar (quebra /GS).
- `__acrt_iob_func`/CRT init NAO mexer.

## Dica
Foque na logica do app (funcoes que referenciam strings de licenca), nao no CRT.
