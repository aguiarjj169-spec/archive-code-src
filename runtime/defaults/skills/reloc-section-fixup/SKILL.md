---
id: reloc-section-fixup
name: Relocation / Base Fixup Lab
description: Ative quando adicionar seção/cave ou mover código quebra por relocations/base (ASLR). Corrige reloc.
---

# Relocation / Base Fixup

## Quando
- Binario com ASLR (`DYNAMIC_BASE`) quebra apos patch em endereco absoluto.
- Nova seção com ponteiros absolutos.

## Regras
- Prefira enderecos RIP-relative (x64) no cave.
- Se usar absoluto: adicionar entry na tabela `.reloc` ou desativar ASLR (nao recomendado).
- Desativar ASLR (ultimo caso): limpar `IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE` no DllCharacteristics.

## Checagem
```python
import pefile
pe=pefile.PE("alvo.exe")
print(hex(pe.OPTIONAL_HEADER.DllCharacteristics))
print(pe.has_relocs())
```
