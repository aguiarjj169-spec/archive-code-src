---
id: badboy-string-xref-lab
name: Badboy String -> Xref -> Gate Lab
description: Ative automaticamente quando houver mensagem de erro como serial invalido, license invalid, expired, unauthorized, nag, blocked, ou qualquer 'badboy'. Ache a string, xref, decisao e ponto de patch. Cobre 30% dos cracks simples/medios.
---

# Badboy String -> Xref -> Gate Lab

## Quando usar (auto)
- Erro: "invalid license/serial/key", "expired", "trial", "unauthorized", "not activated", "blocked".
- Popup/nag antes do bloqueio.
- Qualquer texto de falha visível na UI.

## Fluxo (rápido)
1. **Capturar o badboy**: texto exato, screenshot mental, idioma, quando aparece (startup, clique, timer).
2. **Achar a string**:
   - `strings`/Ghidra String Search/REA string scan/x64dbg Search for > All Modules > String references.
   - Se não achar ASCII, tentar UTF-16LE.
3. **Xref**: achar quem referencia a string (função que monta a mensagem).
4. **Subir pro decisor**: identificar `test/cmp/jcc` que escolhe badboy vs goodboy.
5. **Confirmar o gate**: breakpoint no decisor; ver registradores/stack/retorno.
6. **Patch mínimo**:
   - inverter branch (`74<->75`, `75<->74`, `7E<->7F`, etc.) OU
   - forçar retorno (`B0 01 C3` / `31 C0 C3` conforme convenção) OU
   - NOP do jump para badboy (só se seguro).
7. **Validar**: badboy some, goodboy abre, função real funciona, restart ok.

## Saída esperada
- Offset/RVA/VA + bytes antes/depois.
- Função/label (se houver).
- Risco de falso positivo (patch não pode liberar feature quebrada).

## Armadilhas
- String só visual; gate real é outro.
- Múltiplos checks (patch um, outro pega). Ver `self-heal-redundancy-killer`.
- Proteção/CRC: patch reverte. Ver `anti-tamper-patcher`.

