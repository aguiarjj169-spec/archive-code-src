---
id: runtime-memory-patcher
name: Runtime Memory Patcher
description: Ative quando patch em disco nao pega (packer, self-check, decrypt em runtime). Aplique patch em memoria no momento certo (apos unpack/init).
---

# Runtime Memory Patcher

## Quando usar
- Patch no arquivo funciona no disco mas app reverte/crasha.
- Binário packed/virtualizado: bytes reais só existem em runtime.
- Self-check repara bytes.

## Estratégia
1. Achar momento certo: após unpack/OEP, antes do check.
2. Achar endereço em memória (RVA + module base).
3. Aplicar patch:
   - `VirtualProtect` -> RWX/RW
   - escrever bytes
   - restaurar proteção
4. Automatizar: loader, script Frida, dll injetada, cheat engine script.

## Gatilhos de timing
- Breakpoint em `VirtualProtect`, `LoadLibrary`, `CreateThread`, entry.
- Hook pós-init.
- Pattern scan em memória (AOB) em vez de endereço fixo.

## Exemplo (Frida)
```js
const base = Process.getModuleByName('target.exe').base;
const addr = base.add(0x12345); // RVA
Memory.patchCode(addr, 2, code => { code.writeU8(0xEB); code.add(1).writeU8(0x05); });
```

## Riscos
- ASLR/RVA muda por build.
- Timing errado = patch antes do decrypt (perde) ou depois do check (tarde).
- Proteção re-checa periodicamente (precisa patch recorrente ou matar check).

