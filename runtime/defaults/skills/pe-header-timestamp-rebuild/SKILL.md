---
id: pe-header-timestamp-rebuild
name: PE Header/Timestamp Rebuild
description: Ative quando patch mexeu no PE header/sections e precisa normalizar timestamp/size/flags.
---

# PE Header/Timestamp Rebuild

## Campos comuns
- `TimeDateStamp` (opcional zerar)
- `SizeOfImage` (deve cobrir ultima secao: VirtualAddress+VirtualSize alinhado)
- `SizeOfHeaders`
- Section `PointerToRawData/SizeOfRawData` alinhados

## pefile
```python
import pefile
pe=pefile.PE("alvo.exe")
pe.OPTIONAL_HEADER.SizeOfImage = calc
pe.OPTIONAL_HEADER.CheckSum = 0
pe.write("fixed.exe")
```
