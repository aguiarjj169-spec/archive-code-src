---
id: pe-checksum-signature-strip
name: PE Checksum/Signature Strip
description: Ative quando patch quebra por assinatura digital/checksum do PE. Remover Authenticode/cert table e recalcular checksum.
---

# PE Checksum / Signature Strip

## Quando usar
- Patch aplicado mas Windows/AV/app recusa por assinatura.
- `WinVerifyTrust` falha ou app checa integridade.

## Passo a passo
1. Backup do binario.
2. Remover assinatura (cert table):
   - `signtool remove /s alvo.exe` (se disponivel) OU zerar `IMAGE_DIRECTORY_ENTRY_SECURITY` (RVA/Size=0) no PE header.
   - Python/pefile:
```python
import pefile
pe=pefile.PE("alvo.exe")
pe.OPTIONAL_HEADER.DATA_DIRECTORY[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_SECURITY']].VirtualAddress=0
pe.OPTIONAL_HEADER.DATA_DIRECTORY[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_SECURITY']].Size=0
pe.OPTIONAL_HEADER.CheckSum=0
pe.write("alvo_nosig.exe")
pe.close()
```
3. Recalcular checksum (opcional, alguns drivers/sys exigem):
   - `editbin /RELEASE /NOLOGO /BIND:PATH= alvo.exe` (VS tools) ou pefile `pe.generate_checksum()`.
4. Validar: `sigcheck -a alvo.exe` / carregar binario.

## Riscos
- Assinatura removida = SmartScreen/AV podem alertar.
- Drivers kernel precisam assinatura valida (outro fluxo).
