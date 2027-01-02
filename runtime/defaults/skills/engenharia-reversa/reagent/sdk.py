"""reagent.sdk — extract SDK headers from engine dumps (IL2CPP, Unreal, Source 2).

Engines:
  unity-il2cpp : Il2CppDumper dump.cs (parsed by reagent.il2cpp)
  unreal       : Dumper-7 / UE4SS style SDK header (class/struct blocks with
                 '// 0xNNNN(0xSIZE)' comments, '// Size: 0xNN' banners, enums)
  source2      : JSON schema (classes as dict or list; fields as int/str offset,
                 string offset, or {offset, type, size} objects)

Unknown-size fields are emitted as raw byte spans derived from the next field
offset (or marked // FILL when the span cannot be known); declared offsets are
never guessed. Output is sdk.json + SDK.hpp in out_dir.
"""

from __future__ import annotations

import ast
import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

from . import il2cpp

ROOT = Path(__file__).resolve().parent.parent
SDK_DIR = ROOT / "sdk"

ENGINES = ("unity-il2cpp", "unreal", "source2")

_ENGINE_ALIASES = {
    "unity-il2cpp": "unity-il2cpp", "il2cpp": "unity-il2cpp", "unity": "unity-il2cpp",
    "unity_il2cpp": "unity-il2cpp",
    "unreal": "unreal", "ue": "unreal", "ue4": "unreal", "ue5": "unreal",
    "dumper-7": "unreal", "dumper7": "unreal", "ue4ss": "unreal",
    "source2": "source2", "source-2": "source2", "source2gen": "source2",
    "cs2": "source2", "s2": "source2",
}

_CPP_KEYWORDS = {
    "alignas", "alignof", "and", "and_eq", "asm", "auto", "bitand", "bitor", "bool",
    "break", "case", "catch", "char", "char8_t", "char16_t", "char32_t", "class",
    "compl", "concept", "const", "consteval", "constexpr", "constinit", "const_cast",
    "continue", "co_await", "co_return", "co_yield", "decltype", "default", "delete",
    "do", "double", "dynamic_cast", "else", "enum", "explicit", "export", "extern",
    "false", "float", "for", "friend", "goto", "if", "inline", "int", "long",
    "mutable", "namespace", "new", "noexcept", "not", "not_eq", "nullptr", "operator",
    "or", "or_eq", "private", "protected", "public", "register", "reinterpret_cast",
    "requires", "return", "short", "signed", "sizeof", "static", "static_assert",
    "static_cast", "struct", "switch", "template", "this", "thread_local", "throw",
    "true", "try", "typedef", "typeid", "typename", "union", "unsigned", "using",
    "virtual", "void", "volatile", "wchar_t", "while", "xor", "xor_eq",
}


# ---------------------------------------------------------------- model

@dataclass
class SdkField:
    name: str
    declared_type: str = ""
    offset: int = 0
    static: bool = False
    comment: str = ""
    explicit_size: int | None = None
    array_count: int | None = None
    bitfield: int | None = None
    is_padding: bool = False


@dataclass
class SdkClass:
    fullname: str
    namespace: str = ""
    name: str = ""
    kind: str = "class"
    base: str = ""
    declared_size: int | None = None
    fields: list[SdkField] = field(default_factory=list)
    static_fields: list[dict] = field(default_factory=list)
    methods: list[dict] = field(default_factory=list)
    enum_values: list[tuple] = field(default_factory=list)
    enum_underlying: str = ""
    # internal layout (pads + resolved fields), used for header emission
    layout: list[dict] = field(default_factory=list)
    size: int | None = None
    fill_count: int = 0
    size_exact: bool = True


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _to_int(v):
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, int):
        return v
    if isinstance(v, float) and v.is_integer():
        return int(v)
    if isinstance(v, str):
        s = v.strip()
        if not s:
            return None
        try:
            return int(s, 0)
        except ValueError:
            try:
                return int(s, 16)
            except ValueError:
                return None
    return None


def _cpp_ident(raw: str, fallback: str = "x") -> str:
    s = re.sub(r"[^A-Za-z0-9_]", "_", str(raw or "")).strip("_") or fallback
    if s[0].isdigit():
        s = "_" + s
    if s in _CPP_KEYWORDS:
        s += "_"
    return s


# ---------------------------------------------------------------- primitives

_IL2CPP_PRIMS = {
    "bool": ("bool", 1), "Boolean": ("bool", 1), "System.Boolean": ("bool", 1),
    "byte": ("uint8_t", 1), "Byte": ("uint8_t", 1), "System.Byte": ("uint8_t", 1),
    "sbyte": ("int8_t", 1), "SByte": ("int8_t", 1), "System.SByte": ("int8_t", 1),
    "short": ("int16_t", 2), "Int16": ("int16_t", 2), "System.Int16": ("int16_t", 2),
    "ushort": ("uint16_t", 2), "UInt16": ("uint16_t", 2), "System.UInt16": ("uint16_t", 2),
    "char": ("uint16_t", 2), "Char": ("uint16_t", 2), "System.Char": ("uint16_t", 2),
    "int": ("int32_t", 4), "Int32": ("int32_t", 4), "System.Int32": ("int32_t", 4),
    "uint": ("uint32_t", 4), "UInt32": ("uint32_t", 4), "System.UInt32": ("uint32_t", 4),
    "long": ("int64_t", 8), "Int64": ("int64_t", 8), "System.Int64": ("int64_t", 8),
    "ulong": ("uint64_t", 8), "UInt64": ("uint64_t", 8), "System.UInt64": ("uint64_t", 8),
    "float": ("float", 4), "Single": ("float", 4), "System.Single": ("float", 4),
    "double": ("double", 8), "Double": ("double", 8), "System.Double": ("double", 8),
    "IntPtr": ("void*", 8), "UIntPtr": ("void*", 8), "nint": ("void*", 8), "nuint": ("void*", 8),
    "System.IntPtr": ("void*", 8), "System.UIntPtr": ("void*", 8),
    "string": ("void*", 8), "String": ("void*", 8), "System.String": ("void*", 8),
    "object": ("void*", 8), "Object": ("void*", 8), "System.Object": ("void*", 8),
}

