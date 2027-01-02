"""reagent.retools — external RE tool detection, Ghidra headless runs, artifact exporters.

Every external tool is optional. Detection reports exactly what is installed
(real paths/versions only) and what was searched when missing. Ghidra runners
invoke the installed analyzeHeadless.bat with a process-local JAVA_HOME.
Artifact exporters (IDA script, x64dbg script, ReClass .reclass, Cheat Engine
.CT) emit files validated structurally here; they never claim the target tool
executed them.
"""

from __future__ import annotations

import ast
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape, quoteattr as xml_quoteattr

ROOT = Path(__file__).resolve().parent.parent
GHIDRA_SCRIPTS = Path(__file__).resolve().parent / "scripts" / "ghidra"
ARTIFACTS_DIR = ROOT / "artifacts"

TOOL_BINARIES = {
    "ida": ["ida64.exe", "idat64.exe", "ida.exe", "idat.exe", "ida64"],
    "x64dbg": ["x64dbg.exe", "x96dbg.exe", "x32dbg.exe"],
    "reclass": ["ReClass.NET.exe", "ReClassEx.exe", "ReClass.exe"],
    "cheat_engine": ["cheatengine-x86_64.exe", "Cheat Engine.exe", "cheatengine.exe", "CE.exe"],
}

_BFS_SKIP = {"windows", "$recycle.bin", "system volume information", "programdata",
             "users", "perflogs", "recovery", "msocache", "config.msi", "documents and settings"}


def _sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _env_paths() -> list[Path]:
    out: list[Path] = []
    for k in ("ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"):
        v = os.environ.get(k)
        if v:
            out.append(Path(v))
    la = os.environ.get("LOCALAPPDATA")
    if la:
        out.append(Path(la) / "Programs")
        out.append(Path(la))
    return out


def _path_dirs() -> list[Path]:
    return [Path(p) for p in os.environ.get("PATH", "").split(os.pathsep) if p.strip()]


def _find_exe_in(names: list[str], root: Path, max_depth: int, budget: int = 1200) -> str:
    if not root.is_dir():
        return ""
    lowered = {n.lower() for n in names}
    try:
        with os.scandir(root) as it:
            for e in it:
                try:
                    if e.is_file() and e.name.lower() in lowered:
                        return e.path
                except OSError:
                    continue
    except OSError:
        return ""
    queue: list[tuple[Path, int]] = [(root, 0)]
    seen = 0
    while queue and seen < budget:
        d, depth = queue.pop(0)
        if depth >= max_depth:
            continue
        try:
            with os.scandir(d) as it:
                entries = list(it)
        except OSError:
            continue
        seen += 1
        for e in entries:
            try:
                if e.is_dir(follow_symlinks=False):
                    if e.name.lower() in _BFS_SKIP:
                        continue
                    queue.append((Path(e.path), depth + 1))
                elif e.is_file() and e.name.lower() in lowered:
                    return e.path
            except OSError:
                continue
    return ""


def _exe_roots() -> list[tuple[Path, int]]:
    roots: list[tuple[Path, int]] = [(p, 0) for p in _path_dirs()]
    for p in _env_paths():
        roots.append((p, 2))
    for raw, depth in (
        (r"C:\cheat", 3),
        (r"C:\REVERSE-ENGINEERING-LAB", 2),
        (r"C:\FOCUS-LAB", 3),
        (r"C:\tools", 2),
        ("C:\\", 1),
    ):
        roots.append((Path(raw), depth))
    return roots


# ---------------------------------------------------------------- detection

def _ghidra_version(install: Path) -> str:
    props = install / "Ghidra" / "application.properties"
    try:
        text = props.read_text(encoding="utf-8", errors="replace")
    except OSError:
        text = ""
    m = re.search(r"^application\.version\s*=\s*(\S+)", text, re.M)
    if m:
        return m.group(1)
    m = re.search(r"ghidra[_-](\d+(?:\.\d+)+)", install.name, re.I)
    return m.group(1) if m else ""


def _is_ghidra_install(p: Path) -> bool:
    return (p / "support" / "analyzeHeadless.bat").is_file()


def _find_ghidra() -> tuple[Path | None, list[str]]:
    searched: list[str] = []
    candidates: list[Path] = []
    for env in ("GHIDRA_HOME", "GHIDRA_INSTALL_DIR", "GHIDRA_HOME_DIR"):
        v = os.environ.get(env, "").strip()
        if v:
            candidates.append(Path(v))
    for p in _path_dirs():
        candidates.append(p)
        if p.name.lower() in ("support", "ghidra"):
            candidates.append(p.parent)
    scan_roots = [
        Path(r"C:\REVERSE-ENGINEERING-LAB\tools"),
        Path(r"C:\REVERSE-ENGINEERING-LAB"),
        Path(r"C:\cheat"),
        Path(r"C:\tools"),
        Path("C:\\"),
    ] + _env_paths()
    for r in scan_roots:
        if not r.is_dir():
            continue
        if _is_ghidra_install(r):
            candidates.append(r)
        try:
            with os.scandir(r) as it:
                for e in it:
                    try:
                        if e.is_dir(follow_symlinks=False) and e.name.lower().startswith("ghidra"):
                            candidates.append(Path(e.path))
                    except OSError:
                        continue
        except OSError:
            continue
    seen: set[str] = set()
    for c in candidates:
        key = str(c).lower()
        if key in seen:
            continue
        seen.add(key)
        searched.append(str(c))
        if _is_ghidra_install(c):
            return c, searched
    return None, searched


