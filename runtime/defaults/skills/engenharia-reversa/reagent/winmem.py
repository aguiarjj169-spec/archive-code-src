"""reagent.winmem — Windows process and memory primitives.

Windows 11 x64, Python 3.12, stdlib + ctypes only. Read-only by default;
write access is only requested when Process(..., write=True) is used.
"""

from __future__ import annotations

import ctypes
import ctypes.wintypes as wt
import re
import struct
from dataclasses import dataclass
from typing import Iterator

k32 = ctypes.WinDLL("kernel32", use_last_error=True)

PROCESS_VM_READ = 0x0010
PROCESS_VM_WRITE = 0x0020
PROCESS_VM_OPERATION = 0x0008
PROCESS_QUERY_INFORMATION = 0x0400
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000

TH32CS_SNAPPROCESS = 0x00000002
TH32CS_SNAPMODULE = 0x00000008
TH32CS_SNAPMODULE32 = 0x00000010

MEM_COMMIT = 0x1000
MEM_PRIVATE = 0x20000
MEM_IMAGE = 0x1000000

PAGE_NOACCESS = 0x01
PAGE_READONLY = 0x02
PAGE_READWRITE = 0x04
PAGE_WRITECOPY = 0x08
PAGE_EXECUTE_READ = 0x20
PAGE_EXECUTE_READWRITE = 0x40
PAGE_EXECUTE_WRITECOPY = 0x80
PAGE_GUARD = 0x100
PAGE_NOCACHE = 0x200

READABLE_PROTECT = (
    PAGE_READONLY | PAGE_READWRITE | PAGE_WRITECOPY
    | PAGE_EXECUTE_READ | PAGE_EXECUTE_READWRITE | PAGE_EXECUTE_WRITECOPY
)
WRITABLE_PROTECT = PAGE_READWRITE | PAGE_WRITECOPY | PAGE_EXECUTE_READWRITE | PAGE_EXECUTE_WRITECOPY

INVALID_HANDLE_VALUE = ctypes.c_void_p(-1).value
MAX_PATH = 260


class WinMemError(RuntimeError):
    """Win32 failure with the numeric code preserved."""

    def __init__(self, step: str, code: int | None = None, detail: str = ""):
        self.step = step
        self.code = code
        self.detail = detail
        msg = f"{step} failed"
        if code is not None:
            msg += f" (WinError {code}: {ctypes.FormatError(code).strip()})"
        if detail:
            msg += f": {detail}"
        super().__init__(msg)


class PROCESSENTRY32W(ctypes.Structure):
    _fields_ = [
        ("dwSize", wt.DWORD),
        ("cntUsage", wt.DWORD),
        ("th32ProcessID", wt.DWORD),
        ("th32DefaultHeapID", ctypes.c_void_p),
        ("th32ModuleID", wt.DWORD),
        ("cntThreads", wt.DWORD),
        ("th32ParentProcessID", wt.DWORD),
        ("pcPriClassBase", wt.LONG),
        ("dwFlags", wt.DWORD),
        ("szExeFile", wt.WCHAR * MAX_PATH),
    ]


class MODULEENTRY32W(ctypes.Structure):
    _fields_ = [
        ("dwSize", wt.DWORD),
        ("th32ModuleID", wt.DWORD),
        ("th32ProcessID", wt.DWORD),
        ("GlblcntUsage", wt.DWORD),
        ("ProccntUsage", wt.DWORD),
        ("modBaseAddr", ctypes.c_void_p),
        ("modBaseSize", wt.DWORD),
        ("hModule", wt.HMODULE),
        ("szModule", wt.WCHAR * 256),
        ("szExePath", wt.WCHAR * MAX_PATH),
    ]


class MEMORY_BASIC_INFORMATION64(ctypes.Structure):
    _fields_ = [
        ("BaseAddress", ctypes.c_ulonglong),
        ("AllocationBase", ctypes.c_ulonglong),
        ("AllocationProtect", wt.DWORD),
        ("__alignment1", wt.DWORD),
        ("RegionSize", ctypes.c_ulonglong),
        ("State", wt.DWORD),
        ("Protect", wt.DWORD),
        ("Type", wt.DWORD),
        ("__alignment2", wt.DWORD),
    ]


