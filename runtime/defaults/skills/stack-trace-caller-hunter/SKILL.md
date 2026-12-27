---
id: stack-trace-caller-hunter
name: Stack Trace / Caller Hunter
description: Ative quando achar o ponto de crash/nag/API mas nao souber quem chamou de verdade. Use stack trace/call stack para subir ate o gate real.
---

# Stack Trace / Caller Hunter

## Quando usar
- BP parou em API do Windows (MessageBox, RegQuery, WinHttpSendRequest) mas o gate real está acima.
- Crash/exception dentro de módulo protegido.
- Precisa achar o caller que decide.

## Fluxo
1. Parar no BP/exception.
2. Abrir Call Stack (x64dbg: `Ctrl+K` / WinDbg `k` / Frida backtrace).
3. Ignorar frames de sistema (ntdll/kernelbase/user32).
4. Voltar pro primeiro frame do módulo alvo.
5. Ler a função chamadora: onde ela checa retorno? onde desvia?
6. Nomear função (ghidra/rea) e marcar offset.

## Frida
```js
console.log(Thread.backtrace(this.context, Backtracer.ACCURATE).map(DebugSymbol.fromAddress).join('\n'));
```

## Dica
- Logging BP no caller para ver args/ret sem parar sempre.
- Se stack está quebrada (pack/proteção), use hardware BP + trace curto.