def _java_version(home: Path) -> str:
    rel = home / "release"
    try:
        text = rel.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    m = re.search(r'^JAVA_VERSION="([^"]+)"', text, re.M)
    if m:
        tag = m.group(1)
        m2 = re.search(r'^IMPLEMENTOR_VERSION="Temurin-([^"]+)"', text, re.M)
        return m2.group(1) if m2 else tag
    return ""


def _find_java_home(ghidra: Path | None) -> tuple[str, str, list[str]]:
    searched: list[str] = []
    cands: list[Path] = []
    v = os.environ.get("JAVA_HOME", "").strip()
    if v:
        cands.append(Path(v))
    if ghidra is not None:
        for parent in (ghidra.parent, ghidra.parent.parent):
            if parent.is_dir():
                try:
                    with os.scandir(parent) as it:
                        for e in it:
                            try:
                                if e.is_dir(follow_symlinks=False) and e.name.lower().startswith(
                                        ("jdk", "jre", "java", "temurin", "zulu", "corretto")):
                                    cands.append(Path(e.path))
                            except OSError:
                                continue
                except OSError:
                    continue
    for base in _env_paths() + [Path(r"C:\Program Files\Java"), Path(r"C:\Program Files\Eclipse Adoptium"),
                                Path(r"C:\Program Files\Microsoft"), Path(r"C:\Program Files\Zulu")]:
        if not base.is_dir():
            continue
        if (base / "bin" / "java.exe").is_file():
            cands.append(base)
        try:
            with os.scandir(base) as it:
                for e in it:
                    try:
                        if e.is_dir(follow_symlinks=False):
                            cands.append(Path(e.path))
                    except OSError:
                        continue
        except OSError:
            continue

    def _ver_key(p: Path) -> tuple:
        nums = [int(x) for x in re.findall(r"\d+", p.name)[:4]]
        return tuple(nums)

    good: list[Path] = []
    seen: set[str] = set()
    for c in cands:
        key = str(c).lower()
        if key in seen:
            continue
        seen.add(key)
        searched.append(str(c))
        if (c / "bin" / "java.exe").is_file():
            good.append(c)
    if not good:
        return "", "", searched
    good.sort(key=_ver_key, reverse=True)
    best = good[0]
    return str(best), _java_version(best), searched


def detect_tools() -> dict:
    """Detect Ghidra (with JDK), IDA, x64dbg, ReClass and Cheat Engine."""
    tools: dict[str, dict] = {}

    gh, gh_searched = _find_ghidra()
    if gh is not None:
        java_home, java_ver, java_searched = _find_java_home(gh)
        entry = {
            "installed": True,
            "path": str(gh),
            "version": _ghidra_version(gh),
            "headless": str(gh / "support" / "analyzeHeadless.bat"),
            "java_home": java_home,
            "java_version": java_ver,
            "runnable": bool(java_home),
            "searched": gh_searched,
            "notes": [] if java_home else [
                "JDK not found; set JAVA_HOME (bin/java.exe) for analyzeHeadless.bat"],
        }
        if not java_home:
            entry["java_searched"] = java_searched
        tools["ghidra"] = entry
    else:
        tools["ghidra"] = {
            "installed": False, "path": "", "version": "",
            "searched": gh_searched,
            "notes": ["support/analyzeHeadless.bat not found under GHIDRA_HOME, PATH or scan roots"],
        }

    roots = _exe_roots()
    for key, names in TOOL_BINARIES.items():
        hit = ""
        searched: list[str] = []
        for root, depth in roots:
            searched.append(str(root))
            hit = _find_exe_in(names, root, depth)
            if hit:
                break
        if hit:
            tools[key] = {"installed": True, "path": hit, "version": "", "searched": searched,
                          "notes": ["binary found; version not probed"]}
        else:
            tools[key] = {
                "installed": False, "path": "", "version": "", "searched": searched,
                "notes": [f"none of {names} found in PATH or scan roots"],
            }

    installed = [k for k in tools if tools[k].get("installed")]
    missing = [k for k in tools if not tools[k].get("installed")]
    ghidra_runnable = bool(tools["ghidra"].get("runnable"))
    return {
        "tools": tools,
        "installed": installed,
        "missing": missing,
        "ghidra_runnable": ghidra_runnable,
        "summary": (f"installed={installed}; missing={missing}; "
                    f"ghidra_runnable={ghidra_runnable}"),
    }


# ---------------------------------------------------------------- runner

