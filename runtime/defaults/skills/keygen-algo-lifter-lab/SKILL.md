---
id: keygen-algo-lifter-lab
name: Keygen Algo Lifter Lab
description: Ative quando o objetivo e keygen/serial valido. Levantar algoritmo de validacao, reimplementar gerador, validar com amostras.
---

# Keygen Algo Lifter Lab

## Quando usar
- Serial/key/activation code local.
- Validação por algoritmo (não servidor puro).
- User quer keygen.

## Fluxo
1. Achar rotina de validação (badboy string, input do serial, compare loop).
2. Entender inputs: username, HWID, email, data, salt, produto.
3. Levantar transformações: soma, xor, mul, tabela, baseN, CRC, hash custom.
4. Reimplementar em Python/C/JS (clean).
5. Gerar 5-10 chaves de teste.
6. Validar no app real.

## Template de entrega
- `algo_notes.md`: o que a rotina faz.
- `keygen.py`: gerador.
- `validate.py` (opcional): validador offline.
- amostras: input -> serial.

## Cuidados
- Não inventar algoritmo: só levantar o que existe.
- Se for RSA/ECDSA/assinatura forte: keygen puro pode ser inviável; trocar por patch do verificador.
- Se depende de HWID, keygen deve receber HWID como input.
- Se check é remoto, keygen local não resolve sozinho.