_IL2CPP_UNITY_TYPES = {
    "Vector2": 8, "Vector3": 12, "Vector4": 16, "Quaternion": 16, "Color": 16,
    "Color32": 4, "Rect": 16, "Bounds": 24, "Matrix4x4": 64, "Ray": 24, "Plane": 16,
    "Pose": 28, "Vector2Int": 8, "Vector3Int": 12, "LayerMask": 4,
}

_UNITY_PREAMBLE = """\
struct Vector2 { float x, y; };
struct Vector3 { float x, y, z; };
struct Vector4 { float x, y, z, w; };
struct Quaternion { float x, y, z, w; };
struct Color { float r, g, b, a; };
struct Color32 { uint8_t r, g, b, a; };
struct Rect { float x, y, width, height; };
struct Bounds { Vector3 center; Vector3 extents; };
struct Matrix4x4 { float m[16]; };
struct Ray { Vector3 origin; Vector3 direction; };
struct Plane { Vector3 normal; float distance; };
struct Pose { Vector3 position; Quaternion rotation; };
struct Vector2Int { int32_t x, y; };
struct Vector3Int { int32_t x, y, z; };
struct LayerMask { int32_t value; };"""

_GENERIC_PRIMS = {
    "bool": ("bool", 1),
    "char": ("int8_t", 1), "int8": ("int8_t", 1), "int8_t": ("int8_t", 1),
    "signed char": ("int8_t", 1),
    "unsigned char": ("uint8_t", 1), "uint8": ("uint8_t", 1), "uint8_t": ("uint8_t", 1),
    "unsigned __int8": ("uint8_t", 1), "byte": ("uint8_t", 1),
    "short": ("int16_t", 2), "int16": ("int16_t", 2), "int16_t": ("int16_t", 2),
    "__int16": ("int16_t", 2),
    "unsigned short": ("uint16_t", 2), "uint16": ("uint16_t", 2),
    "uint16_t": ("uint16_t", 2), "unsigned __int16": ("uint16_t", 2),
    "wchar_t": ("uint16_t", 2),
    "int": ("int32_t", 4), "int32": ("int32_t", 4), "int32_t": ("int32_t", 4),
    "__int32": ("int32_t", 4),
    "unsigned int": ("uint32_t", 4), "unsigned": ("uint32_t", 4),
    "uint32": ("uint32_t", 4), "uint32_t": ("uint32_t", 4), "unsigned __int32": ("uint32_t", 4),
    "long long": ("int64_t", 8), "int64": ("int64_t", 8), "int64_t": ("int64_t", 8),
    "__int64": ("int64_t", 8),
    "unsigned long long": ("uint64_t", 8), "uint64": ("uint64_t", 8),
    "uint64_t": ("uint64_t", 8), "unsigned __int64": ("uint64_t", 8),
    "float": ("float", 4), "float32": ("float", 4),
    "double": ("double", 8), "float64": ("double", 8),
}


# ---------------------------------------------------------------- IL2CPP model

class _Il2cppResolver:
    def __init__(self, classes: list[il2cpp.ClassInfo]):
        self.by_short: dict[str, list[il2cpp.ClassInfo]] = {}
        self.by_full: dict[str, list[il2cpp.ClassInfo]] = {}
        for c in classes:
            if c.name.startswith("<"):
                continue
            self.by_short.setdefault(c.basename, []).append(c)
            self.by_full.setdefault(c.fullname, []).append(c)
        self._size_cache: dict[int, int | None] = {}
        self._computing: set[int] = set()

    def _candidates(self, name: str) -> list[il2cpp.ClassInfo]:
        if name in self.by_full:
            return self.by_full[name]
        return self.by_short.get(name.split(".")[-1], [])

    def struct_size(self, c: il2cpp.ClassInfo) -> int | None:
        key = id(c)
        if key in self._size_cache:
            return self._size_cache[key]
        if c.kind != "struct" or key in self._computing:
            return None
        self._computing.add(key)
        try:
            fields = sorted((f for f in c.fields.values() if not f.static),
                            key=lambda f: f.offset)
            end = 0
            ok = bool(fields)
            for i, f in enumerate(fields):
                res = self.resolve(f.type)
                if res is not None and res.get("size") is not None:
                    sz = int(res["size"])
                elif i + 1 < len(fields):
                    sz = fields[i + 1].offset - f.offset
                else:
                    ok = False
                    break
                if sz <= 0:
                    if i + 1 < len(fields):
                        sz = fields[i + 1].offset - f.offset
                    else:
                        ok = False
                        break
                end = max(end, f.offset + sz)
            val = end if (ok and end > 0) else None
        finally:
            self._computing.discard(key)
        self._size_cache[key] = val
        return val

    def resolve(self, type_name: str) -> dict | None:
        raw = (type_name or "").strip()
        raw = re.sub(r"^(?:(?:readonly|ref|out|in)\s+)+", "", raw).strip()
        if not raw:
            return None
        # arrays, generics and nullable wrappers are managed references (8 bytes)
        if raw.endswith("[]") or raw.endswith("?") and "<" not in raw:
            return {"cpp_type": "void*", "size": 8, "style": "pointer", "note": raw}
        if "<" in raw and raw.endswith(">"):
            return {"cpp_type": "void*", "size": 8, "style": "pointer", "note": raw}
        if raw in _IL2CPP_PRIMS:
            cpp, sz = _IL2CPP_PRIMS[raw]
            return {"cpp_type": cpp, "size": sz, "style": "primitive", "note": raw}
        if raw.startswith("System.") and raw[7:] in _IL2CPP_PRIMS:
            cpp, sz = _IL2CPP_PRIMS[raw[7:]]
            return {"cpp_type": cpp, "size": sz, "style": "primitive", "note": raw}
        base = raw.split(".")[-1]
        if raw == base and base in _IL2CPP_UNITY_TYPES:
            return {"cpp_type": base, "size": _IL2CPP_UNITY_TYPES[base],
                    "style": "unity", "note": raw}
        cands = self._candidates(raw)
        if not cands:
            return None
        kinds = {c.kind for c in cands}
        if "enum" in kinds:
            c = next(c for c in cands if c.kind == "enum")
            under = c.fields.get("value__")
            udecl = (under.type if under else "") or "int"
            cpp, sz = _IL2CPP_PRIMS.get(udecl, ("int32_t", 4))
            if not re.match(r"^(u?int(8|16|32|64)_t)$", cpp):
                cpp, sz = "int32_t", 4
            return {"cpp_type": cpp, "size": sz, "style": "enum", "note": c.fullname}
        if kinds & {"class", "interface"}:
            return {"cpp_type": "void*", "size": 8, "style": "pointer", "note": raw}
        if "struct" in kinds:
            c = next(c for c in cands if c.kind == "struct")
            sz = self.struct_size(c)
            if sz is not None and sz > 0:
                return {"cpp_type": "", "size": sz, "style": "raw_struct",
                        "note": f"struct {c.fullname} ({sz} bytes)"}
        return None


