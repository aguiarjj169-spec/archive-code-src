---
id: export-forwarder-proxy
name: Export Forwarder Proxy
description: Ative para criar proxy DLL com forwarders para DLL original sem reimplementar funcoes.
---

# Export Forwarder Proxy

## Receita
1. Renomear original: `version.dll` -> `version_orig.dll`.
2. Gerar `.def` com forwards:
```
LIBRARY version
EXPORTS
GetFileVersionInfoA=version_orig.GetFileVersionInfoA
GetFileVersionInfoW=version_orig.GetFileVersionInfoW
```
3. Ou proxy C++ que `LoadLibrary("version_orig.dll")` e `GetProcAddress` nos exports.
4. Colocar proxy no dir do app.

Use `dumpbin /exports original.dll` / `llvm-readobj --coff-exports` pra lista real.
