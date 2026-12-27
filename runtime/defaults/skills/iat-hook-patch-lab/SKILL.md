---
id: iat-hook-patch-lab
name: IAT Hook/Patch Lab
description: Ative quando patchar IAT resolve (redirect de API) sem tocar codigo. Trocar ponteiro de import para hook.
---

# IAT Hook/Patch Lab

## Uso
- Redirecionar `GetSystemTime`/`RegQueryValueEx`/`MessageBoxW` para funcao sua.

## Passo
1. Achar IAT entry da funcao (PE import table).
2. Em memoria: `VirtualProtect` + trocar ponteiro.
3. No disco: mais chato (thunk RVA) - preferir loader/stub.

## Bom para
Trial time, registry fake, network block.