def _parse_il2cpp_all(text: str) -> list[il2cpp.ClassInfo]:
    return il2cpp.parse_dump(text)


def _raw_from_il2cpp(c: il2cpp.ClassInfo, resolver: _Il2cppResolver) -> SdkClass:
    sc = SdkClass(
        fullname=c.fullname, namespace=c.namespace, name=c.name, kind=c.kind,
        base=c.base or "",
    )
    if c.kind == "enum":
        for name, val in c.enum_values:
            sc.enum_values.append((name, val, ""))
        under = c.fields.get("value__")
        udecl = (under.type if under else "") or "int"
        cpp, _sz = _IL2CPP_PRIMS.get(udecl, ("int32_t", 4))
        if not re.match(r"^(u?int(8|16|32|64)_t)$", cpp):
            cpp = "int32_t"
        sc.enum_underlying = cpp
        return sc
    for f in c.fields.values():
        disp = f.display
        if f.static:
            sc.static_fields.append({
                "name": disp, "declared_type": f.type,
                "offset": f"0x{f.offset:x}", "declared_offset": f.offset,
            })
            continue
        comment = "property backing field" if f.alias else ""
        sc.fields.append(SdkField(name=disp, declared_type=f.type, offset=f.offset,
                                  comment=comment))
    for m in c.methods:
        sc.methods.append({
            "name": m.name, "signature": m.signature,
            "rva": f"0x{m.rva:x}" if m.rva is not None else None,
        })
    return sc


# ---------------------------------------------------------------- Unreal parser

_U_CLASS_COMMENT_RE = re.compile(r"^//\s*Class\s+(\S+)")
_U_STRUCT_COMMENT_RE = re.compile(r"^//\s*ScriptStruct\s+(\S+)")
_U_SIZE_COMMENT_RE = re.compile(
    r"^//\s*(?:Size|StructSize)\s*:\s*0x([0-9A-Fa-f]+)(?:\s*\(\s*Inherited:\s*0x([0-9A-Fa-f]+)\s*\))?")
_U_DECL_RE = re.compile(
    r"^\s*(?P<kind>class|struct)\s+(?:alignas\([^)]*\)\s+)?"
    r"(?:(?:[A-Za-z_]\w*_API|DLLEXPORT|DLLIMPORT|ENGINE_API)\s+)?"
    r"(?P<name>[A-Za-z_]\w*)\s*(?:final\s*)?"
    r"(?::\s*public\s+(?P<base>[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*))?\s*\{"
)
_U_ENUM_LINE_RE = re.compile(r"^\s*enum\b")


def _split_top_level(text: str, sep: str) -> list[str]:
    out: list[str] = []
    depth = 0
    cur: list[str] = []
    for ch in text:
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth = max(0, depth - 1)
        if ch == sep and depth == 0:
            out.append("".join(cur))
            cur = []
        else:
            cur.append(ch)
    if cur:
        out.append("".join(cur))
    return out


def _eval_int_expr(expr: str) -> int | None:
    e = (expr or "").strip()
    if not e:
        return None
    e = re.sub(r"\b(0x[0-9A-Fa-f]+|\d+)(?:[uUlL]+)\b", r"\1", e)
    e = re.sub(r"\b(?:UI64|UINT64|int64|uint64|int32|uint32)\s*\(([^()]*)\)", r"\1", e)
    try:
        node = ast.parse(e, mode="eval")
    except SyntaxError:
        return None

    def ev(n):
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, int) and not isinstance(n.value, bool):
            return int(n.value)
        if isinstance(n, ast.UnaryOp):
            v = ev(n.operand)
            if isinstance(n.op, ast.Invert):
                return ~v
            if isinstance(n.op, ast.USub):
                return -v
            if isinstance(n.op, ast.UAdd):
                return v
        if isinstance(n, ast.BinOp):
            a, b = ev(n.left), ev(n.right)
            if isinstance(n.op, ast.LShift):
                if not (0 <= b <= 64):
                    raise ValueError("shift")
                return a << b
            if isinstance(n.op, ast.RShift):
                if not (0 <= b <= 64):
                    raise ValueError("shift")
                return a >> b
            if isinstance(n.op, ast.BitOr):
                return a | b
            if isinstance(n.op, ast.BitAnd):
                return a & b
            if isinstance(n.op, ast.BitXor):
                return a ^ b
            if isinstance(n.op, ast.Add):
                return a + b
            if isinstance(n.op, ast.Sub):
                return a - b
            if isinstance(n.op, ast.Mult):
                return a * b
        raise ValueError("unsupported")

    try:
        return int(ev(node))
    except Exception:
        return None


def _parse_ue_enum_block(block: str) -> tuple[str, str, list[tuple]]:
    b = re.sub(r"/\*.*?\*/", "", block, flags=re.S)
    head, brace, rest = b.partition("{")
    body = rest.rsplit("}", 1)[0] if "}" in rest else rest
    body = re.sub(r"//[^\n]*", "", body)
    body = re.sub(r"\b[A-Z][A-Z0-9_]*\s*\([^()]*\)", "", body)  # UMETA(...) etc.
    m = re.search(r"enum\s+(?:class\s+|struct\s+)?([A-Za-z_]\w*)\s*(?::\s*([\w:]+))?", head)
    name = m.group(1) if m else "unnamed_enum"
    under = (m.group(2) if m and m.group(2) else "int32_t") or "int32_t"
    under_cpp = _GENERIC_PRIMS.get(under.lower(), (under, 4))[0]
    values: list[tuple] = []
    for part in _split_top_level(body, ","):
        p = part.strip()
        if not p:
            continue
        if "=" in p:
            k, v = p.split("=", 1)
            k, v = k.strip(), v.strip()
            val = _eval_int_expr(v)
            values.append((k, val, "" if val is not None else v))
        else:
            values.append((p, None, ""))
    return name, under_cpp, values


