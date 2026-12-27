---
id: hex-pattern-offset-calculator
name: Hex Pattern/Offset Calculator
description: Ative para converter offset (file/RVA/VA) e calcular onde patchar. Evita patch no lugar errado.
---

# Hex/Offset Calculator

## Formulas (PE)
- `RVA = VA - ImageBase`
- `FileOffset = RVA - Section.VirtualAddress + Section.PointerToRawData` (dentro da seção)

## Python
```python
import pefile
pe=pefile.PE("alvo.exe")
va = 0x140012345
rva = va - pe.OPTIONAL_HEADER.ImageBase
off = pe.get_offset_from_rva(rva)
print(hex(rva), hex(off))
```

## Regra
Sempre dizer qual tipo de offset você usou (file/RVA/VA). Confirmar bytes antes de patch.
