---
id: serial-keyspace-bruteforce-lab
name: Serial/Keyspace Bruteforce Lab (Controlado)
description: Ative quando serial e local/curto ou existe gerador parcial e vale brute controlado. Sempre com budget/wordlist/limites para nao travar PC.
---

# Serial/Keyspace Bruteforce Lab (Controlado)

## Quando usar
- Validação local (offline).
- Keyspace pequeno (PIN, 4-8 chars, formato conhecido).
- Você já sabe parte do formato (prefixo, charset, checksum).

## Regras de segurança operacional
- Definir budget: max tentativas, max tempo, max CPU.
- Começar por wordlist/dicionário inteligente, não força cega total.
- Rodar local e monitorar.
- Se for lento: parar e migrar pra RE do algoritmo (`keygen-algo-lifter-lab`).

## Estratégias
- Wordlist: padrões comuns, nomes, datas, prefixo do produto.
- Mask attack: `SKW-????-????` com charset conhecido.
- Mutação: variar checksum/dígito final.
- Instrumentado: chamar a função de validação direto (harness) em vez de UI.

## Quando NÃO usar
- Servidor remoto (lockout/rate limit/conta).
- Keyspace grande (inviável).
- Assinatura RSA forte.

## Saída
- Script harness + charset/mask + resultado (achou/não achou) + próximo passo.