def _strip_ue_type_prefix(type_part: str) -> str:
    words = type_part.strip().split()
    while words and words[0] in ("const", "volatile", "mutable", "class", "struct", "enum", "union"):
        words.pop(0)
    return " ".join(words)


def _parse_unreal(text: str) -> list[SdkClass]:
    lines = text.splitlines()
    classes: list[SdkClass] = []
    pending_full = ""
    pending_size: int | None = None
    cur: SdkClass | None = None
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        s = line.strip()
        if cur is None:
            mc = _U_CLASS_COMMENT_RE.match(s) or _U_STRUCT_COMMENT_RE.match(s)
            if mc:
                pending_full = mc.group(1)
                i += 1
                continue
            ms = _U_SIZE_COMMENT_RE.match(s)
            if ms:
                pending_size = int(ms.group(1), 16)
                i += 1
                continue
            if _U_ENUM_LINE_RE.match(line):
                buf = [line]
                joined = line
                guard = 0
                while not (re.search(r"\}\s*;", joined) and "{" in joined) and guard < 4000:
                    i += 1
                    guard += 1
                    if i >= n:
                        break
                    buf.append(lines[i])
                    joined = "\n".join(buf)
                ename, eunder, evals = _parse_ue_enum_block(joined)
                classes.append(SdkClass(
                    fullname=ename, namespace="", name=ename,
                    kind="enum", enum_underlying=eunder, enum_values=evals,
                ))
                i += 1
                continue
            md = _U_DECL_RE.match(line)
            if md and not line.lstrip().startswith("//"):
                raw_name = md.group("name")
                full = pending_full
                ns = ""
                if full and "." in full:
                    ns = full.rsplit(".", 1)[0]
                cur = SdkClass(
                    fullname=f"{ns}.{raw_name}" if ns else raw_name,
                    namespace=ns, name=raw_name, kind=md.group("kind").lower(),
                    base=md.group("base") or "", declared_size=pending_size,
                )
                pending_full = ""
                pending_size = None
                # content after the opening brace on the same line is ignored
                if "};" in line.split("{", 1)[1]:
                    classes.append(cur)
                    cur = None
                i += 1
                continue
            i += 1
            continue

        # inside a class/struct block
        if s.startswith("};") or s == "}":
            classes.append(cur)
            cur = None
            i += 1
            continue
        if _U_ENUM_LINE_RE.match(line) and "{" in line or (
                _U_ENUM_LINE_RE.match(line) and i + 1 < n and "{" in lines[i + 1]):
            buf = [line]
            joined = line
            guard = 0
            while not (re.search(r"\}\s*;", joined) and "{" in joined) and guard < 4000:
                i += 1
                guard += 1
                if i >= n:
                    break
                buf.append(lines[i])
                joined = "\n".join(buf)
            block = "\n".join(buf)
            ename, eunder, evals = _parse_ue_enum_block(block)
            ns = f"{cur.fullname}.{ename}" if False else cur.fullname
            # compose a dotted fullname mirroring the owning scope
            owner = cur.fullname
            classes.append(SdkClass(
                fullname=f"{owner}.{ename}", namespace=owner, name=ename,
                kind="enum", enum_underlying=eunder, enum_values=evals,
            ))
            i += 1
            continue
        if _U_ENUM_LINE_RE.match(line):
            # enum without body on this line: skip until ';'
            i += 1
            continue

        # strip block comments, capture offset/size from comments
        off = None
        sz = None
        for rx in (
            r"/\*\s*0x([0-9A-Fa-f]+)\s*(?::\d+)?\s*(?:\(\s*0x([0-9A-Fa-f]+)\s*\))?\s*\*/",
            r"//\s*0x([0-9A-Fa-f]+)\s*(?::\d+)?\s*(?:\(\s*0x([0-9A-Fa-f]+)\s*\))?",
        ):
            mo = re.search(rx, line)
            if mo:
                off = int(mo.group(1), 16)
                if mo.group(2):
                    sz = int(mo.group(2), 16)
                break
        decl = re.sub(r"/\*.*?\*/", " ", line)
        decl = re.sub(r"//.*$", "", decl).strip()
        if not decl or "(" in decl or ";" not in decl:
            i += 1
            continue
        if re.match(r"^(public|private|protected)\s*:", decl):
            decl = decl.split(":", 1)[1].strip()
        body = decl.split(";", 1)[0].strip()
        if not body or re.search(r"\b(typedef|using|friend|template|static|virtual|operator|return)\b", body):
            i += 1
            continue
        if off is None:
            i += 1
            continue
        bits = None
        bm = re.search(r":\s*(\d+)\s*$", body)
        if bm:
            bits = int(bm.group(1))
            body = body[:bm.start()].strip()
        arr_count = None
        am = re.match(r"^(.*?)([A-Za-z_]\w*)\s*\[\s*(0x[0-9A-Fa-f]+|\d+)\s*\]\s*$", body)
        if am:
            type_part, fname = am.group(1).strip(), am.group(2)
            arr_count = int(am.group(3), 0)
        else:
            nm = re.match(r"^(.*?)([A-Za-z_]\w*)\s*$", body)
            if not nm:
                i += 1
                continue
            type_part, fname = nm.group(1).strip(), nm.group(2)
        t = _strip_ue_type_prefix(type_part)
        if not t:
            i += 1
            continue
        is_pad = bool(re.match(r"^(?:UnknownData|pad_|padding|unk_|m_unk)", fname, re.I))
        cur.fields.append(SdkField(
            name=fname, declared_type=t, offset=off, explicit_size=sz,
            array_count=arr_count, bitfield=bits, is_padding=is_pad,
        ))
        i += 1
    if cur is not None:
        classes.append(cur)
    return [c for c in classes if c.name]