k32.CreateToolhelp32Snapshot.argtypes = [wt.DWORD, wt.DWORD]
k32.CreateToolhelp32Snapshot.restype = wt.HANDLE
k32.Process32FirstW.argtypes = [wt.HANDLE, ctypes.POINTER(PROCESSENTRY32W)]
k32.Process32FirstW.restype = wt.BOOL
k32.Process32NextW.argtypes = [wt.HANDLE, ctypes.POINTER(PROCESSENTRY32W)]
k32.Process32NextW.restype = wt.BOOL
k32.Module32FirstW.argtypes = [wt.HANDLE, ctypes.POINTER(MODULEENTRY32W)]
k32.Module32FirstW.restype = wt.BOOL
k32.Module32NextW.argtypes = [wt.HANDLE, ctypes.POINTER(MODULEENTRY32W)]
k32.Module32NextW.restype = wt.BOOL
k32.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
k32.OpenProcess.restype = wt.HANDLE
k32.CloseHandle.argtypes = [wt.HANDLE]
k32.CloseHandle.restype = wt.BOOL
k32.ReadProcessMemory.argtypes = [wt.HANDLE, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_size_t)]
k32.ReadProcessMemory.restype = wt.BOOL
k32.WriteProcessMemory.argtypes = [wt.HANDLE, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_size_t)]
k32.WriteProcessMemory.restype = wt.BOOL
k32.VirtualQueryEx.argtypes = [wt.HANDLE, ctypes.c_void_p, ctypes.POINTER(MEMORY_BASIC_INFORMATION64), ctypes.c_size_t]
k32.VirtualQueryEx.restype = ctypes.c_size_t
k32.GetLastError.restype = wt.DWORD
k32.IsWow64Process.argtypes = [wt.HANDLE, ctypes.POINTER(wt.BOOL)]
k32.IsWow64Process.restype = wt.BOOL


@dataclass(frozen=True)
class ProcessInfo:
    pid: int
    ppid: int
    name: str
    threads: int


@dataclass(frozen=True)
class ModuleInfo:
    name: str
    path: str
    base: int
    size: int
    pid: int


@dataclass(frozen=True)
class Region:
    base: int
    size: int
    state: int
    protect: int
    type: int
    allocation_base: int

    @property
    def readable(self) -> bool:
        return (self.state & MEM_COMMIT) and bool(self.protect & READABLE_PROTECT) \
            and not (self.protect & (PAGE_GUARD | PAGE_NOACCESS))

    @property
    def writable(self) -> bool:
        return self.readable and bool(self.protect & WRITABLE_PROTECT)


def _last_error(step: str) -> WinMemError:
    return WinMemError(step, ctypes.get_last_error())


def list_processes() -> list[ProcessInfo]:
    snap = k32.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
    if snap == INVALID_HANDLE_VALUE:
        raise _last_error("CreateToolhelp32Snapshot(process)")
    out: list[ProcessInfo] = []
    try:
        entry = PROCESSENTRY32W()
        entry.dwSize = ctypes.sizeof(PROCESSENTRY32W)
        ok = k32.Process32FirstW(snap, ctypes.byref(entry))
        while ok:
            out.append(ProcessInfo(entry.th32ProcessID, entry.th32ParentProcessID,
                                   entry.szExeFile, entry.cntThreads))
            ok = k32.Process32NextW(snap, ctypes.byref(entry))
    finally:
        k32.CloseHandle(snap)
    return out


def find_processes(target: str) -> list[ProcessInfo]:
    """Match PID or exe name (case-insensitive, '.exe' optional)."""
    procs = list_processes()
    t = target.strip().lower()
    if t.isdigit():
        return [p for p in procs if p.pid == int(t)]
    t = t.removesuffix(".exe")
    return [p for p in procs if p.name.lower().removesuffix(".exe") == t]


def parse_pattern(pattern: str) -> tuple[bytes, bytes]:
    """Parse an AOB signature -> (literal bytes, mask bytes, 1 = fixed)."""
    tokens = pattern.replace(",", " ").split()
    if not tokens:
        raise ValueError("empty pattern")
    raw = bytearray()
    mask = bytearray()
    for tok in tokens:
        if tok in ("?", "??", "**"):
            raw.append(0)
            mask.append(0)
        else:
            t = tok.strip()
            if len(t) != 2:
                raise ValueError(f"bad token {tok!r}; expected two hex digits or ??")
            raw.append(int(t, 16))
            mask.append(1)
    return bytes(raw), bytes(mask)


