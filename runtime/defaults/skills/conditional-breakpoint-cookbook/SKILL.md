---
id: conditional-breakpoint-cookbook
name: Conditional Breakpoint Cookbook
description: Ative quando BP normal para demais. Use breakpoints condicionais/logging para filtrar por arg, string, registrador, contador, thread.
---

# Conditional Breakpoint Cookbook

## x64dbg
- Break only when: `arg.get(0) == 0x1234`
- String arg (ANSI): `strstr(utf8(arg.get(1)), "license")`
- Hit count: `break.condition == 5` (ou use pass count)
- Log: breakpoint action = Log `{x:cip} rcx={rcx} rdx={rdx}`

## WinDbg
- `bp kernel32!CreateFileW "da poi(@rcx); g"` (log filename)
- Condicional: `.if (poi(@rcx) == 0x...) {} .else {gc}`

## Frida
```js
Interceptor.attach(ptr, { onEnter(a){ const s=a[0].readUtf16String(); if(s && s.includes('license')) console.log('hit', s); }});
```

## Casos de uso
- `CreateFileW` só quando path contém "license".
- `RegQueryValueEx` só quando value name contém "Trial".
- `strcmp/memcmp` só quando buffer parece serial.
- Parar só na thread do UI.

## Regra
- Filtrar agressivo pra não travar o app/PC.

