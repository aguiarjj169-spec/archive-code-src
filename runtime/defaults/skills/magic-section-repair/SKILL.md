---
id: magic-section-repair
name: Magic Section Repair
description: Ative quando dump Themida/WinLicense fica com secoes .themida/.winlice quebradas, RAW/VirtualSize errado ou permissoes zoada.
---

# Magic Section Repair

## Quando
- Dump nao abre / crasha no loader.
- Secoes do protector sobraram com flags estranhas.

## Passo a passo
1. Abrir dump em CFF Explorer / PE-bear / pefile.
2. Ajustar: VirtualSize/RawSize alinhados, PointerToRawData valido.
3. Secoes do protector: remover ou marcar sem executar, conforme caso.
4. `.text`: RX; `.rdata`: R; `.data`: RW.
5. Fix checksum (opcional). Salvar copia.
6. Testar load.