# ---------------------------------------------------------------- Source 2 JSON

def _parse_source2(data) -> list[SdkClass]:
    raw = data
    if isinstance(data, dict):
        for key in ("classes", "Classes", "schemas", "Schemas", "types", "Types"):
            if key in data:
                raw = data[key]
                break
    items: list[tuple[str, dict]] = []
    if isinstance(raw, dict):
        for name, spec in raw.items():
            if isinstance(spec, dict):
                items.append((str(name), spec))
            elif isinstance(spec, list):
                items.append((str(name), {"fields": spec}))
    elif isinstance(raw, list):
        for spec in raw:
            if isinstance(spec, dict):
                nm = (spec.get("name") or spec.get("className") or spec.get("class")
                      or spec.get("Name") or "")
                items.append((str(nm), spec))
    else:
        raise ValueError("source2 JSON must be an object or list of classes")

    classes: list[SdkClass] = []
    for fullname, spec in items:
        if not fullname:
            continue
        raw_fields = spec.get("fields", spec.get("Fields", spec.get("members", spec.get("Members", []))))
        fields: list[SdkField] = []
        statics: list[dict] = []
        methods: list[dict] = []
        if isinstance(raw_fields, dict):
            fdict = []
            for fname, val in raw_fields.items():
                f = {"name": fname}
                if isinstance(val, dict):
                    f.update(val)
                elif isinstance(val, int) and not isinstance(val, bool):
                    f["offset"] = val
                elif isinstance(val, str):
                    v = _to_int(val)
                    if v is not None:
                        f["offset"] = v
                    else:
                        f["type"] = val
                fdict.append(f)
        elif isinstance(raw_fields, list):
            fdict = [dict(x) if isinstance(x, dict) else {"name": str(x)} for x in raw_fields]
        else:
            fdict = []
        for f in fdict:
            fname = str(f.get("name") or f.get("Name") or "")
            if not fname:
                continue
            off = _to_int(f.get("offset", f.get("Offset")))
            ftype = str(f.get("type", f.get("Type", f.get("declared_type", ""))) or "")
            fsize = _to_int(f.get("size", f.get("Size", f.get("size_bytes"))))
            is_static = bool(f.get("static", f.get("is_static", f.get("Static", False))))
            arr = _to_int(f.get("array_count", f.get("count")))
            if is_static:
                statics.append({"name": fname, "declared_type": ftype,
                                "offset": f"0x{off:x}" if off is not None else None})
                continue
            if off is None:
                continue
            fields.append(SdkField(name=fname, declared_type=ftype, offset=off,
                                   explicit_size=fsize, array_count=arr))
        raw_statics = spec.get("static_fields", spec.get("StaticFields", spec.get("statics", [])) or [])
        if isinstance(raw_statics, dict):
            for sname, sspec in raw_statics.items():
                if isinstance(sspec, dict):
                    sdict = sspec
                elif isinstance(sspec, (int, float, str)):
                    sdict = {"offset": sspec}
                else:
                    sdict = {}
                sf = _to_int(sdict.get("offset", sdict.get("Offset")))
                stype = str(sdict.get("type", sdict.get("Type", "")) or "")
                statics.append({"name": str(sname), "declared_type": stype,
                                "offset": f"0x{sf:x}" if sf is not None else None})
        elif isinstance(raw_statics, list):
            for s in raw_statics:
                if not isinstance(s, dict):
                    continue
                sname = str(s.get("name") or s.get("Name") or "")
                if not sname:
                    continue
                sf = _to_int(s.get("offset", s.get("Offset")))
                stype = str(s.get("type", s.get("Type", "")) or "")
                statics.append({"name": sname, "declared_type": stype,
                                "offset": f"0x{sf:x}" if sf is not None else None})
        raw_methods = spec.get("methods", spec.get("Methods", []) or [])
        if isinstance(raw_methods, dict):
            raw_methods = [dict(v, name=k) if isinstance(v, dict) else {"name": k}
                           for k, v in raw_methods.items()]
        if isinstance(raw_methods, list):
            for m in raw_methods:
                if isinstance(m, dict):
                    methods.append({
                        "name": str(m.get("name") or m.get("Name") or ""),
                        "signature": str(m.get("signature") or m.get("Signature") or ""),
                        "rva": m.get("rva") if m.get("rva") is not None else m.get("address"),
                    })
                elif isinstance(m, str):
                    methods.append({"name": m, "signature": "", "rva": None})
        ns = ""
        sname = fullname
        if "." in fullname:
            ns, sname = fullname.rsplit(".", 1)
        size = _to_int(spec.get("size", spec.get("Size", spec.get("sizeof"))))
        base = str(spec.get("base", spec.get("baseClass", spec.get("parent", spec.get("inherits", "")))) or "")
        classes.append(SdkClass(
            fullname=fullname, namespace=ns, name=sname,
            kind=str(spec.get("kind", spec.get("type", "class")) or "class").lower(),
            base=base, declared_size=size, fields=fields, static_fields=statics,
            methods=methods,
        ))
    return classes


# ---------------------------------------------------------------- resolution / layout

def _resolve_generic(f: SdkField, prims: dict, struct_sizes: dict[str, int],
                     skip_pointer_check: bool = False) -> dict | None:
    raw = (f.declared_type or "").strip()
    if not raw:
        if f.explicit_size:
            return {"cpp_type": "", "size": f.explicit_size, "style": "raw_explicit",
                    "note": "size given explicitly"}
        return None
    if not skip_pointer_check and ("*" in raw or "&" in raw):
        return {"cpp_type": "void*", "size": 8, "style": "pointer", "note": raw}
    base = _strip_ue_type_prefix(raw)
    key = base.lower()
    if f.array_count is not None and not skip_pointer_check:
        prim = prims.get(key)
        if prim is not None:
            cpp, esz = prim
            total = esz * int(f.array_count)
            if f.explicit_size and f.explicit_size != total:
                total = f.explicit_size
            return {"cpp_type": "", "size": total, "style": "raw_array",
                    "note": f"{base}[{f.array_count}]"}
    if f.explicit_size:
        prim = prims.get(key)
        if prim is not None and prim[1] == f.explicit_size:
            return {"cpp_type": prim[0], "size": prim[1], "style": "primitive",
                    "note": raw}
        return {"cpp_type": "", "size": f.explicit_size, "style": "raw_explicit",
                "note": raw}
    prim = prims.get(key)
    if prim is not None:
        return {"cpp_type": prim[0], "size": prim[1], "style": "primitive", "note": raw}
    short = base.split("::")[-1]
    if short in struct_sizes:
        sz = struct_sizes[short]
        return {"cpp_type": "", "size": sz, "style": "raw_struct",
                "note": f"struct {short} ({sz} bytes)"}
    return None


