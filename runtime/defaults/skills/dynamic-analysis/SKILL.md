---
name: dynamic-analysis
description: Dynamic analysis of a binary — emulating a function with unicorn, symbolic execution with angr, Frida instrumentation (tracing, hooking by address, dumping memory), x64dbg debugging driven by MCP or script. Load to learn a runtime value, confirm a branch, recover decrypted data or solve an input constraint.
---
# Dynamic: from least to most intrusive

Rule: only run the target if the user has confirmed it is safe. Otherwise stay within the first two sections (nothing executes natively).

Everything in RVAs: `address = module base + RVA`. The base changes on every launch (ASLR); the static image base comes from `rabin2 -I` (`baddr`).

## 1. Emulating an isolated function (unicorn)
Ideal for a pure routine: string decryption, hash, checksum, key generation.

```python
import lief
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64
from unicorn.x86_const import *

pe = lief.parse("work/samples/target.exe")
base = pe.optional_header.imagebase
mu = Uc(UC_ARCH_X86, UC_MODE_64)
mu.mem_map(base, (pe.virtual_size + 0xfff) & ~0xfff)
for s in pe.sections:
    mu.mem_write(base + s.virtual_address, bytes(s.content))
STACK, BUF = 0x7ff000000000, 0x10000000
mu.mem_map(STACK - 0x100000, 0x100000); mu.mem_map(BUF, 0x10000)
mu.reg_write(UC_X86_REG_RSP, STACK - 0x1000)
mu.mem_write(BUF, b"input\0")
mu.reg_write(UC_X86_REG_RCX, BUF)              # 1st argument (Windows x64 ABI: rcx, rdx, r8, r9)
RET = base                                     # dummy return address
mu.mem_write(STACK - 0x1000, RET.to_bytes(8, "little"))
mu.emu_start(base + 0x1234, RET)               # RVA of the function
print(mu.mem_read(BUF, 64))
```
If the function calls imports (`memcpy`, `strlen`…), set a `UC_HOOK_CODE` hook on the targeted IAT address and simulate the call in Python.

## 2. Solving a constraint (angr)
For "which input reaches this address?" on a validation function.

angr lives in its own environment (dependency conflict with the rest): run scripts with `angr-python script.py`, not `python`.

```python
import angr, claripy
p = angr.Project("work/samples/target.exe", auto_load_libs=False)
base = p.loader.main_object.mapped_base
BUF = 0x10000000
flag = claripy.BVS("flag", 8 * 32)
st = p.factory.call_state(base + 0x1234, BUF, prototype="int f(char *)")   # RVA of the validation function
st.memory.store(BUF, flag)
sm = p.factory.simulation_manager(st)
sm.run()                                    # or sm.explore(find=base + 0x1300, avoid=base + 0x1320)
for s in sm.deadended:                      # states that reached the return: keep those where eax != 0
    if s.solver.satisfiable(extra_constraints=[s.regs.eax != 0]):
        print(s.solver.eval(flag, cast_to=bytes, extra_constraints=[s.regs.eax != 0]))
```
Always give `prototype=`: without it angr guesses the calling convention. The "failed loading unicornlib.dll" message at startup is harmless (missing optional acceleration).
angr explodes on input-dependent loops and large code: start from a `call_state` as close as possible, never from an `entry_state` on a big binary.

## 3. Instrumenting (Frida)
```sh
frida-ps                                   # processes
frida-trace -f target.exe -i "CreateFileW" -i "Reg*"       # trace APIs
frida -f target.exe -l work/projects/<target>/dyn/hook.js   # launch with a script
frida -p <pid> -l hook.js                                 # attach
```
Hooking by address:
```js
const m = Process.getModuleByName("target.exe");
Interceptor.attach(m.base.add(0x1234), {
  onEnter(args) { this.buf = args[0]; console.log("arg0:", args[0].readUtf8String()); },
  onLeave(ret)  { console.log("ret:", ret, hexdump(this.buf, { length: 64 })); }
});
```
The `frida` MCP exposes process enumeration, attaching, and interactive script sessions.

Frida's JavaScript API changes between major versions: on a "not a function" error, check the version (`frida --version`) and the matching docs rather than guessing a variant.

## 4. Debugging (x64dbg)
When hardware breakpoints, stepping, or a Frida-detecting target are needed.

- Run `tools/x64dbg/release/x64/x64dbg.exe` (or `x32/x32dbg.exe` for a 32-bit target). The MCP plugin starts with it; enable the `x64dbg` server in `opencode.json` (see AGENTS.md).
- By Python script without MCP: the `x64dbg-automate` package from the venv (requires its plugin on the x64dbg side).
- Typical sequence: `LoadBinary` → breakpoint on the RVA → `run` → `WaitForPause` → registers / memory → step.

## Returning the result
Observed value + the exact command or script + the module base at the time of observation. Scripts stored in `work/projects/<target>/dyn/`.