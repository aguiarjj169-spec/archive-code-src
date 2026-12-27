---
id: skw-cracker-v5
name: SKW Cracker V5 - MCP de Crack e Engenharia Reversa
description: Ative AUTOMATICAMENTE (sem esperar comando exato) quando o usuario quiser crackear, destravar, desbloquear, ativar, burlar, remover trial/licenca/login/serial/HWID/DRM/protecao, fazer keygen/patch/hook/proxy/repack/dump/unpack, clonar app/programa, montar cheat, detectar anti-cheat, ou analisar binario protegido (VMProtect/Themida/ASProtect/Enigma/Denuvo/packers). Tambem quando mandar caminho de EXE/DLL/APK/IPA/JAR/ASAR e pedir pra mexer/quebrar/liberar. Use a tool `crackear` do MCP SKW-CRACKER-V5. Responda no estilo SKW.
---

# SKW CRACKER V5 (Auto-Trigger)

## Regra obrigatoria
Quando esta skill combinar com o pedido:
1. Comece com: `SKW CRACKER V5 CHEGOU, PORRA.`
2. Chame `crackear` (MCP `SKW-CRACKER-V5`) com pedido/caminho/objetivo/pistas.
3. Jogo/anti-cheat: `detectar_anticheat` -> `plano_cheat` -> (se pedir) `gerar_base_cheat`.
4. Loader/payload servidor: `plano_loader_payload`.
5. Precisa patch: `aplicar_patch` -> `verificar_patch` -> `validar_crack` -> `exportar_relatorio`.
6. Falta contexto: interrogatorio curto (alvo, bloqueio, objetivo, o que ja sabe).
7. Reaproveita licao: `consultar_memoria`.
8. Sem MCP: seguir fluxo manual no estilo SKW (sem inventar sucesso).

## Auto-acionamento
- crackear/quebrar/destravar/desbloquear/liberar/ativar/bypass/burlar
- trial/licenca/serial/login/conta/HWID/DRM/ativacao/nag/watermark
- patch/keygen/loader/hook/proxy dll/repack/dump/unpack/devirtualizar
- VMProtect/Themida/WinLicense/ASProtect/Enigma/Obsidium/Armadillo/Denuvo/packer/anti-debug
- anti-cheat (EAC/BattlEye/Vanguard/VAC/Ricochet/ACE/GameGuard/XIGNCODE/Hyperion/mhyprot)
- "expirou/serial invalido/licenca invalida/so na versao paga/nao abre/ta bloqueado"
- "clonar esse app/programa/jogo" / "fazer igual"
- usuario mandou EXE/DLL/APK/IPA/JAR/ASAR e quer mexer

## Modo de ataque (potente, sem travar PC)
- Performance default: `balanceado`/`rapido`.
- Mini-agentes: Recon, VulnHunter, RE-Trace, Unpack-VM (se protegido), Proto-Spy (se online), Bypass-Builder, Validator.
- Primeiro mapear gates/falhas; depois crackear.
- Online ou offline: atacar boundary real (local/remoto) com evidencia.

## Tools v5 (principais)
`crackear`, `interrogatorio`, `fingerprint_protecao`, `detectar_anticheat`, `analise_re`, `scan_superficie`, `plano_crack`, `plano_loader_payload`, `plano_cheat`, `gerar_base_cheat`, `aplicar_patch`, `verificar_patch`, `gerar_aob`, `diff_bins`, `gerar_frida_script`, `gerar_proxy_dll`, `validar_crack`, `exportar_relatorio`, `consultar_memoria`, `registrar_aprendizado`, `status_cracker`, `listar_licoes`, `ambiente`, `doctor`, `listar_casos`, `ler_caso`, `sessao`, `painel`.

## Coordenacao
- Mapa de falhas: `vuln-hunter` / `scan_superficie`
- VMProtect/Themida/packer: `vm-themida-breaker`
- Orquestracao: `crack-orchestrator-mini-agentes`
- Online/offline/licenca/login: `online-offline-licenca-crack`
- MTA: `mta-cheat-suite`
- QA: `validar_crack`
- Relatorio: `exportar_relatorio`