def _run(cmd: list[str], *, env_extra: dict | None = None, timeout: float = 600.0,
         log_path: Path | None = None, cwd: str | None = None) -> dict:
    env = os.environ.copy()
    if env_extra:
        env.update(env_extra)
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    t0 = time.perf_counter()
    timed_out = False
    stdout = stderr = ""
    try:
        proc = subprocess.run(cmd, env=env, cwd=cwd, capture_output=True, text=True,
                              errors="replace", timeout=timeout, creationflags=flags)
        code, stdout, stderr = proc.returncode, proc.stdout or "", proc.stderr or ""
    except subprocess.TimeoutExpired as e:
        timed_out = True
        code = -1
        for name, val in (("stdout", e.stdout), ("stderr", e.stderr)):
            if val is None:
                continue
            text = val.decode("utf-8", "replace") if isinstance(val, bytes) else str(val)
            if name == "stdout":
                stdout = text
            else:
                stderr = text
    except OSError as e:
        code = -1
        stderr = f"OSError: {e}"
    ms = int((time.perf_counter() - t0) * 1000)
    log_file = ""
    if log_path is not None:
        try:
            log_path.parent.mkdir(parents=True, exist_ok=True)
            log_path.write_text(
                f"# cmd: {subprocess.list2cmdline(cmd)}\n# exit_code: {code} timed_out: {timed_out}\n"
                f"--- stdout ---\n{stdout}\n--- stderr ---\n{stderr}\n",
                encoding="utf-8", errors="replace")
            log_file = str(log_path)
        except OSError:
            log_file = ""
    return {"exit_code": code, "timed_out": timed_out, "duration_ms": ms,
            "log": log_file, "stdout_tail": stdout[-2000:], "stderr_tail": stderr[-2000:]}


def _require_ghidra() -> tuple[dict | None, dict | None]:
    info = detect_tools()
    gh = info["tools"]["ghidra"]
    if not gh.get("installed"):
        return None, {"error": "ghidra not installed: support/analyzeHeadless.bat not found",
                      "tool": "ghidra", "installed": False, "searched": gh.get("searched", [])}
    if not gh.get("runnable"):
        return None, {"error": "ghidra found but no JDK (bin/java.exe) for JAVA_HOME",
                      "tool": "ghidra", "installed": True, "path": gh.get("path", ""),
                      "java_searched": gh.get("java_searched", [])}
    return gh, None


def _ghidra_env(gh: dict) -> dict:
    java_home = gh["java_home"]
    return {"JAVA_HOME": java_home,
            "PATH": str(Path(java_home) / "bin") + os.pathsep + os.environ.get("PATH", "")}


def _discover_project_name(project_dir: Path) -> str:
    gprs = sorted(p for p in project_dir.glob("*.gpr") if p.is_file())
    if len(gprs) == 1:
        return gprs[0].stem
    names = [p.stem for p in gprs]
    return names[0] if names else ""


def _discover_programs(project_dir: Path, project_name: str) -> list[str]:
    rep = project_dir / f"{project_name}.rep" / "idata"
    found: list[str] = []
    if not rep.is_dir():
        return found
    for prp in rep.glob("*/*.prp"):
        try:
            text = prp.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if 'NAME="CONTENT_TYPE"' not in text or 'VALUE="Program"' not in text:
            continue
        m = re.search(r'<STATE NAME="NAME" TYPE="string" VALUE="([^"]+)"', text)
        if m:
            found.append(m.group(1))
    return sorted(set(found))


def _program_arg(program: str) -> str:
    # HeadlessOptions.setRunScriptsNoImport rejects any program name that
    # contains '/'; -process takes the bare program filename (e.g. main_image.bin).
    p = (program or "").strip()
    if not p:
        return ""
    return p.replace("\\", "/").rsplit("/", 1)[-1]


def _ghidra_script_path() -> str:
    """Return an ASCII-only script directory for cmd.exe batch argument passing.

    analyzeHeadless.bat forwards %~1 through cmd.exe, which mangles non-ASCII
    characters in paths (e.g. 'Projeto Padrão' becomes 'Padrǜo'). Staging the
    scripts under an ASCII temp path preserves the actual Java sources.
    """
    raw = str(GHIDRA_SCRIPTS)
    if raw.isascii():
        return raw
    staged = Path(tempfile.gettempdir()) / "reagent_ghidra_scripts"
    staged.mkdir(parents=True, exist_ok=True)
    for src in GHIDRA_SCRIPTS.rglob("*"):
        if not src.is_file():
            continue
        dst = staged / src.relative_to(GHIDRA_SCRIPTS)
        dst.parent.mkdir(parents=True, exist_ok=True)
        if (not dst.is_file() or dst.stat().st_size != src.stat().st_size
                or dst.stat().st_mtime < src.stat().st_mtime):
            shutil.copy2(src, dst)
    return str(staged)


def _read_tsv_counts(path: Path) -> dict:
    if not path.is_file():
        return {"exists": False, "rows": 0}
    rows = 0
    with path.open("r", encoding="utf-8", errors="replace") as fh:
        for i, line in enumerate(fh):
            if i == 0 and line.startswith("#"):
                continue
            if line.strip():
                rows += 1
    return {"exists": True, "rows": rows, "bytes": path.stat().st_size,
            "sha256": _sha256_file(path)}


