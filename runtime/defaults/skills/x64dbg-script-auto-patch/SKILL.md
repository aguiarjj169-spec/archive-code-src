---
id: x64dbg-script-auto-patch
name: x64dbg Script Auto Patch
description: Ative para gerar script x64dbg que aplica patch automaticamente (bytes, NOP, jmp) com log.
---

# x64dbg Script Auto Patch

## Comandos uteis
```
log "[SKW] patch start"
$addr = mod.base("alvo.exe") + 0x1234
setbytes $addr, "90 90 90 90 90"
log "[SKW] patched {p:$addr}"
```
## Template
- resolve modulo/base
- confere bytes originais (`cmp` manual antes)
- escreve bytes
- salva com `patches` (File -> Patch File) quando quiser persistir

Prefira patch em arquivo (backup) depois de validar em memoria.
