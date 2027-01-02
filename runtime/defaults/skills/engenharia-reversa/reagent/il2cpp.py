"""reagent.il2cpp — parse Il2CppDumper dump.cs into class/field offsets.

dump.cs shape (Il2CppDumper):
    // Namespace: Game.Battle
    public class BattleModel : MonoBehaviour // TypeDefIndex: 42
    {
        // Fields
        public int _hp; // 0x18
        public static BattleModel Instance; // 0x0

        // Methods
        public void TakeDamage(int dmg); // RVA: 0x1A2B3C Offset: 0x1A2B3C VA: 0x1801A2B3C
        public static BattleModel get_Instance(); // RVA: ...
    }
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

CLASS_RE = re.compile(
    r"^\s*(?:public|private|protected|internal|sealed|abstract|static|ref|readonly|\s)*"
    r"(?:class|struct|enum|interface)\s+([^\s:<{]+(?:\.[^\s:<{]+)*)"
)
CLASS_HEADER_RE = re.compile(
    r"^\s*(?:public|private|protected|internal|sealed|abstract|static|ref|readonly|\s)*"
    r"(?P<kind>class|struct|enum|interface)\s+(?P<name>[^\s:<{]+(?:\.[^\s:<{]+)*)"
    r"(?:<[^{]*?>)?\s*(?P<rest>.*?)//\s*TypeDefIndex:\s*(?P<tdi>\d+)"
)
ENUM_CONST_RE = re.compile(
    r"^\s*public const\s+\S+\s+(?P<name>[A-Za-z_]\w*)\s*=\s*(?P<val>-?\d+)\s*;"
)
NS_RE = re.compile(r"^\s*//\s*Namespace:\s*(.*?)\s*$")
FIELD_RE = re.compile(
    r"^\s*(?P<decl>[^;{}]+?)\s+(?P<name><[^<>\s]+>k__BackingField|[A-Za-z_]\w*)\s*;\s*//\s*0x(?P<off>[0-9A-Fa-f]+)\s*$"
)
METHOD_RE = re.compile(
    r"^\s*(?P<decl>[^;{}()]+?)\s+(?P<name>[A-Za-z_~]\w*)\s*\((?P<args>[^;{}]*)\)\s*;\s*//\s*(?P<tail>.*)$"
)
# Il2CppDumper 3.x emits the RVA on its own comment line above each method:
#   // RVA: 0x49D09E0 Offset: 0x49CF5E0 VA: 0x1849D09E0
#   public void .ctor(int id) { }
METHOD_RVA_RE = re.compile(r"^\s*//\s*RVA:\s*0x([0-9A-Fa-f]+)")
METHOD_LINE_RE = re.compile(
    r"^\s*(?P<decl>.+?)\s+(?P<name>[A-Za-z_~.][\w.~]*)(?:<[^<>]*>)?\s*\((?P<args>.*)\)\s*(?:\{\s*\}|;)\s*$"
)
RVA_RE = re.compile(r"RVA:\s*0x([0-9A-Fa-f]+)")


@dataclass
class FieldInfo:
    name: str
    type: str
    offset: int
    static: bool
    alias: str | None = None

    @property
    def display(self) -> str:
        # compiler-generated property backing fields: <Prop>k__BackingField
        if self.alias:
            return self.alias
        return self.name


@dataclass
class MethodInfo:
    name: str
    signature: str
    rva: int | None


@dataclass
class ClassInfo:
    namespace: str
    name: str
    basename: str
    fields: dict[str, FieldInfo] = field(default_factory=dict)
    methods: list[MethodInfo] = field(default_factory=list)
    # Declared kind (class/struct/enum/interface), first base name (generics stripped)
    # and enum members; all default so existing callers stay compatible.
    kind: str = "class"
    base: str = ""
    enum_values: list[tuple[str, int]] = field(default_factory=list)

    @property
    def fullname(self) -> str:
        return f"{self.namespace}.{self.name}" if self.namespace else self.name

    @property
    def typedef_index(self) -> int | None:
        return getattr(self, "_tdi", None)


def _parse_base(rest: str) -> str:
    """First base type from a class header tail like ': Base<T>, IFoo // ...'."""
    rest = (rest or "").strip()
    if not rest.startswith(":"):
        return ""
    after = rest[1:].strip()
    base = after.split(",", 1)[0].strip()
    # a generic base may carry inner commas; cut at the first balanced '>'
    if "<" in base:
        depth = 0
        for i, ch in enumerate(base):
            if ch == "<":
                depth += 1
            elif ch == ">":
                depth -= 1
                if depth == 0:
                    base = base[:i]
                    break
    base = base.split()[0] if base.split() else ""
    return base.strip()


def parse_dump(text: str) -> list[ClassInfo]:
    classes: list[ClassInfo] = []
    text = text.lstrip("\ufeff")
    namespace = ""
    cur: ClassInfo | None = None
    in_methods = False
    pending_rva: int | None = None

    for line in text.splitlines():
        m = NS_RE.match(line)
        if m:
            namespace = m.group(1)
            continue
        m = CLASS_HEADER_RE.match(line)
        if m:
            raw_name = m.group("name")
            basename = raw_name.split(".")[-1]
            cur = ClassInfo(
                namespace, raw_name, basename,
                kind=m.group("kind").lower(),
                base=_parse_base(m.group("rest")),
            )
            try:
                cur._tdi = int(m.group("tdi"))
            except (TypeError, ValueError):
                cur._tdi = None
            classes.append(cur)
            in_methods = False
            pending_rva = None
            continue
        if cur is None:
            continue
        stripped = line.strip()
        if cur.kind == "enum" and not in_methods:
            em = ENUM_CONST_RE.match(line)
            if em:
                cur.enum_values.append((em.group("name"), int(em.group("val"))))
                continue
        if stripped.startswith("// Methods"):
            in_methods = True
            pending_rva = None
            continue
        if stripped.startswith("// Properties") or stripped.startswith("// Nested types"):
            in_methods = True
            pending_rva = None
            continue
        if stripped == "}":
            cur = None
            pending_rva = None
            continue
        if in_methods:
            rm = METHOD_RVA_RE.match(line)
            if rm:
                pending_rva = int(rm.group(1), 16)
                continue
            mm = METHOD_RE.match(line)
            if mm:
                rva_m = RVA_RE.search(mm.group("tail"))
                cur.methods.append(MethodInfo(
                    mm.group("name"),
                    mm.group("decl").strip(),
                    int(rva_m.group(1), 16) if rva_m else None,
                ))
                continue
            ml = METHOD_LINE_RE.match(line)
            if ml:
                cur.methods.append(MethodInfo(
                    ml.group("name"),
                    ml.group("decl").strip(),
                    pending_rva,
                ))
                pending_rva = None
            continue
        if "[" in stripped and "]" in stripped and "//" not in stripped:
            continue
        fm = FIELD_RE.match(line)
        if fm:
            decl = fm.group("decl").strip()
            # strip attributes like [SerializeField]
            decl = re.sub(r"\[[^\]]*\]", "", decl).strip()
            static = bool(re.search(r"\bstatic\b", decl))
            # drop modifiers from type display
            ftype = re.sub(
                r"\b(public|private|protected|internal|static|readonly|volatile|const|new|unsafe|fixed)\b",
                "", decl,
            ).strip()
            raw = fm.group("name")
            alias = None
            if raw.startswith("<") and raw.endswith(">k__BackingField"):
                alias = raw[1:-len(">k__BackingField")]
            cur.fields[raw] = FieldInfo(
                raw, ftype, int(fm.group("off"), 16), static, alias
            )
    return classes


def load(path: str | Path) -> list[ClassInfo]:
    return parse_dump(Path(path).read_text(encoding="utf-8", errors="replace"))


def find_classes(classes: list[ClassInfo], query: str) -> list[ClassInfo]:
    q = query.lower()
    return [c for c in classes if q in c.fullname.lower()]


def class_report(c: ClassInfo, *, include_methods: bool = False) -> dict:
    out = {
        "fullname": c.fullname,
        "namespace": c.namespace,
        "name": c.name,
        "fields": [
            {"name": f.name, **({"property": f.alias} if f.alias else {}),
             "type": f.type, "offset": f"0x{f.offset:x}",
             "static": f.static}
            for f in c.fields.values()
        ],
    }
    if include_methods:
        out["methods"] = [
            {"name": m.name, "rva": f"0x{m.rva:x}" if m.rva is not None else None}
            for m in c.methods
        ]
    return out


def offsets_map(classes: list[ClassInfo], query: str | None = None) -> dict[str, dict[str, str]]:
    selected = classes if not query else find_classes(classes, query)
    result: dict[str, dict[str, str]] = {}
    for c in selected:
        fields = {}
        for f in c.fields.values():
            if not f.static:
                fields[f.display] = f"0x{f.offset:x}"
        if fields:
            result[c.fullname] = fields
    return result
