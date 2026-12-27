---
id: timer-trial-api-hook
name: Timer/Trial API Hook
description: Ative quando trial usa GetTickCount/GetLocalTime/QueryPerformanceCounter/time. Hook ou patch para congelar/enganar tempo.
---

# Timer / Trial API Hook

## APIs alvo
`GetSystemTime`, `GetLocalTime`, `GetSystemTimeAsFileTime`, `GetTickCount`, `GetTickCount64`, `QueryPerformanceCounter`, `time`, `_time64`.

## Estrategias
- x64dbg: BP na API -> ver quem compara -> patch compare/jcc.
- Frida: hook e retornar tempo fixo.
- Patch binario: forcar retorno/valor constante na funcao que calcula "dias restantes".

## Frida (fixar epoch)
```js
const k = Module.getExportByName(null,'GetLocalTime');
Interceptor.attach(k,{onEnter(a){this.p=a[0];},onLeave(){ /* opcional: escrever SYSTEMTIME fixo */ }});
```
Prefira patchar a comparacao do app (menos efeito colateral).