def _collect_export(out_dir: Path) -> dict:
    summary_path = out_dir / "summary.json"
    summary = None
    if summary_path.is_file():
        try:
            summary = json.loads(summary_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            summary = None
    files = {
        "summary": (str(summary_path), {"exists": summary_path.is_file(),
                                        "sha256": _sha256_file(summary_path) if summary_path.is_file() else ""}),
        "functions": (str(out_dir / "functions.tsv"), _read_tsv_counts(out_dir / "functions.tsv")),
        "imports": (str(out_dir / "imports.tsv"), _read_tsv_counts(out_dir / "imports.tsv")),
        "strings": (str(out_dir / "strings.tsv"), _read_tsv_counts(out_dir / "strings.tsv")),
    }
    return {"summary": summary, "files": {k: {"path": v[0], **v[1]} for k, v in files.items()}}


# ---------------------------------------------------------------- Ghidra ops

def ghidra_import(path: str, project_dir: str = "", project_name: str = "", *,
                  out_dir: str = "", base: str = "", loader: str = "",
                  timeout: float = 1800.0, analysis_timeout: int = 3600,
                  max_cpu: int = 4, overwrite: bool = True) -> dict:
    """Import a binary into a Ghidra project via analyzeHeadless and export metadata."""
    gh, err = _require_ghidra()
    if err:
        return err
    src = Path(path)
    if not src.is_file():
        return {"error": f"input not found: {src}"}
    pdir = Path(project_dir) if project_dir else (ROOT / "ghidra_projects")
    pdir.mkdir(parents=True, exist_ok=True)
    pname = project_name or re.sub(r"[^A-Za-z0-9_.-]+", "_", src.stem).strip("_") or "reagent_proj"
    out = Path(out_dir) if out_dir else (pdir / f"{pname}_export")
    out.mkdir(parents=True, exist_ok=True)

    cmd = [gh["headless"], str(pdir), pname, "-import", str(src.resolve())]
    if overwrite:
        cmd.append("-overwrite")
    if base:
        cmd += ["-loader", loader or "Binary", "-loader-baseAddr", hex(int(str(base), 0))]
    elif loader:
        cmd += ["-loader", loader]
    cmd += ["-scriptPath", _ghidra_script_path(), "-postScript", "ReagentExport", str(out.resolve()),
            "-analysisTimeoutPerFile", str(int(analysis_timeout)), "-max-cpu", str(int(max_cpu))]
    run = _run(cmd, env_extra=_ghidra_env(gh), timeout=float(timeout),
               log_path=out / "ghidra_import.log")
    exported = _collect_export(out)
    ok = (run["exit_code"] == 0 and not run["timed_out"]
          and exported["summary"] is not None)
    res = {
        "ok": ok,
        "tool": "ghidra",
        "version": gh.get("version", ""),
        "input": str(src.resolve()),
        "input_sha256": _sha256_file(src),
        "project_dir": str(pdir),
        "project_name": pname,
        "out_dir": str(out),
        "command": cmd,
        **run,
        "summary": exported["summary"],
        "artifacts": exported["files"],
    }
    if not ok:
        res["error"] = ("ghidra import failed" if run["exit_code"] != 0
                        else "ghidra exited 0 but export summary.json was not produced")
    return res


def ghidra_export(project_dir: str, out_dir: str, program: str = "", *,
                  project_name: str = "", timeout: float = 600.0,
                  read_only: bool = True) -> dict:
    """Run ReagentExport on an existing program (read-only, no analysis)."""
    gh, err = _require_ghidra()
    if err:
        return err
    pdir = Path(project_dir)
    if not pdir.is_dir():
        return {"error": f"project_dir not found: {pdir}"}
    pname = project_name or _discover_project_name(pdir)
    if not pname:
        return {"error": f"no .gpr project file in {pdir}; pass project_name"}
    prog = program
    if not prog:
        found = _discover_programs(pdir, pname)
        if len(found) == 1:
            prog = found[0]
        elif not found:
            return {"error": f"no program found in {pdir / (pname + '.rep')}; pass program"}
        else:
            return {"error": f"multiple programs in project; pass program (one of {found})"}
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    cmd = [gh["headless"], str(pdir), pname, "-process", _program_arg(prog)]
    if read_only:
        cmd.append("-readOnly")
    cmd += ["-noanalysis", "-scriptPath", _ghidra_script_path(),
            "-postScript", "ReagentExport", str(out.resolve())]
    run = _run(cmd, env_extra=_ghidra_env(gh), timeout=float(timeout),
               log_path=out / "ghidra_export.log")
    exported = _collect_export(out)
    ok = (run["exit_code"] == 0 and not run["timed_out"]
          and exported["summary"] is not None)
    res = {
        "ok": ok, "tool": "ghidra", "version": gh.get("version", ""),
        "project_dir": str(pdir), "project_name": pname, "program": _program_arg(prog),
        "out_dir": str(out), "command": cmd, **run,
        "summary": exported["summary"], "artifacts": exported["files"],
    }
    if not ok:
        res["error"] = ("ghidra export failed" if run["exit_code"] != 0
                        else "ghidra exited 0 but export summary.json was not produced")
    return res


def ghidra_decompile(project_dir: str, targets, out_dir: str, *,
                     program: str = "", project_name: str = "",
                     timeout: float = 900.0, read_only: bool = True) -> dict:
    """Decompile functions containing target RVAs/VAs (Hex-Rays style Ghidra decompiler)."""
    gh, err = _require_ghidra()
    if err:
        return err
    pdir = Path(project_dir)
    if not pdir.is_dir():
        return {"error": f"project_dir not found: {pdir}"}
    if isinstance(targets, (list, tuple)):
        items = [str(t) for t in targets]
    else:
        items = [tok for tok in re.split(r"[\s,]+", str(targets or "")) if tok]
    items = [t for t in items if t]
    if not items:
        return {"error": "no targets given (RVA or VA hex values)"}
    pname = project_name or _discover_project_name(pdir)
    if not pname:
        return {"error": f"no .gpr project file in {pdir}; pass project_name"}
    prog = program
    if not prog:
        found = _discover_programs(pdir, pname)
        if len(found) == 1:
            prog = found[0]
        elif not found:
            return {"error": f"no program found in {pdir / (pname + '.rep')}; pass program"}
        else:
            return {"error": f"multiple programs in project; pass program (one of {found})"}
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    targets_file = out / "targets.txt"
    targets_file.write_text("\n".join(items) + "\n", encoding="utf-8")
    cmd = [gh["headless"], str(pdir), pname, "-process", _program_arg(prog)]
    if read_only:
        cmd.append("-readOnly")
    cmd += ["-noanalysis", "-scriptPath", _ghidra_script_path(),
            "-postScript", "ReagentDecomp", str(out.resolve()), str(targets_file.resolve())]
    run = _run(cmd, env_extra=_ghidra_env(gh), timeout=float(timeout),
               log_path=out / "ghidra_decompile.log")
    summary_path = out / "decompile_summary.json"
    summary = None
    if summary_path.is_file():
        try:
            summary = json.loads(summary_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            summary = None
    files: list[dict] = []
    if summary:
        for r in summary.get("results") or []:
            fname = r.get("file") or ""
            p = out / fname if fname else None
            if p is not None and p.is_file():
                files.append({"file": str(p), "bytes": p.stat().st_size,
                              "sha256": _sha256_file(p)})
    ok = (run["exit_code"] == 0 and not run["timed_out"] and summary is not None)
    if ok and int(summary.get("ok") or 0) == 0 and files == []:
        ok = False
    res = {
        "ok": ok, "tool": "ghidra", "version": gh.get("version", ""),
        "project_dir": str(pdir), "project_name": pname, "program": _program_arg(prog),
        "targets": items, "out_dir": str(out), "command": cmd, **run,
        "summary": summary, "files": files,
    }
    if not ok:
        res["error"] = ("ghidra decompile failed" if run["exit_code"] != 0
                        else "ghidra exited 0 but no decompiled output was produced")
    return res


# ---------------------------------------------------------------- artifacts

def _load_config(config, config_path: str) -> dict:
    if config_path:
        data = json.loads(Path(config_path).read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise ValueError("config JSON root must be an object")
        return data
    if isinstance(config, dict):
        return config
    raise ValueError("give config (object) or config_path")


def _safe_ident(name: str) -> str:
    s = re.sub(r"[^A-Za-z0-9_]+", "_", str(name)).strip("_")
    return s or "x"


def _hex_int(v, default: int = 0) -> int:
    if v is None:
        return default
    if isinstance(v, int):
        return v
    return int(str(v), 0)


_IDA_TEMPLATE = r'''# ReAgent IDAPython export script - generated for IDA (ida64.exe / IDA Pro).
# Usage: ida64.exe -A -S"<this file>" <binary>
#    or: File > Script file... inside IDA.
import json
import os
import re

CONFIG = json.loads(__CONFIG__)


def _base():
    return int(CONFIG.get("image_base") or 0, 0)


def _module_ea(module, rva):
    import idaapi
    rva_v = int(rva, 0) if isinstance(rva, str) else int(rva)
    try:
        base = idaapi.get_imagebase()
    except Exception:
        base = _base()
    if base is None:
        base = _base()
    return base + rva_v


def apply_targets():
    import ida_name
    applied = []
    for t in CONFIG.get("targets") or []:
        name = t.get("name") or ""
        try:
            ea = _module_ea(t.get("module") or CONFIG.get("module") or "", t.get("rva", 0))
            safe = re.sub(r"[^A-Za-z0-9_]+", "_", name).strip("_") or ("sub_%X" % ea)
            ok = ida_name.set_name(ea, "reagent_" + safe, ida_name.SN_FORCE)
            applied.append({"name": name, "ea": "0x%X" % ea, "ok": bool(ok)})
        except Exception as exc:
            applied.append({"name": name, "error": str(exc)})
    return applied


def apply_field_comments():
    import ida_bytes
    count = 0
    for cls in (CONFIG.get("classes") or {}).values():
        if not isinstance(cls, dict):
            continue
        base_off = cls.get("address", cls.get("base_rva"))
        if base_off is None:
            continue
        base_ea = _module_ea(cls.get("module") or CONFIG.get("module") or "", base_off)
        for field, spec in (cls.get("fields") or {}).items():
            off = spec.get("offset") if isinstance(spec, dict) else spec
            if off is None:
                continue
            try:
                off_v = int(off, 0) if isinstance(off, str) else int(off)
                ea = base_ea + off_v
                cmt = "ReAgent %s.%s (off 0x%X)" % (cls.get("name") or "?", field, off_v)
                ida_bytes.set_cmt(ea, cmt, True)
                count += 1
            except Exception:
                continue
    return count


def decompile_targets(out_dir):
    import ida_hexrays
    if not ida_hexrays.init_hexrays_plugin():
        return {"ok": 0, "failed": [{"error": "hexrays plugin not initialized"}]}
    os.makedirs(out_dir, exist_ok=True)
    ok = 0
    failed = []
    for t in CONFIG.get("targets") or []:
        try:
            rva = int(t.get("rva", 0), 0) if isinstance(t.get("rva"), str) else int(t.get("rva", 0))
            ea = _module_ea(t.get("module") or CONFIG.get("module") or "", rva)
            cf = ida_hexrays.decompile(ea)
            if cf is None:
                failed.append({"name": t.get("name"), "ea": "0x%X" % ea,
                               "error": "decompile returned None"})
                continue
            path = os.path.join(out_dir, "%x.c" % rva)
            with open(path, "w", encoding="utf-8") as fh:
                fh.write("// ReAgent/IDA Hex-Rays decompile: %s\n" % (t.get("name") or ""))
                fh.write(str(cf))
            ok += 1
        except Exception as exc:
            failed.append({"name": t.get("name"), "error": str(exc)})
    return {"ok": ok, "failed": failed}


def main():
    out_dir = CONFIG.get("out_dir") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "ida_out")
    os.makedirs(out_dir, exist_ok=True)
    report = {"tool": "ida", "script": os.path.abspath(__file__)}
    try:
        import ida_auto
        import ida_kernwin
        ida_auto.auto_wait()
        report["targets"] = apply_targets()
        report["field_comments"] = apply_field_comments()
        if CONFIG.get("decompile", True) and CONFIG.get("targets"):
            report["decompile"] = decompile_targets(out_dir)
        try:
            report["ida_version"] = ida_kernwin.get_kernel_version()
        except Exception:
            report["ida_version"] = ""
    except Exception as exc:
        report["error"] = "%s: %s" % (type(exc).__name__, exc)
    with open(os.path.join(out_dir, "ida_report.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
    print("ReAgent: wrote %s" % os.path.join(out_dir, "ida_report.json"))


if __name__ == "__main__":
    main()
'''


def _artifact_path(out_path: str, kind: str, cfg: dict) -> Path:
    if out_path:
        return Path(out_path)
    stem = _safe_ident(cfg.get("name") or "reagent")
    defaults = {
        "ida_script": f"{stem}_ida_export.py",
        "x64dbg_script": f"{stem}_targets.x64dbg",
        "reclass": f"{stem}.reclass",
        "cheat_table": f"{stem}.CT",
    }
    return ARTIFACTS_DIR / defaults[kind]


def _export_ida(cfg: dict) -> tuple[str, dict]:
    cfg = dict(cfg)
    cfg.setdefault("image_base", "0x140000000")
    cfg.setdefault("module", "")
    cfg.setdefault("targets", [])
    cfg.setdefault("classes", {})
    cfg.setdefault("decompile", True)
    cfg.setdefault("out_dir", "")
    src = _IDA_TEMPLATE.replace("__CONFIG__", json.dumps(json.dumps(cfg, ensure_ascii=False)))
    try:
        ast.parse(src)
    except SyntaxError as e:
        raise ValueError(f"generated IDA script failed ast.parse: {e}") from e
    job = {
        "tool": "ida",
        "executed": False,
        "usage": 'ida64.exe -A -S"<this script>" <binary>',
        "image_base": cfg.get("image_base"),
        "module": cfg.get("module"),
        "targets": cfg.get("targets"),
        "classes": cfg.get("classes"),
        "decompile": cfg.get("decompile"),
        "syntax_validated_with": "ast.parse",
    }
    return src, job


def _export_x64dbg(cfg: dict) -> tuple[str, dict]:
    module = str(cfg.get("module") or "Game.exe")
    targets = cfg.get("targets") or []
    if not targets:
        raise ValueError("config.targets is required: [{name, rva, module?, dump_size?, dump_path?}]")
    dump_dir = Path(cfg.get("dump_dir") or ".")
    lines = [
        "// ReAgent x64dbg script - generated; load with x64dbg > Script > Load Script",
        f"// module={module} targets={len(targets)}",
        "",
    ]
    job_targets: list[dict] = []
    for i, t in enumerate(targets):
        if not isinstance(t, dict):
            raise ValueError(f"targets[{i}] must be an object")
        name = str(t.get("name") or f"target_{i}")
        rva = _hex_int(t.get("rva"), -1)
        if rva < 0:
            raise ValueError(f"targets[{i}] ({name}) needs a numeric rva")
        mod = str(t.get("module") or module)
        addr = f"{mod}:$0x{rva:x}"
        lines.append(f"// {name} @ {mod}+0x{rva:x}")
        lines.append(f"bp {addr}")
        dump_size = _hex_int(t.get("dump_size"), 0)
        if dump_size > 0:
            dump_path = str(Path(t.get("dump_path") or (dump_dir / f"{_safe_ident(name)}.bin")))
            inner = (f'log "ReAgent hit {name} rva=0x{rva:x}"; '
                     f'savedata "{dump_path}", {addr}, {dump_size}')
            job_targets.append({"name": name, "module": mod, "rva": f"0x{rva:x}",
                                "address": addr, "dump_size": dump_size,
                                "dump_path": dump_path})
        else:
            inner = f'log "ReAgent hit {name} rva=0x{rva:x}"'
            job_targets.append({"name": name, "module": mod, "rva": f"0x{rva:x}",
                                "address": addr})
        lines.append(f'SetBreakpointCommand {addr}, "{inner.replace(chr(34), chr(92) + chr(34))}"')
        lines.append("")
    src = "\n".join(lines) + "\n"
    job = {
        "tool": "x64dbg",
        "executed": False,
        "usage": "x64dbg > Script > Load Script",
        "module": module,
        "targets": job_targets,
    }
    return src, job


_RECLASS_TYPES = {
    "hex8": 7, "uint8": 7, "int8": 7, "byte": 7,
    "hex16": 6, "uint16": 6, "int16": 6, "short": 6,
    "hex32": 4, "uint32": 4, "int32": 4, "int": 4,
    "hex64": 5, "uint64": 5, "int64": 5, "long": 5,
    "pointer": 8, "ptr": 8, "pointer64": 9, "ptr64": 9,
    "float": 13, "double": 14, "bool": 17, "text": 18, "string": 18,
    "wtext": 19, "wstring": 19, "vector3": 23, "vtable": 26,
    "class": 28, "struct": 28,
}
_RECLASS_SIZES = {4: 4, 5: 8, 6: 2, 7: 1, 8: 8, 9: 8, 10: 4, 11: 4, 12: 8,
                  13: 4, 14: 8, 17: 1, 23: 12, 26: 8, 28: 0, 29: 8}


def _reclass_type(raw) -> int:
    if isinstance(raw, int):
        return raw
    key = str(raw or "hex32").strip().lower()
    if key in _RECLASS_TYPES:
        return _RECLASS_TYPES[key]
    if key.startswith("0x") or key.isdigit():
        return int(key, 0)
    raise ValueError(f"unknown ReClass type {raw!r}")


def _normalize_struct_classes(cfg: dict) -> list[dict]:
    raw = cfg.get("classes")
    out: list[dict] = []
    if isinstance(raw, dict):
        for cname, spec in raw.items():
            if isinstance(spec, dict) and ("fields" in spec or "size" in spec) and not any(
                    k.startswith("0x") for k in spec):
                entry = {"name": cname, **spec}
            else:
                entry = {"name": cname, "fields": spec}
            out.append(entry)
    elif isinstance(raw, list):
        for i, spec in enumerate(raw):
            if not isinstance(spec, dict):
                raise ValueError(f"classes[{i}] must be an object")
            out.append({"name": spec.get("name") or f"Class{i}", **spec})
    else:
        raise ValueError("config.classes is required (dict or list)")
    if not out:
        raise ValueError("config.classes is empty")
    return out


def _struct_fields(spec: dict) -> list[dict]:
    raw = spec.get("fields")
    fields: list[dict] = []
    if isinstance(raw, dict):
        for fname, fv in raw.items():
            if isinstance(fv, dict):
                fields.append({"name": fname, **fv})
            else:
                fields.append({"name": fname, "offset": fv})
    elif isinstance(raw, list):
        for i, fv in enumerate(raw):
            if not isinstance(fv, dict):
                raise ValueError(f"field[{i}] must be an object")
            fields.append(dict(fv))
    else:
        raise ValueError(f"class {spec.get('name')!r}: fields must be dict or list")
    for f in fields:
        if not f.get("name"):
            raise ValueError(f"class {spec.get('name')!r}: a field has no name")
        if f.get("offset") is None:
            raise ValueError(f"class {spec.get('name')!r}: field {f['name']!r} has no offset")
        f["offset_int"] = _hex_int(f["offset"])
    fields.sort(key=lambda f: f["offset_int"])
    return fields


def _export_reclass(cfg: dict) -> tuple[str, dict]:
    classes = _normalize_struct_classes(cfg)
    lines = ['<?xml version="1.0" encoding="utf-8"?>', "<ReClass>"]
    job_classes: list[dict] = []
    total_fields = 0
    for spec in classes:
        cname = str(spec.get("name") or "")
        if not cname:
            raise ValueError("class without name")
        fields = _struct_fields(spec)
        end = 0
        for f in fields:
            t = _reclass_type(f.get("type", "hex32"))
            size = _hex_int(f.get("size"), _RECLASS_SIZES.get(t, 0) or 0)
            f["type_int"] = t
            f["size_int"] = size
            end = max(end, f["offset_int"] + size)
        csize = _hex_int(spec.get("size"), end)
        ccomment = str(spec.get("comment") or "")
        lines.append(
            f"  <Class Name={xml_quoteattr(cname)} Type=\"28\" Size=\"0x{csize:x}\" "
            f"Comment={xml_quoteattr(ccomment)}>")
        for f in fields:
            comment = str(f.get("comment") or f"offset=0x{f['offset_int']:x}")
            lines.append(
                f"    <Node Name={xml_quoteattr(str(f['name']))} Type=\"{f['type_int']}\" "
                f"Size=\"0x{f['size_int']:x}\" bHidden=\"false\" Comment={xml_quoteattr(comment)} />")
        lines.append("  </Class>")
        job_classes.append({"name": cname, "size": f"0x{csize:x}", "fields": [
            {"name": f["name"], "offset": f"0x{f['offset_int']:x}",
             "type": f["type_int"], "size": f["size_int"]} for f in fields]})
        total_fields += len(fields)
    lines.append("</ReClass>")
    src = "\n".join(lines) + "\n"
    try:
        root = ET.fromstring(src)
    except ET.ParseError as e:
        raise ValueError(f"generated .reclass XML failed parse: {e}") from e
    nodes = root.findall("./Class/Node")
    if len(nodes) != total_fields:
        raise ValueError("generated .reclass node count mismatch")
    job = {"tool": "reclass", "executed": False, "format": "ReClass 2015 XML",
           "classes": job_classes, "field_count": total_fields,
           "validated_with": "xml.etree.ElementTree round-trip"}
    return src, job


_CE_TYPES = {
    "byte": "Byte", "uint8": "Byte", "int8": "Byte", "bool": "Byte", "1byte": "Byte",
    "2bytes": "2 Bytes", "int16": "2 Bytes", "uint16": "2 Bytes", "short": "2 Bytes",
    "4bytes": "4 Bytes", "int32": "4 Bytes", "uint32": "4 Bytes", "int": "4 Bytes",
    "8bytes": "8 Bytes", "int64": "8 Bytes", "uint64": "8 Bytes", "pointer": "8 Bytes",
    "ptr": "8 Bytes",
    "float": "Float", "single": "Float", "double": "Double",
    "string": "String", "text": "String", "aob": "Array of byte", "bytes": "Array of byte",
}


def _ce_type(raw) -> str:
    key = str(raw or "4bytes").strip().lower()
    if key in _CE_TYPES:
        return _CE_TYPES[key]
    for known in ("Byte", "2 Bytes", "4 Bytes", "8 Bytes", "Float", "Double", "String"):
        if key == known.lower():
            return known
    raise ValueError(f"unknown Cheat Engine VariableType {raw!r}")


def _export_cheat_table(cfg: dict) -> tuple[str, dict]:
    entries = cfg.get("entries") or []
    if not entries:
        raise ValueError("config.entries is required: [{description, module?, rva?, address?, type?, offsets?}]")
    default_module = str(cfg.get("module") or "")
    lines = ['<?xml version="1.0" encoding="utf-8"?>',
             '<CheatTable CheatEngineTableVersion="45">',
             '  <CheatEntries>']
    job_entries: list[dict] = []
    for i, e in enumerate(entries):
        if not isinstance(e, dict):
            raise ValueError(f"entries[{i}] must be an object")
        desc = str(e.get("description") or f"entry_{i}")
        vtype = _ce_type(e.get("type"))
        module = str(e.get("module") or default_module)
        if e.get("address"):
            address = str(e["address"])
        elif e.get("rva") is not None:
            rva = _hex_int(e.get("rva"))
            address = f"{module}+0x{rva:x}" if module else f"0x{rva:x}"
        else:
            raise ValueError(f"entries[{i}] ({desc}) needs address or rva")
        offsets = e.get("offsets") or []
        lines.append("    <CheatEntry>")
        lines.append(f"      <ID>{i}</ID>")
        lines.append(f"      <Description>{xml_escape(desc)}</Description>")
        lines.append(f"      <VariableType>{vtype}</VariableType>")
        lines.append(f"      <Address>{xml_escape(address)}</Address>")
        if offsets:
            lines.append("      <Offsets>")
            for off in offsets:
                lines.append(f"        <Offset>{_hex_int(off):x}</Offset>")
            lines.append("      </Offsets>")
        lines.append("    </CheatEntry>")
        job_entries.append({"id": i, "description": desc, "type": vtype,
                            "address": address, "offsets": [f"{_hex_int(o):x}" for o in offsets]})
    lines += ['  </CheatEntries>', '</CheatTable>']
    src = "\n".join(lines) + "\n"
    try:
        root = ET.fromstring(src)
    except ET.ParseError as e:
        raise ValueError(f"generated .CT XML failed parse: {e}") from e
    if root.tag != "CheatTable" or len(root.findall("./CheatEntries/CheatEntry")) != len(entries):
        raise ValueError("generated .CT structure check failed")
    job = {
        "tool": "cheat_engine",
        "executed": False,
        "table_version": "45",
        "entries": job_entries,
        "offsets_order": "written in the order supplied in config.entries[].offsets",
        "validated_with": "xml.etree.ElementTree round-trip",
    }
    return src, job


_EXPORTERS = {
    "ida_script": _export_ida,
    "ida": _export_ida,
    "x64dbg_script": _export_x64dbg,
    "x64dbg": _export_x64dbg,
    "reclass": _export_reclass,
    "cheat_table": _export_cheat_table,
    "ct": _export_cheat_table,
}


def export_artifact(kind: str, out_path: str = "", config: dict | None = None,
                    config_path: str = "") -> dict:
    """Generate an external-tool artifact from a config; never executes the tool."""
    key = str(kind or "").strip().lower()
    fn = _EXPORTERS.get(key)
    if fn is None:
        return {"error": f"unknown artifact kind {kind!r}; expected one of "
                         "ida_script, x64dbg_script, reclass, cheat_table"}
    try:
        cfg = _load_config(config, config_path)
        cfg = dict(cfg)
        cfg.setdefault("name", "")
        if not cfg.get("name") and out_path:
            cfg["name"] = Path(out_path).stem
        src, job = fn(cfg)
    except (OSError, json.JSONDecodeError, ValueError, TypeError) as e:
        return {"error": str(e)}
    out = _artifact_path(out_path, "ida_script" if key in ("ida_script", "ida") else key, cfg)
    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        out.write_text(src, encoding="utf-8")
    except OSError as e:
        return {"error": f"cannot write {out}: {e}"}
    job_path = Path(str(out) + ".job.json")
    job_doc = {
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "artifact_kind": key,
        "artifact_path": str(out),
        "artifact_sha256": _sha256_text(src),
        "source_config": config_path or "inline",
        **job,
    }
    job_text = json.dumps(job_doc, indent=2, ensure_ascii=False) + "\n"
    job_path.write_text(job_text, encoding="utf-8")
    return {
        "ok": True,
        "kind": key,
        "tool": job_doc["tool"],
        "path": str(out),
        "bytes": len(src.encode("utf-8")),
        "sha256": _sha256_text(src),
        "job": str(job_path),
        "job_sha256": _sha256_text(job_text),
        "executed": False,
        "validated": job_doc.get("validated_with") or job_doc.get("syntax_validated_with"),
        "note": "artifact generated and validated structurally only; target tool not executed",
    }
