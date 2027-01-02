"""reagent.pe — pure-Python PE parsing, string and xref helpers."""

from __future__ import annotations

import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

IMAGE_SCN_MEM_EXECUTE = 0x20000000
IMAGE_SCN_MEM_WRITE = 0x80000000
IMAGE_SCN_MEM_READ = 0x40000000


@dataclass(frozen=True)
class Section:
    name: str
    va: int
    vsize: int
    raw: int
    rawsize: int
    chars: int

    @property
    def executable(self) -> bool:
        return bool(self.chars & IMAGE_SCN_MEM_EXECUTE)

    @property
    def writable(self) -> bool:
        return bool(self.chars & IMAGE_SCN_MEM_WRITE)


class PE:
    def __init__(self, data: bytes, path: str | None = None):
        self.data = data
        self.path = path
        if len(data) < 0x40 or data[:2] != b"MZ":
            raise ValueError("not a PE file (missing MZ)")
        pe_off = struct.unpack_from("<I", data, 0x3C)[0]
        if data[pe_off:pe_off + 4] != b"PE\0\0":
            raise ValueError("not a PE file (missing PE signature)")
        self.pe_off = pe_off
        coff = pe_off + 4
        machine, nsec, _ts, _sym, _nsym, opt_size, self.characteristics = \
            struct.unpack_from("<HHIIIHH", data, coff)
        self.machine = machine
        self.is64 = machine == 0x8664
        opt = coff + 20
        magic = struct.unpack_from("<H", data, opt)[0]
        if magic not in (0x10B, 0x20B):
            raise ValueError(f"unknown optional header magic 0x{magic:x}")
        self.image_base = struct.unpack_from("<Q" if magic == 0x20B else "<I", data,
                                             opt + (24 if magic == 0x20B else 28))[0]
        self.size_of_image = struct.unpack_from("<I", data, opt + 56)[0]
        self.entry_rva = struct.unpack_from("<I", data, opt + 16)[0]
        self.subsystem = struct.unpack_from("<H", data, opt + 68)[0]
        sec_at = opt + opt_size
        self.sections: list[Section] = []
        for i in range(nsec):
            at = sec_at + i * 40
            name = data[at:at + 8].rstrip(b"\0").decode("latin1", "replace")
            vsize, va, rawsize, raw = struct.unpack_from("<IIII", data, at + 8)
            chars = struct.unpack_from("<I", data, at + 36)[0]
            self.sections.append(Section(name, va, vsize, raw, rawsize, chars))

    @classmethod
    def from_file(cls, path: str | Path) -> "PE":
        p = Path(path)
        return cls(p.read_bytes(), str(p))

    def rva_to_offset(self, rva: int) -> int | None:
        for s in self.sections:
            if s.va <= rva < s.va + max(s.vsize, s.rawsize):
                off = s.raw + (rva - s.va)
                return off if off < len(self.data) else None
        return None

    def offset_to_rva(self, off: int) -> int | None:
        for s in self.sections:
            if s.raw <= off < s.raw + s.rawsize:
                return s.va + (off - s.raw)
        return None

    def exec_sections(self) -> list[Section]:
        return [s for s in self.sections if s.executable]

    def summary(self) -> dict:
        return {
            "path": self.path,
            "machine": f"0x{self.machine:x}",
            "is64": self.is64,
            "image_base": f"0x{self.image_base:x}",
            "entry_rva": f"0x{self.entry_rva:x}",
            "size_of_image": f"0x{self.size_of_image:x}",
            "sections": [
                {"name": s.name, "rva": f"0x{s.va:x}", "vsize": f"0x{s.vsize:x}",
                 "raw": f"0x{s.raw:x}", "rawsize": f"0x{s.rawsize:x}",
                 "exec": s.executable, "write": s.writable}
                for s in self.sections
            ],
        }


def extract_strings(data: bytes, min_len: int = 6) -> Iterator[tuple[int, str, str]]:
    """Yield (offset, 'ascii'|'utf16', text)."""
    import re
    for m in re.finditer(rb"[\x20-\x7e]{%d,}" % min_len, data):
        yield m.start(), "ascii", m.group().decode("ascii", "replace")
    for m in re.finditer(rb"(?:[\x20-\x7e]\x00){%d,}" % min_len, data):
        yield m.start(), "utf16", m.group().decode("utf-16-le", "replace")


def search_strings(data: bytes, needle: str, min_len: int = 4,
                   limit: int = 64) -> list[dict]:
    low = needle.lower()
    out: list[dict] = []
    for off, kind, text in extract_strings(data, min_len):
        if low in text.lower():
            out.append({"offset": f"0x{off:x}", "kind": kind, "text": text[:240]})
            if len(out) >= limit:
                break
    return out


def find_xrefs(pe: PE, target_rva: int, *, max_results: int = 64) -> list[dict]:
    """Find RIP-relative displacements that resolve to target_rva.

    Each hit is a byte offset in an executable section where a 4-byte
    displacement begins; candidate instruction bytes precede it slightly.
    """
    data = pe.data
    out: list[dict] = []
    for s in pe.exec_sections():
        end = min(len(data), s.raw + s.rawsize)
        i = s.raw
        while i + 4 <= end:
            disp = struct.unpack_from("<i", data, i)[0]
            next_rva = s.va + (i - s.raw) + 4
            if next_rva + disp == target_rva:
                ctx_start = max(s.raw, i - 4)
                out.append({
                    "at_file_offset": f"0x{i:x}",
                    "ctx_rva": f"0x{pe.offset_to_rva(ctx_start) or 0:x}",
                    "context_hex": data[ctx_start:i + 4].hex(" "),
                })
                if len(out) >= max_results:
                    return out
            i += 1
    return out