def scan_buffer(buf: bytes, raw: bytes, mask: bytes, base: int = 0) -> Iterator[int]:
    """Yield absolute addresses of matches in buf. Pure function."""
    n = len(raw)
    if n == 0 or len(buf) < n:
        return
    if all(mask):
        start = 0
        while True:
            i = buf.find(raw, start)
            if i < 0:
                return
            yield base + i
            start = i + 1
    else:
        # Anchor on the first fixed byte for speed; fall back to a linear scan.
        try:
            first = mask.index(1)
        except ValueError:
            first = -1
        if first < 0:
            for i in range(len(buf) - n + 1):
                yield base + i
            return
        anchor = raw[first]
        pos = 0
        while True:
            i = buf.find(bytes([anchor]), pos)
            if i < 0:
                return
            start = i - first
            if start >= 0 and start + n <= len(buf):
                seg = buf[start:start + n]
                if all(raw[j] == seg[j] for j in range(n) if mask[j]):
                    yield base + start
            pos = i + 1


class Process:
    """One opened process. Use as a context manager."""

    def __init__(self, target: str | int, *, write: bool = False):
        self.target = target
        self.write = write
        matches = find_processes(str(target))
        if not matches:
            raise WinMemError("resolve process", None, f"{target!r} not found")
        self.info = matches[0]
        self.pid = self.info.pid
        access = PROCESS_VM_READ | PROCESS_QUERY_INFORMATION
        if write:
            access |= PROCESS_VM_WRITE | PROCESS_VM_OPERATION
        self.handle = k32.OpenProcess(access, False, self.pid)
        if not self.handle:
            raise _last_error(f"OpenProcess(pid={self.pid}, access=0x{access:x})")

    def close(self) -> None:
        if getattr(self, "handle", None):
            k32.CloseHandle(self.handle)
            self.handle = None

    def __enter__(self) -> "Process":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    def is_wow64(self) -> bool:
        out = wt.BOOL(False)
        if not k32.IsWow64Process(self.handle, ctypes.byref(out)):
            raise _last_error("IsWow64Process")
        return bool(out.value)

    def modules(self) -> list[ModuleInfo]:
        snap = k32.CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, self.pid)
        if snap == INVALID_HANDLE_VALUE:
            raise _last_error("CreateToolhelp32Snapshot(module)")
        out: list[ModuleInfo] = []
        try:
            entry = MODULEENTRY32W()
            entry.dwSize = ctypes.sizeof(MODULEENTRY32W)
            ok = k32.Module32FirstW(snap, ctypes.byref(entry))
            while ok:
                out.append(ModuleInfo(entry.szModule, entry.szExePath,
                                      int(entry.modBaseAddr or 0),
                                      int(entry.modBaseSize), self.pid))
                ok = k32.Module32NextW(snap, ctypes.byref(entry))
        finally:
            k32.CloseHandle(snap)
        return out

    def module(self, name: str) -> ModuleInfo:
        low = name.lower()
        for m in self.modules():
            if m.name.lower() == low or m.path.lower().endswith("\\" + low):
                return m
        raise WinMemError("find module", None, f"{name!r} not loaded in pid {self.pid}")

    def regions(self) -> Iterator[Region]:
        addr = 0
        while addr < 0x7FFFFFFFFFFF:
            mbi = MEMORY_BASIC_INFORMATION64()
            got = k32.VirtualQueryEx(self.handle, ctypes.c_void_p(addr),
                                     ctypes.byref(mbi), ctypes.sizeof(mbi))
            if not got:
                break
            base = int(mbi.BaseAddress)
            size = int(mbi.RegionSize)
            if size == 0:
                break
            yield Region(base, size, int(mbi.State), int(mbi.Protect),
                         int(mbi.Type), int(mbi.AllocationBase))
            addr = base + size

    def try_read(self, addr: int, size: int) -> bytes | None:
        if size <= 0:
            return b""
        buf = ctypes.create_string_buffer(size)
        got = ctypes.c_size_t(0)
        ok = k32.ReadProcessMemory(self.handle, ctypes.c_void_p(addr), buf, size, ctypes.byref(got))
        if not ok or got.value != size:
            return None
        return buf.raw

    def read(self, addr: int, size: int) -> bytes:
        if size <= 0:
            return b""
        out = bytearray()
        chunk = 0x100000
        off = 0
        while off < size:
            n = min(chunk, size - off)
            part = self.try_read(addr + off, n)
            if part is None:
                code = ctypes.get_last_error()
                raise WinMemError("ReadProcessMemory", code,
                                  f"addr=0x{addr + off:x} size={n}")
            out += part
            off += n
        return bytes(out)

    def write(self, addr: int, data: bytes) -> None:
        if not self.write:
            raise WinMemError("WriteProcessMemory", None,
                              "process opened read-only; pass write=True")
        buf = ctypes.create_string_buffer(data, len(data))
        put = ctypes.c_size_t(0)
        ok = k32.WriteProcessMemory(self.handle, ctypes.c_void_p(addr), buf,
                                    len(data), ctypes.byref(put))
        if not ok or put.value != len(data):
            raise WinMemError("WriteProcessMemory", ctypes.get_last_error(),
                              f"addr=0x{addr:x} size={len(data)}")

    # --- scanning ---------------------------------------------------------

    def _ranges(self, module: str | None, *, writable_only: bool = False):
        if module:
            m = self.module(module)
            yield m.base, m.size, m.name
            return
        for r in self.regions():
            if not r.readable:
                continue
            if writable_only and not r.writable:
                continue
            yield r.base, r.size, None

    def scan_pattern(self, pattern: str, *, module: str | None = None,
                     max_results: int = 32) -> list[dict]:
        raw, mask = parse_pattern(pattern)
        n = len(raw)
        results: list[dict] = []
        chunk = 1 << 20
        for base, size, _ in self._ranges(module):
            off = 0
            while off < size and len(results) < max_results:
                nread = min(chunk + n - 1, size - off)
                buf = self.try_read(base + off, nread)
                if buf:
                    for addr in scan_buffer(buf, raw, mask, base + off):
                        results.append({"address": f"0x{addr:x}", "module_offset":
                                        f"0x{addr - base:x}" if module else None})
                        if len(results) >= max_results:
                            break
                off += chunk
        return results[:max_results]

    def find_qwords(self, values: set[int], *, max_offset: int = 0,
                    writable_only: bool = True, max_results: int = 256) -> list[dict]:
        """Locate 8-byte slots whose value lies in [v - max_offset, v] for any v in values."""
        hits: list[dict] = []
        lo = min(values) - max_offset
        hi = max(values)
        for r in self.regions():
            if not r.readable or (writable_only and not r.writable):
                continue
            chunk = 1 << 20
            off = 0
            while off < r.size and len(hits) < max_results:
                n = min(chunk, r.size - off)
                buf = self.try_read(r.base + off, n)
                if buf:
                    usable = len(buf) - (len(buf) % 8)
                    for slot, (val,) in enumerate(struct.iter_unpack("<Q", buf[:usable])):
                        if lo <= val <= hi:
                            delta = None
                            for v in values:
                                d = v - val
                                if 0 <= d <= max_offset:
                                    delta = d
                                    break
                            if delta is not None:
                                hits.append({"slot": r.base + off + slot * 8,
                                             "value": val, "offset": delta})
                off += chunk
        return hits

    def pointer_chains(self, target: int, *, module: str | None = None,
                       max_depth: int = 3, max_offset: int = 0x400,
                       max_frontier: int = 256) -> list[dict]:
        """Walk static -> [ptr+off...] -> target. Returns chains as lists of steps.

        Evidence only: each chain must be verified against a live value.
        """
        mods = self.modules()
        static_ranges = [(m.base, m.base + m.size, m.name) for m in mods]

        def static_of(addr: int) -> tuple[str, int] | None:
            for base, end, name in static_ranges:
                if base <= addr < end:
                    return name, addr - base
            return None

        frontier = {target}
        parents: dict[int, list[dict]] = {}
        found: list[dict] = []
        for depth in range(max_depth):
            hits = self.find_qwords(frontier, max_offset=max_offset,
                                    writable_only=True, max_results=4096)
            if not hits:
                break
            next_frontier: set[int] = set()
            for h in hits:
                node = h["value"] + h["offset"]
                step = {"slot": h["slot"], "offset": h["offset"],
                        "node": node, "depth": depth + 1}
                parents.setdefault(h["slot"], []).append(step)
                st = static_of(h["slot"])
                if st:
                    modname, rva = st
                    if module and module.lower() not in modname.lower():
                        continue
                    found.append({
                        "module": modname,
                        "static": f"0x{h['slot']:x}",
                        "module_offset": f"0x{rva:x}",
                        "depth": depth + 1,
                        "chain": self._expand_chain(parents, h["slot"], target),
                    })
                if len(next_frontier) < max_frontier:
                    next_frontier.add(h["slot"])
            frontier = next_frontier
            if not frontier or len(found) >= 32:
                break
        return found

    def _expand_chain(self, parents: dict[int, list[dict]], slot: int, target: int) -> list[str]:
        chain = [f"[static 0x{slot:x}]"]
        cur = slot
        for _ in range(16):
            steps = parents.get(cur)
            if not steps:
                break
            pick = steps[0]
            chain.append(f"+0x{pick['offset']:x} -> 0x{pick['node']:x}")
            if pick["node"] == target:
                break
            cur = pick["node"]
        return chain
