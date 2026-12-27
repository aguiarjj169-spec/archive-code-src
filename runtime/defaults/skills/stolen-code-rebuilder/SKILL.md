---
id: stolen-code-rebuilder
name: Stolen Code Rebuilder
description: Ative quando OEP/stolen bytes foram roubados por protector (Themida/VMProtect). Recuperar bytes originais antes de dump final.
---

# Stolen Code Rebuilder

## Sintoma
- Dump roda ate certo ponto e crasha.
- OEP parece certo mas primeiras instrucoes fazem lixo / saltam pra lugar errado.
- IAT ok mas funcao de entrada quebrada.

## Passo a passo
1. Identificar onde bytes foram roubados (geralmente inicio de funcoes/APIs ou prologo perto do OEP).
2. Em x64dbg, trace ate o ponto onde o protector executa os bytes roubados (log instrucoes).
3. Copiar bytes reais executados e colar no dump no endereco correto.
4. Repetir para cada stub roubado critico (foco no caminho do gate).
5. Validar: dump abre e chega no gate.

## Dica
- Nao precisa recuperar tudo; so o caminho que importa pro objetivo.
