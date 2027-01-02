"""reagent.tools — deterministic RE operations used by the command line."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from . import engines, il2cpp, offsets as offset_io, pe, retools, sdk
from .winmem import Process, WinMemError, find_processes, list_processes

ROOT = Path(__file__).resolve().parent.parent
LOGS = ROOT / "logs"


def _plausible_ptr(p: int) -> bool:
    return 0x10000 <= p < 0x7FFFFFFEFFFF and (p & 0x7) == 0


def op_resolve_chain(target, module: str, static: str, offsets: list | None = None,
                     read_size: int = 0) -> dict:
    """Validate a static pointer chain live: addr = module+static; for off: addr = ptr+off."""
    steps: list[dict] = []
    try:
        with _proc(target) as p:
            mod = p.module(module)
            addr = mod.base + _addr(static, p)
            steps.append({"step": "module+static", "module": module,
                          "module_base": f"0x{mod.base:x}", "address": f"0x{addr:x}"})
            for i, off in enumerate(offsets or []):
                off_v = _addr(off) if not isinstance(off, int) else off
                raw = p.try_read(addr, 8)
                if raw is None:
                    return {"ok": False, "pid": p.pid, "error": f"unreadable pointer at step {i}",
                            "failed_address": f"0x{addr:x}", "steps": steps}
                ptr = int.from_bytes(raw, "little")
                if not _plausible_ptr(ptr):
                    return {"ok": False, "pid": p.pid,
                            "error": f"implausible pointer 0x{ptr:x} at step {i}",
                            "failed_address": f"0x{addr:x}", "pointer": f"0x{ptr:x}",
                            "steps": steps}
                nxt = ptr + off_v
                steps.append({"step": i, "read_at": f"0x{addr:x}", "pointer": f"0x{ptr:x}",
                              "offset": f"0x{off_v:x}", "address": f"0x{nxt:x}"})
                addr = nxt
            result: dict = {"ok": True, "pid": p.pid, "address": f"0x{addr:x}",
                            "module_base": f"0x{mod.base:x}", "steps": steps}
            if read_size and read_size > 0:
                data = p.try_read(addr, int(read_size))
                if data is None:
                    result.update({"ok": False, "error": "final address unreadable",
                                   "read_size": int(read_size)})
                    return result
                result["read"] = {"size": len(data), "hex": data.hex(" "),
                                  "u64": int.from_bytes(data[:8].ljust(8, b"\0"), "little")
                                  if len(data) >= 8 else None}
                if len(data) >= 8:
                    result["read"]["u64"] = f"0x{result['read']['u64']:x}"
    except (WinMemError, ValueError) as e:
        return {"error": str(e), "steps": steps}
    return result


def _addr(expr: str | int, proc: Process | None = None) -> int:
    """Accept 0x..., decimal, or 'module+0x1234'."""
    if isinstance(expr, int):
        return expr
    s = str(expr).strip()
    if "+" in s:
        mod, off = s.split("+", 1)
        if proc is None:
            raise ValueError("module-relative address needs a process")
        return proc.module(mod.strip()).base + int(off.strip(), 0)
    return int(s, 0)


def _proc(target: str | int, *, write: bool = False) -> Process:
    return Process(str(target), write=write)


def _err(step: str) -> dict:
    import ctypes
    return {"error": step, "winerror": ctypes.get_last_error()}


def op_list_processes(filter: str = "") -> dict:
    items = list_processes()
    if filter:
        f = filter.lower()
        items = [p for p in items if f in p.name.lower() or f == str(p.pid)]
    return {"count": len(items),
            "processes": [{"pid": p.pid, "name": p.name, "threads": p.threads} for p in items]}


def op_modules(target, filter: str = "") -> dict:
    try:
        with _proc(target) as p:
            mods = p.modules()
    except WinMemError as e:
        return {"error": str(e), "step": e.step, "winerror": e.code}
    if filter:
        f = filter.lower()
        mods = [m for m in mods if f in m.name.lower()]
    return {"pid": p.pid, "name": p.info.name, "count": len(mods),
            "modules": [{"name": m.name, "base": f"0x{m.base:x}",
                         "size": f"0x{m.size:x}", "path": m.path} for m in mods]}


def op_detect_engine(target) -> dict:
    try:
        with _proc(target) as p:
            return engines.detect_process(p)
    except WinMemError as e:
        return {"error": str(e), "step": e.step, "winerror": e.code}


def op_read_memory(target, address: str, size: int, module: str = "") -> dict:
    try:
        with _proc(target) as p:
            if module and "+" not in str(address):
                # "module" + relative offset, e.g. address="0x1A2B3C"
                addr = p.module(module).base + _addr(address)
            else:
                addr = _addr(address, p)
            data = p.read(addr, int(size))
    except (WinMemError, ValueError) as e:
        return {"error": str(e)}
    return {"pid": p.pid, "address": f"0x{addr:x}", "size": len(data),
            "hex": data.hex(" "), "ascii": "".join(chr(b) if 32 <= b < 127 else "." for b in data),
            "bytes_sha256": hashlib.sha256(data).hexdigest()}


def op_scan_pattern(target, pattern: str, module: str = "", max_results: int = 32) -> dict:
    try:
        with _proc(target) as p:
            hits = p.scan_pattern(pattern, module=module or None,
                                  max_results=int(max_results))
    except (WinMemError, ValueError) as e:
        return {"error": str(e)}
    return {"pid": p.pid, "pattern": pattern, "module": module or None,
            "count": len(hits), "hits": hits}


def op_dump_module(target, module: str, out_path: str) -> dict:
    try:
        with _proc(target) as p:
            m = p.module(module)
            data = p.read(m.base, m.size)
    except WinMemError as e:
        return {"error": str(e), "step": e.step, "winerror": e.code}
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    return {"path": str(out), "bytes": len(data), "module_base": f"0x{m.base:x}",
            "sha256": hashlib.sha256(data).hexdigest()}


def op_pointer_chains(target, module: str, target_address: str = "",
                      target_offset: str = "", max_depth: int = 3,
                      max_offset: int = 0x400) -> dict:
    try:
        with _proc(target) as p:
            if target_address:
                addr = _addr(target_address, p)
            elif target_offset:
                m = p.module(module)
                addr = m.base + _addr(target_offset)
            else:
                return {"error": "give target_address or target_offset"}
            chains = p.pointer_chains(addr, module=module or None, max_depth=int(max_depth),
                                      max_offset=int(max_offset))
    except (WinMemError, ValueError) as e:
        return {"error": str(e)}
    return {"pid": p.pid, "target": f"0x{addr:x}", "depth": int(max_depth),
            "max_offset": f"0x{int(max_offset):x}", "count": len(chains), "chains": chains}


def op_strings_file(path: str, needle: str = "", min_len: int = 6,
                    limit: int = 64) -> dict:
    try:
        data = Path(path).read_bytes()
    except OSError as e:
        return {"error": str(e)}
    if needle:
        hits = pe.search_strings(data, needle, min_len=min_len, limit=int(limit))
    else:
        hits = []
        for off, kind, text in pe.extract_strings(data, min_len):
            hits.append({"offset": f"0x{off:x}", "kind": kind, "text": text[:240]})
            if len(hits) >= int(limit):
                break
    return {"path": path, "count": len(hits), "strings": hits}


def op_analyze_pe(path: str) -> dict:
    try:
        p = pe.PE.from_file(path)
    except (OSError, ValueError) as e:
        return {"error": str(e)}
    return p.summary()


def op_xrefs(path: str, target: str, max_results: int = 64) -> dict:
    try:
        p = pe.PE.from_file(path)
    except (OSError, ValueError) as e:
        return {"error": str(e)}
    t = int(str(target), 0)
    rva = t - p.image_base if t >= p.image_base else t
    hits = pe.find_xrefs(p, rva, max_results=int(max_results))
    return {"path": path, "target_rva": f"0x{rva:x}", "count": len(hits),
            "note": "RIP-relative displacement candidates; confirm instruction in a disassembler",
            "xrefs": hits}


def op_il2cpp_dump(path: str, class_filter: str = "", include_methods: bool = False,
                   max_classes: int = 40) -> dict:
    try:
        classes = il2cpp.load(path)
    except OSError as e:
        return {"error": str(e)}
    selected = il2cpp.find_classes(classes, class_filter) if class_filter else classes
    return {"path": path, "classes_total": len(classes),
            "classes_matched": len(selected),
            "classes": [il2cpp.class_report(c, include_methods=include_methods)
                        for c in selected[:int(max_classes)]]}


def op_save_offsets(name: str, offsets: dict, out_dir: str = "") -> dict:
    out = Path(out_dir) if out_dir else ROOT / "offsets"
    try:
        return offset_io.save_offsets(name, offsets, out)
    except (TypeError, ValueError, OSError) as e:
        return {"error": str(e)}


def op_detect_tools() -> dict:
    try:
        return retools.detect_tools()
    except OSError as e:
        return {"error": str(e)}


def op_ghidra_import(path: str, project_dir: str = "", project_name: str = "",
                     out_dir: str = "", base: str = "", loader: str = "",
                     timeout: float = 1800.0, analysis_timeout: int = 3600,
                     max_cpu: int = 4, overwrite: bool = True) -> dict:
    return retools.ghidra_import(
        path, project_dir=project_dir, project_name=project_name, out_dir=out_dir,
        base=base, loader=loader, timeout=timeout, analysis_timeout=analysis_timeout,
        max_cpu=max_cpu, overwrite=overwrite)


def op_ghidra_export(project_dir: str, out_dir: str = "", program: str = "",
                     project_name: str = "", timeout: float = 600.0,
                     read_only: bool = True) -> dict:
    out = out_dir or str(ROOT / "artifacts" / "ghidra_export")
    return retools.ghidra_export(project_dir, out, program=program,
                                 project_name=project_name, timeout=timeout,
                                 read_only=read_only)


def op_ghidra_decompile(project_dir: str, targets, out_dir: str = "", program: str = "",
                        project_name: str = "", timeout: float = 900.0,
                        read_only: bool = True) -> dict:
    out = out_dir or str(ROOT / "artifacts" / "ghidra_decompile")
    return retools.ghidra_decompile(project_dir, targets, out, program=program,
                                    project_name=project_name, timeout=timeout,
                                    read_only=read_only)


def op_sdk_dump(source: str, out_dir: str = "", name: str = "", engine: str = "auto",
                class_filter: str = "", max_classes: int = 50,
                all_classes: bool = False) -> dict:
    return sdk.dump_sdk(source, out_dir=out_dir, name=name, engine=engine,
                        class_filter=class_filter, max_classes=max_classes,
                        all_classes=all_classes)


def op_export_artifact(kind: str, out_path: str = "", config: dict | None = None,
                       config_path: str = "") -> dict:
    return retools.export_artifact(kind, out_path=out_path, config=config,
                                   config_path=config_path)
