---
id: entrypoint-redirect-cave
name: Entrypoint Redirect / Code Cave Stub
description: Ative quando precisa executar patch/stub antes do EP original (loader inline, hook early, bypass). Cria code cave e redireciona EP.
---

# Entrypoint Redirect / Code Cave Stub

## Uso
- Aplicar patch em memoria antes do app iniciar.
- Inicializar hook/loader sem injector externo.

## Passo
1. Achar cave: espaço zero no fim de seção ou nova seção `.skw` (RX).
2. Salvar bytes originais do EP (min 5/14 bytes).
3. Escrever stub na cave:
   - fazer trabalho (patch/hook)
   - restaurar regs
   - `jmp original_ep`
4. Patch EP: `jmp cave` (E9 rel32 x86/x64 se alcance; senao mov rax+jmp rax).
5. Ajustar PE se criou seção: VirtualSize/RawSize/Characteristics (E0000020 = RX).

## x64 stub (exemplo)
```asm
push rax; push rcx; push rdx; push r8; push r9
; ... patch ...
pop r9; pop r8; pop rdx; pop rcx; pop rax
; executar instrucoes originais roubadas aqui
jmp original_ep
```
Validar: breakpoint no EP, step pelo stub, confirma retorno.
