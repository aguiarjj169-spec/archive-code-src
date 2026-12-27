---
id: pe-section-patcher
name: PE Section / Header Patcher
description: Ative quando precisar mexer em PE header/sections (RVA/offset, permissao, tamanho, checksum, assinatura quebrada, unpack).
---

# PE Section / Header Patcher

## Casos
- Ajustar seção para caber code cave.
- Tornar seção RX/RWX quando necessário.
- Zerar checksum do PE (Windows não checa na maioria usermode).
- Fixar SizeOfImage/RawSize/VirtualSize após dump.
- Remover assinatura Authenticode se atrapalhar (nota: muda hash).

## Ferramentas/ações
- `pefile`/CFF Explorer/010 Editor.
- Recalcular PE checksum (ou zerar).
- Marcar seção `.text` como writable se patch em runtime não for usado.

## Cuidado
- Não quebrar alinhamento (FileAlignment/SectionAlignment).
- Authenticode: patch invalida assinatura; isso é esperado no crack.
- Drivers/kernel: assinatura importa de verdade.