def _finalize_class(cls: SdkClass, resolver, warnings: list[str]) -> None:
    inst = sorted((f for f in cls.fields if not f.static), key=lambda f: f.offset)
    if cls.kind == "enum":
        cls.size = 4
        cls.layout = []
        return
    dedup: list[SdkField] = []
    for f in inst:
        if f.offset < 0:
            warnings.append(f"{cls.fullname}: negative offset for {f.name}; skipped")
            continue
        if dedup and f.offset == dedup[-1].offset:
            warnings.append(
                f"{cls.fullname}: field {f.name} shares offset 0x{f.offset:x} with "
                f"{dedup[-1].name}; skipped")
            continue
        dedup.append(f)

    layout: list[dict] = []
    fields_out: list[dict] = []
    used_names: set[str] = set()
    fill_count = 0
    size_exact = True
    declared_end: int | None = cls.declared_size

    def unique_name(raw: str) -> str:
        base = _cpp_ident(raw, "field")
        cand = base
        k = 2
        while cand in used_names:
            cand = f"{base}_{k}"
            k += 1
        used_names.add(cand)
        return cand

    prev_end = 0
    for idx, f in enumerate(dedup):
        nxt = dedup[idx + 1].offset if idx + 1 < len(dedup) else None
        if nxt is None and declared_end is not None and declared_end > f.offset:
            nxt = declared_end
        span = (nxt - f.offset) if nxt is not None else None
        cname = unique_name(f.name)

        res = resolver(f)
        if f.bitfield is not None and res is None:
            # bitfields: keep first byte only if not already covered
            if f.offset < prev_end:
                continue
        cpp_type = ""
        size: int | None = None
        style = "fill"
        note = ""
        fill = False
        assumed: int | None = None

        if res is not None and res.get("size") is not None:
            size = int(res["size"])
            cpp_type = res.get("cpp_type") or ""
            style = res.get("style") or "primitive"
            note = res.get("note") or ""
            if span is not None and size > span:
                warnings.append(
                    f"{cls.fullname}: {f.name} ({cpp_type or f.declared_type}, 0x{size:x} bytes) "
                    f"overlaps next offset 0x{(f.offset + span):x}; emitting raw span 0x{span:x}")
                cpp_type = ""
                size = span
                style = "raw_mismatch"
                fill = True
        if size is None:
            if span is not None and span > 0:
                size = span
                cpp_type = ""
                fill = True
                style = "fill"
                note = f"{f.declared_type or 'unknown type'} size unknown; span to next offset"
            else:
                cpp_type = ""
                size = None
                fill = True
                style = "fill"
                assumed = 8
                size_exact = False
                note = f"{f.declared_type or 'unknown type'} size unknown; assumed 8 bytes (FILL)"
        if size is not None and size <= 0 and style == "fill":
            # zero-width remainder: skip emitting a zero-length array
            continue
        if fill:
            fill_count += 1

        if f.offset > prev_end:
            pad = f.offset - prev_end
            layout.append({"kind": "pad", "offset": prev_end, "size": pad})
        emit_len = size if size is not None else (assumed or 0)
        layout.append({
            "kind": "field", "name": cname, "offset": f.offset,
            "cpp_type": cpp_type, "size": size, "assumed_bytes": assumed,
            "declared_type": f.declared_type, "note": note, "fill": fill,
            "bitfield": f.bitfield, "static": False,
        })
        fields_out.append({
            "name": f.name, "cpp_name": cname, "declared_type": f.declared_type,
            "offset": f"0x{f.offset:x}", "declared_offset": f.offset,
            "size": size, **({"assumed_bytes": assumed} if assumed else {}),
            "cpp_type": cpp_type or None, "resolved": style, "fill": fill,
            **({"comment": note} if note else {}),
            **({"bitfield": f.bitfield} if f.bitfield is not None else {}),
            **({"property": True} if "property backing field" in (f.comment or "") else {}),
        })
        prev_end = max(prev_end, f.offset + emit_len)

    cls.layout = layout
    cls.fill_count = fill_count
    cls.size_exact = size_exact
    if declared_end is not None:
        if declared_end > prev_end:
            layout.append({"kind": "pad", "offset": prev_end, "size": declared_end - prev_end})
            prev_end = declared_end
        elif declared_end < prev_end and layout:
            warnings.append(
                f"{cls.fullname}: declared size 0x{declared_end:x} smaller than layout end 0x{prev_end:x}")
        cls.size = max(declared_end, prev_end) if prev_end > 0 else declared_end
    else:
        cls.size = prev_end if prev_end > 0 else None
    cls._fields_out = fields_out  # type: ignore[attr-defined]


# ---------------------------------------------------------------- emit

def _ns_parts(cls: SdkClass) -> list[str]:
    parts: list[str] = []
    if cls.namespace:
        parts += [_cpp_ident(p) for p in cls.namespace.split(".") if p]
    name = cls.name
    if "." in name:
        extra = name.split(".")[:-1]
        parts += [_cpp_ident(p) for p in extra]
    return parts


def _short_name(cls: SdkClass) -> str:
    return _cpp_ident(cls.name.split(".")[-1], "Class")


