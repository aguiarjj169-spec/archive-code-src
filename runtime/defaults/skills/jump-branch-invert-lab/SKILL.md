---
id: jump-branch-invert-lab
name: Jump/Branch Invert Lab
description: Ative quando o crack depende de inverter condicao (JZ/JNZ/JE/JNE/JB/JA/JS/JNS/JGE/JLE). Escolha o flip seguro, confirme semantica e valide good/bad path.
---

# Jump/Branch Invert Lab

## Quando usar
- Decisão booleana clara (sucesso/falha, licenciado/não, expirado/não).
- `cmp/test` seguido de `jcc`.
- Badboy/goodboy próximos.

## Mapa rápido de flips
- `74` JE/JZ  <-> `75` JNE/JNZ
- `7C` JL     <-> `7D` JGE
- `7E` JLE    <-> `7F` JG
- `72` JB/JC  <-> `73` JAE/JNC
- `76` JBE    <-> `77` JA
- `71` JNO    <-> `70` JO
- `78` JS     <-> `79` JNS
- `EB` JMP    (não inverter; é salto incondicional)
- Versões longas: `0F 84/85/8C/8D/8E/8F/...` (inverter segundo byte no mesmo par)

## Procedimento
1. Confirmar qual lado é badboy e qual é goodboy (não chutar).
2. Ler 2-5 instruções antes/depois pra entender semântica.
3. Preferir flip no ponto mais perto do "resultado final" (menos efeito colateral).
4. Aplicar 1 byte (short) ou 1 byte no opcode longo.
5. Testar: caminho bom + caminho ruim (se possível) + restart.

## Riscos
- Inverter cedo demais pode liberar com estado inválido.
- Condição compartilhada por outras features.
- Se CRC/self-check existe, combinar com `anti-tamper-patcher`.

