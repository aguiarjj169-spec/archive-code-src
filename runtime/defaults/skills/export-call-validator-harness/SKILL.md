---
id: export-call-validator-harness
name: Export/Function Call Harness
description: Ative quando precisa testar funcao de licenca isolada (DLL export, funcao interna) com harness rapido para validar patch/keygen.
---

# Export/Function Call Harness

## Quando usar
- DLL com export de validação.
- Função pura (serial -> bool).
- Quer testar rápido sem abrir UI.

## Harness (conceito)
- C: `LoadLibrary` + `GetProcAddress` + chamar função.
- Python ctypes: carregar DLL e chamar.
- Frida: `new NativeFunction(ptr, 'int', ['pointer'])`.

## Uso
- Validar keygen.
- Confirmar convenção de retorno.
- Brute controlado em keyspace pequeno.

## Regra
- Isolar efeito: função não deve ter side-effects perigosos.
- Rodar em cópia/lab.