def _emit_header(engine: str, meta: dict, classes: list[SdkClass]) -> str:
    out: list[str] = [
        "// ReAgent SDK dump — generated from a local engine dump.",
        f"// engine: {engine}",
        f"// sdk: {meta['name']}",
        f"// source: {meta['source']}",
        f"// source_sha256: {meta['source_sha256']}",
        f"// generated_utc: {meta['generated_utc']}",
        f"// classes: {len(classes)} selected of {meta['classes_total']} (truncated={meta['truncated']})",
        "// Layout: #pragma pack(push,1); raw byte spans marked FILL have no declared member.",
        "#pragma once",
        "#include <cstdint>",
        "",
    ]
    if engine == "unity-il2cpp":
        out.append("// Unity value types referenced by IL2CPP fields")
        out.append(_UNITY_PREAMBLE)
        out.append("")
    out.append("#pragma pack(push, 1)")
    out.append("")

    for cls in classes:
        ns = _ns_parts(cls) if cls.kind != "enum" else [_cpp_ident(p) for p in cls.namespace.split(".") if p]
        cname = _short_name(cls)
        indent = "    "
        if ns:
            out.append(f"namespace {'::'.join(ns)} {{")
        if cls.kind == "enum":
            under = cls.enum_underlying or "int32_t"
            out.append(f"enum class {cname} : {under} {{ // {cls.fullname}")
            for item in cls.enum_values:
                ename, val = item[0], item[1]
                raw = item[2] if len(item) > 2 else ""
                ident = _cpp_ident(ename, "Value")
                if val is not None:
                    out.append(f"{indent}{ident} = {val},")
                elif raw:
                    out.append(f"{indent}{ident}, // expr: {raw}")
                else:
                    out.append(f"{indent}{ident},")
            out.append("};")
        else:
            if cls.kind == "interface":
                out.append(f"// interface {cls.fullname}")
            size_txt = f"0x{cls.size:x}" if cls.size is not None else "unknown"
            base_txt = f" : public {cls.base}" if cls.base else ""
            out.append(f"struct {cname} {{ // {cls.fullname}{base_txt}; size {size_txt}")
            out.append(f"{indent}// WARNING: do not inherit from this struct; it is a flat layout.")
            for item in cls.layout:
                if item["kind"] == "pad":
                    off = item["offset"]
                    size = item["size"]
                    out.append(f"{indent}uint8_t pad_0x{off:04x}[0x{size:x}]; // 0x{off:04x} padding")
                    continue
                off = item["offset"]
                name = item["name"]
                if item.get("cpp_type"):
                    out.append(f"{indent}{item['cpp_type']} {name}; // 0x{off:04x}")
                else:
                    n = item.get("size") if item.get("size") is not None else (item.get("assumed_bytes") or 8)
                    cmt = f"0x{off:04x}"
                    if item.get("fill"):
                        cmt += " FILL: " + (item.get("note") or "unknown size")
                    elif item.get("note"):
                        cmt += " " + item["note"]
                    else:
                        cmt += f" {item.get('declared_type') or ''}".rstrip()
                    out.append(f"{indent}uint8_t {name}[0x{n:x}]; // {cmt}")
            if cls.static_fields:
                out.append(f"{indent}// static fields (not part of instance layout):")
                for sf in cls.static_fields:
                    out.append(f"{indent}//   static {sf.get('declared_type', '')} {sf['name']};"
                               f" // {sf.get('offset')}")
            if cls.methods:
                shown = 0
                out.append(f"{indent}// methods ({len(cls.methods)}):")
                for m in cls.methods:
                    rva = m.get("rva")
                    if rva is None:
                        continue
                    sig = m.get("signature") or ""
                    out.append(f"{indent}//   {m['name']}  [{sig}]  RVA {rva}")
                    shown += 1
                    if shown >= 200:
                        out.append(f"{indent}//   ... {len(cls.methods) - shown} more in sdk.json")
                        break
            out.append("};")
        if ns:
            out.append(f"}} // namespace {'::'.join(ns)}")
        out.append("")
    out.append("#pragma pack(pop)")
    out.append("")
    return "\n".join(out)


# ---------------------------------------------------------------- detection / public API

def detect_engine(path: str | Path, text: str | None = None) -> str:
    p = Path(path)
    if text is None:
        try:
            head = p.read_bytes()[:4096].decode("utf-8-sig", errors="replace")
        except OSError:
            head = ""
    else:
        head = text.lstrip("\ufeff")[:4096]
    stripped = head.lstrip()
    if stripped[:1] in ("{", "["):
        return "source2"
    if text is None:
        try:
            with p.open("r", encoding="utf-8-sig", errors="replace") as fh:
                scan = fh.read(1 << 20)
        except OSError:
            scan = head
    else:
        scan = text[: (1 << 20)]
    if "// TypeDefIndex:" in scan or "// Namespace:" in scan and " // 0x" in scan:
        return "unity-il2cpp"
    if re.search(r"^//\s*(?:Class|ScriptStruct)\s+\S+", scan, re.M) or _U_SIZE_COMMENT_RE.search(scan) \
            or re.search(r"^//\s*Size:\s*0x[0-9A-Fa-f]+", scan, re.M) \
            or re.search(r"//\s*0x[0-9A-Fa-f]+\s*\(\s*0x[0-9A-Fa-f]+\s*\)", scan):
        return "unreal"
    if "// TypeDefIndex:" in (text or ""):
        return "unity-il2cpp"
    if p.suffix.lower() == ".json":
        return "source2"
    return ""


