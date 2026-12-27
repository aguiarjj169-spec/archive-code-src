---
id: section-permission-unlocker
name: Section Permission Unlocker
description: Ative quando seção e R/X e impede patch. Muda permissões (VirtualProtect/PE header) para RWX/RWX.
---

# Section Permission Unlocker

## Runtime
`VirtualProtect(addr, size, PAGE_EXECUTE_READWRITE, &old)`.

## No arquivo (PE)
Editar `Characteristics` da seção `.text`:
- `0x60000020` (RX) -> `0xE0000020` (RWE) se precisar escrever.
- Usar CFF Explorer/pefile.

## Cuidado
W^X é normal; manter RX apos patch final quando possivel.
