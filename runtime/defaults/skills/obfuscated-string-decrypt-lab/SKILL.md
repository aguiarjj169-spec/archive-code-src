---
id: obfuscated-string-decrypt-lab
name: Obfuscated String Decrypt Lab
description: Ative quando strings importantes (licenca, erro, URL) estao ofuscadas/xoradas/encriptadas/stack strings. Recupere no runtime ou decompile a rotina.
---

# Obfuscated String Decrypt Lab

## Sinais
- Sem strings úteis no binário.
- Strings aparecem só em runtime.
- XOR simples, stack strings, RC4/AES custom, base64+decode.

## Técnicas
1. **Runtime**: BP em APIs que recebem a string pronta (MessageBox, strcmp, RegQuery, WinHttp). Leia o argumento já decodado.
2. **Stack strings**: no Ghidra, ver sequência de `mov byte [rbp-x], 'L'...` e reconstruir.
3. **XOR loop**: achar loop pequeno que xor com constante -> reimplementar em Python.
4. **Decrypt rotinas**: xref de buffers estranhos; decompilar e portar.
5. **Flare-FLOSS / strings2**: tentativa automática (quando disponível).

## Saída
- String decodada + onde é usada + xref.
- Script de decode (se repetível).

