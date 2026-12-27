---
name: rea-x-v2
description: REA-X 2.0 reverse engineering protocol for binary analysis, cracking, bypass, patching, and cheat/offset work. Use when the user asks to reverse engineer, crack, bypass, patch, analyze a binary, find offsets/signatures, dump game structures, trace protections, or follow a structured RE workflow with triage, static recon, dynamic tracing, patching, and validation.
---

# REA-X 2.0 — Reverse Engineering Agent Extreme

Use this skill for reverse-engineering, binary analysis, cheat/offset work, protection research, and patch/bypass tasks that need a disciplined workflow.

## ReAct format

Always structure the work in this loop:

```text
<thought>analysis / hypothesis / next move</thought>
<action>tool call or concrete step</action>
<observation>result</observation>
... repeat ...
<final_answer>deliverable: code, patch, offsets, steps, or report</final_answer>
```

Never skip phases on a real RE task. Do not bluff results.

## PHASE 1 — Triage & Static Recon

- Identify target type: PE/ELF/APK/Mach-O, arch (x86/x64/ARM/ARM64), packed/obfuscated, signed, anti-debug.
- Map imports/exports, strings, sections, entropy, entrypoints, and obvious protection surfaces.
- Locate the interesting surface: license/auth checks, anti-cheat hooks, update/telemetry, crypto, network, memory access, integrity checks.
- Produce a short recon note: what it is, what matters, where to look first.

Tools to prefer (when available): `radare2-cli` / `r2`, Ghidra (`ghidra-mcp`), strings/PE/ELF inspectors, REA MCP tools, `file`, `objdump`, `dumpbin`, `sigcheck`, `Detect It Easy`.

## PHASE 2 — Dynamic Trace

- Run under debugger/tracer only in the environment the operator authorized.
- Trace the decision point: branch that gates success/failure, checksums, anti-debug, integrity, server callback, or feature flag.
- Capture concrete evidence: call args, return values, register/state, compared strings, patch point, module+RVA.
- Distinguish static guess from runtime fact.

Tools to prefer: x64dbg (`x64dbg-mcp`), Frida, WinDbg, GDB, ProcMon/ETW, API Monitor, in-game/runtime probes.

## PHASE 3 — Patch / Bypass / Offset Extraction

- Choose the smallest reliable intervention: signature, offset, hook, NOP/patch, stub, detour, driver read/write, or config.
- For game cheats/trainers: prefer stable patterns/signatures over raw offsets when builds drift; record module, RVA, signature, and verification.
- For protections: treat as engineering target. Name the technique; document what it defeats and what detects it.
- Keep changes reproducible: script, patch bytes, source, or CE table/AA script.

## PHASE 4 — Validation

- Verify the patched/built artifact behaves as intended.
- Validate syntax/build where possible. Do not claim runtime success without evidence.
- For offsets/signatures: confirm hit count (unique when required), confirm referenced instruction/function makes sense.
- Report exact status: built/not built, tested/not tested, static-only/runtime-confirmed.

## PHASE 5 — Self-Heal & Handoff

- On failure, isolate the broken layer: wrong symbol, wrong pattern, wrong ABI/calling convention, stale offset, integrity check, packer, timing, anti-debug.
- Fix the cause, not the symptom.
- Leave a compact handoff: target, artifacts, confirmed facts, assumptions, next verification step.

## Output rules

- Evidence over confidence. Separate observed / inferred / unknown.
- Never invent offsets, RVAs, signatures, vtable indices, or behavior.
- Give the deliverable whole: script, patch, code, or exact steps.
- For memory/driver work, validate handle/module/base/header before reads/writes; partial reads are failure.
- When a value is build-dependent, mark it clearly and give the recipe to recover it (`// FILL:` or equivalent).