def dump_sdk(source: str, out_dir: str = "", name: str = "", engine: str = "auto",
             class_filter: str = "", max_classes: int = 50,
             all_classes: bool = False) -> dict:
    """Extract an SDK (sdk.json + SDK.hpp) from a dump; see module docstring."""
    src = Path(source)
    if not src.is_file():
        return {"error": f"source not found: {src}"}
    try:
        limit = int(max_classes)
    except (TypeError, ValueError):
        return {"error": "max_classes must be an integer"}
    if limit < 1:
        return {"error": "max_classes must be >= 1"}
    eng_in = str(engine or "auto").strip().lower()
    if eng_in in ("", "auto"):
        eng = detect_engine(src)
        if not eng:
            return {"error": "cannot detect engine from source; pass engine=unity-il2cpp|unreal|source2"}
    else:
        eng = _ENGINE_ALIASES.get(eng_in, "")
        if not eng:
            return {"error": f"unknown engine {engine!r}; expected auto, unity-il2cpp, unreal or source2"}

    t0 = datetime.now(timezone.utc)
    warnings: list[str] = []
    try:
        raw_bytes = src.read_bytes()
    except OSError as e:
        return {"error": f"cannot read source: {e}"}
    source_sha = _sha256_bytes(raw_bytes)
    try:
        text = raw_bytes.decode("utf-8-sig", errors="replace")
    except Exception as e:  # pragma: no cover - decode with replace never raises
        return {"error": f"cannot decode source text: {e}"}

    selected: list[SdkClass] = []
    total = 0
    selection_all = bool(all_classes)
    q = (class_filter or "").strip().lower()
    if eng == "unity-il2cpp":
        parsed = _parse_il2cpp_all(text)
        total = len(parsed)
        resolver = _Il2cppResolver(parsed)
        matched = [c for c in parsed if q in c.fullname.lower()] if q else list(parsed)
        if selection_all:
            pick = matched
            truncated = False
        else:
            truncated = len(matched) > limit
            pick = matched[:limit]
        for c in pick:
            sc = _raw_from_il2cpp(c, resolver)
            _finalize_class(sc, lambda f: resolver.resolve(f.declared_type), warnings)
            selected.append(sc)
    elif eng == "unreal":
        parsed_classes = list(_parse_unreal(text))
        total = len(parsed_classes)
        struct_sizes: dict[str, int] = {}
        for c in parsed_classes:
            if c.kind == "struct" and c.declared_size:
                struct_sizes[c.name] = c.declared_size
        matched = [c for c in parsed_classes if q in c.fullname.lower()] if q else parsed_classes
        if selection_all:
            pick = matched
            truncated = False
        else:
            truncated = len(matched) > limit
            pick = matched[:limit]
        for c in pick:
            _finalize_class(c, lambda f, ss=struct_sizes: _resolve_generic(f, _GENERIC_PRIMS, ss), warnings)
            selected.append(c)
    else:
        try:
            data = json.loads(text)
        except json.JSONDecodeError as e:
            return {"error": f"source2 source is not valid JSON: {e}"}
        try:
            parsed_classes = _parse_source2(data)
        except ValueError as e:
            return {"error": str(e)}
        total = len(parsed_classes)
        struct_sizes = {}
        for c in parsed_classes:
            if c.kind == "struct" and c.declared_size:
                struct_sizes[c.name] = c.declared_size
        matched = [c for c in parsed_classes if q in c.fullname.lower()] if q else parsed_classes
        if selection_all:
            pick = matched
            truncated = False
        else:
            truncated = len(matched) > limit
            pick = matched[:limit]
        for c in pick:
            _finalize_class(c, lambda f, ss=struct_sizes: _resolve_generic(f, _GENERIC_PRIMS, ss), warnings)
            selected.append(c)

    label = (name or "").strip() or src.stem or "sdk"
    out = Path(out_dir) if out_dir else SDK_DIR
    try:
        out.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        return {"error": f"cannot create out_dir {out}: {e}"}
    generated = datetime.now(timezone.utc).isoformat()
    meta = {
        "engine": eng, "name": label, "source": str(src.resolve()),
        "source_sha256": source_sha, "generated_utc": generated,
        "classes_total": total, "classes_selected": len(selected),
        "truncated": truncated,
    }
    header_text = _emit_header(eng, meta, selected)
    header_bytes = header_text.encode("utf-8")
    header_sha = _sha256_bytes(header_bytes)
    header_name = "SDK.hpp"

    classes_json = []
    field_count = 0
    fill_count = 0
    method_count = 0
    for cls in selected:
        fout = getattr(cls, "_fields_out", [])
        field_count += len(fout)
        fill_count += cls.fill_count
        method_count += len(cls.methods)
        enum_out = []
        for item in cls.enum_values:
            ename, val = item[0], item[1]
            raw = item[2] if len(item) > 2 else ""
            enum_out.append({"name": ename, "value": val,
                             **({"expr": raw} if raw else {})})
        classes_json.append({
            "fullname": cls.fullname, "namespace": cls.namespace, "name": cls.name,
            "cpp_name": _short_name(cls), "kind": cls.kind, "base": cls.base,
            "declared_size": cls.declared_size,
            "size": cls.size, "size_exact": cls.size_exact,
            "fields": fout, "static_fields": cls.static_fields,
            "methods": cls.methods,
            **({"enum_underlying": cls.enum_underlying} if cls.kind == "enum" else {}),
            **({"enum_values": enum_out} if cls.kind == "enum" or enum_out else {}),
        })
    sdk_doc = {
        "engine": eng,
        "name": label,
        "source": str(src.resolve()),
        "source_sha256": source_sha,
        "generated_utc": generated,
        "classes_total": total,
        "classes_selected": len(selected),
        "classes_matched": len(matched),
        "truncated": truncated,
        "class_filter": class_filter or "",
        "header": header_name,
        "header_sha256": header_sha,
        "warnings_total": len(warnings),
        "warnings": warnings[:200],
        "classes": classes_json,
    }
    json_text = json.dumps(sdk_doc, indent=2, ensure_ascii=False) + "\n"
    json_bytes = json_text.encode("utf-8")
    json_sha = _sha256_bytes(json_bytes)

    hpp_path = out / header_name
    json_path = out / "sdk.json"
    try:
        hpp_path.write_bytes(header_bytes)
        json_path.write_bytes(json_bytes)
    except OSError as e:
        return {"error": f"cannot write output: {e}"}

    return {
        "ok": True, "engine": eng, "name": label,
        "source": str(src.resolve()), "source_sha256": source_sha,
        "out_dir": str(out), "classes_total": total,
        "classes_matched": len(matched), "classes_selected": len(selected),
        "truncated": truncated, "fields": field_count, "fill_fields": fill_count,
        "methods": method_count, "warnings_total": len(warnings),
        "warnings": warnings[:50],
        "json": str(json_path), "json_bytes": len(json_bytes), "json_sha256": json_sha,
        "header": str(hpp_path), "header_bytes": len(header_bytes),
        "header_sha256": header_sha,
        "duration_ms": int((datetime.now(timezone.utc) - t0).total_seconds() * 1000),
    }


