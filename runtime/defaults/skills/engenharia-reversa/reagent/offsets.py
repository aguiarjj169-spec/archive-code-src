"""reagent.offsets — write validated offset maps as JSON and a C header."""

from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path


def _macro(name: str) -> str:
    s = re.sub(r"[^A-Za-z0-9]+", "_", name).strip("_").upper()
    if not s or s[0].isdigit():
        s = "OFF_" + s
    return "RE_OFF_" + s


def _value(v) -> str:
    if isinstance(v, str):
        return v
    if isinstance(v, int):
        return f"0x{v:x}"
    raise TypeError(f"unsupported offset value {v!r}")


def save_offsets(name: str, offsets: dict, out_dir: str | Path, *,
                 source: str = "") -> dict:
    """offsets may be flat ({macro: value}) or nested ({Class: {field: value}})."""
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    flat: dict[str, str] = {}
    for k, v in offsets.items():
        if isinstance(v, dict):
            for fk, fv in v.items():
                flat[_macro(f"{k}_{fk}")] = _value(fv)
        else:
            flat[_macro(k)] = _value(v)

    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    doc = {
        "name": name,
        "generated_utc": stamp,
        "source": source,
        "count": len(flat),
        "offsets": flat,
    }
    json_path = out / f"{name}.offsets.json"
    json_text = json.dumps(doc, indent=2) + "\n"
    json_path.write_text(json_text, encoding="utf-8")

    guard = _macro(name) + "_H"
    lines = [
        f"/* {name} offsets — generated {stamp} by reagent. */",
        f"/* source: {source or 'n/a'} */",
        f"#ifndef {guard}",
        f"#define {guard}",
        "",
        f"#define {_macro(name)}_COUNT {len(flat)}",
        "",
    ]
    for k in sorted(flat):
        lines.append(f"#define {k} {flat[k]}")
    lines += ["", f"#endif /* {guard} */", ""]
    header_path = out / f"{name}.offsets.h"
    header_path.write_text("\n".join(lines), encoding="utf-8")

    return {
        "json": str(json_path),
        "header": str(header_path),
        "count": len(flat),
        "json_sha256": hashlib.sha256(json_text.encode()).hexdigest(),
    }
