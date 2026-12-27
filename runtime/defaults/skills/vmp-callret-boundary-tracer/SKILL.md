---
id: vmp-callret-boundary-tracer
name: VMP Call/Ret Boundary Tracer
description: Ative quando VMProtect virtualizou funcao/gate. Trace call->VM->retorno no host, capture args/ret e ataque o boundary (ret/bool/jcc/hook), nunca bytecode VM.
---

# VMP Call/Ret Boundary Tracer

## Quando usar
- VMProtect detectado (`.vmp*`, imports minimos, entrada em secao VM).
- Gate de serial/licenca/trial/HWID roda dentro de VM mas o resultado volta pro host.

## Regra de ouro
- **Nao patchar handlers/bytecode VM.** Patch no host: retorno da call, branch apos retorno, ou hook da API que a VM usa.
- Trabalhar em copia + backup + hash.

## Playbook
1. **Achar boundary**
   - x64dbg: BP em APIs candidatas (MessageBoxW, RegQueryValueExW, GetVolumeInformationW, GetSystemTime, WinHttpSendRequest, BCryptVerifySignature).
   - Quando parar, ver call stack: achar frame que veio de `.vmp*` e voltou pra `.text`/modulo.
   - Alternativa: procurar `CALL` para endereco dentro de `.vmp0/.vmp1` seguido de `TEST EAX,EAX/JZ/JNZ`.
2. **Logar entrada/saida**
   - No call pra VM: log RCX/RDX/R8/R9 (x64) ou stack args (x86).
   - No retorno: log EAX/AL/flags. Rodar 2-3x (serial bom/ruim) pra confirmar semantica.
3. **Escolher patch minimo (host)**
   - `xor eax,eax; ret` (false) / `mov eax,1; ret` (true) / `mov al,1; ret` / inverter `JZ<->JNZ`.
   - x64: manter alinhamento/stack; nao quebrar non-volatile regs.
4. **Se funcao inteira virtualizada**
   - Hook no prologo antes do jump pra VM, ou hook na API de decisao.
5. **Validar**
   - Abrir, testar feature bloqueada, reabrir, testar de novo. Confirmar sem crash.

## Evidencia obrigatoria
- RVA/offset do call boundary, bytes originais/patcheados, valor de retorno observado, teste antes/depois.
