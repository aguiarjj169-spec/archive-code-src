"""reagent.cli — command line for reverse engineering."""

from __future__ import annotations

import argparse
import json
import sys

from . import il2cpp, tools


def _emit(obj, as_json: bool) -> None:
    if as_json:
        print(json.dumps(obj, indent=2, ensure_ascii=False))
        return
    if isinstance(obj, dict) and "error" in obj:
        print(f"error: {obj['error']}", file=sys.stderr)
        return
    print(json.dumps(obj, indent=2, ensure_ascii=False))


def _has_error(obj) -> bool:
    return isinstance(obj, dict) and "error" in obj


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="reagent", description="Reverse engineering toolkit (offsets, scans, dumps)")
    p.add_argument("-v", "--verbose", action="store_true", help="verbose logging")
    sub = p.add_subparsers(dest="cmd", required=True)

    sp = sub.add_parser("processes", help="list running processes")
    sp.add_argument("--filter", default="")

    sp = sub.add_parser("modules", help="list modules of a process")
    sp.add_argument("target")
    sp.add_argument("--filter", default="")

    sp = sub.add_parser("detect", help="detect engine of a live process")
    sp.add_argument("target")

    sp = sub.add_parser("read", help="read memory from a process")
    sp.add_argument("target")
    sp.add_argument("address", help="0x..., decimal, module+0x1234")
    sp.add_argument("size", type=lambda x: int(x, 0))
    sp.add_argument("--module", default="", help="treat address as offset inside this module")

    sp = sub.add_parser("scan", help="AOB pattern scan in a process")
    sp.add_argument("target")
    sp.add_argument("pattern", help="e.g. '48 8B 05 ?? ?? ?? ?? 48 85 C0'")
    sp.add_argument("--module", default="")
    sp.add_argument("--max", type=int, default=32)

    sp = sub.add_parser("dump", help="dump a loaded module to a file")
    sp.add_argument("target")
    sp.add_argument("module")
    sp.add_argument("out")

    sp = sub.add_parser("pointer", help="find static pointer chains to an address")
    sp.add_argument("target")
    sp.add_argument("module")
    g = sp.add_mutually_exclusive_group(required=True)
    g.add_argument("--address", help="absolute or module+0x...")
    g.add_argument("--offset", help="offset inside --module")
    sp.add_argument("--depth", type=int, default=3)
    sp.add_argument("--max-offset", type=lambda x: int(x, 0), default=0x400)

    sp = sub.add_parser("pe", help="parse PE headers/sections")
    sp.add_argument("path")

    sp = sub.add_parser("strings", help="extract/search strings in a file")
    sp.add_argument("path")
    sp.add_argument("--find", default="")
    sp.add_argument("--min", type=int, default=6)
    sp.add_argument("--limit", type=int, default=64)

    sp = sub.add_parser("xrefs", help="RIP-relative xrefs to RVA/VA in a PE file")
    sp.add_argument("path")
    sp.add_argument("target", help="RVA (0x...) or VA")
    sp.add_argument("--max", type=int, default=64)

    sp = sub.add_parser("il2cpp", help="parse Il2CppDumper dump.cs and list offsets")
    sp.add_argument("dump")
    sp.add_argument("--class", dest="class_filter", default="")
    sp.add_argument("--methods", action="store_true")
    sp.add_argument("--max", type=int, default=40)
    sp.add_argument("--save", metavar="NAME", default="", help="save offsets as JSON+header")
    sp.add_argument("--out", default="", help="output directory for --save")

    sp = sub.add_parser("chain", help="validate a pointer chain live (module+static, then offsets)")
    sp.add_argument("target")
    sp.add_argument("module")
    sp.add_argument("static", help="static offset in module (e.g. 0x1A2B3C)")
    sp.add_argument("offsets", nargs="*", help="chain offsets, e.g. 0x10 0x20")
    sp.add_argument("--read-size", type=lambda x: int(x, 0), default=0)

    sp = sub.add_parser("retools", help="detect external RE tools (Ghidra, IDA, x64dbg, ReClass, Cheat Engine)")

    sp = sub.add_parser("ghidra", help="run Ghidra headless import/export/decompile")
    gsub = sp.add_subparsers(dest="ghidra_cmd", required=True)
    gi = gsub.add_parser("import", help="import a binary into a Ghidra project and export metadata")
    gi.add_argument("path")
    gi.add_argument("--project-dir", default="")
    gi.add_argument("--project-name", default="")
    gi.add_argument("--out-dir", default="")
    gi.add_argument("--base", default="")
    gi.add_argument("--loader", default="")
    gi.add_argument("--timeout", type=float, default=1800.0)
    gi.add_argument("--analysis-timeout", type=int, default=3600)
    gi.add_argument("--max-cpu", type=int, default=4)
    gi.add_argument("--no-overwrite", action="store_true")
    ge = gsub.add_parser("export", help="export functions/imports/strings from an existing Ghidra program")
    ge.add_argument("project_dir")
    ge.add_argument("--out-dir", default="")
    ge.add_argument("--program", default="")
    ge.add_argument("--project-name", default="")
    ge.add_argument("--timeout", type=float, default=600.0)
    ge.add_argument("--rw", action="store_true", help="allow Ghidra to write to the project (default read-only)")
    gd = gsub.add_parser("decompile", help="decompile functions at target RVAs/VAs")
    gd.add_argument("project_dir")
    gd.add_argument("targets", nargs="+", help="RVA or VA hex values")
    gd.add_argument("--out-dir", default="")
    gd.add_argument("--program", default="")
    gd.add_argument("--project-name", default="")
    gd.add_argument("--timeout", type=float, default=900.0)
    gd.add_argument("--rw", action="store_true", help="allow Ghidra to write to the project (default read-only)")

    sp = sub.add_parser("sdk", help="extract sdk.json + SDK.hpp from an engine dump (IL2CPP/Unreal/Source 2)")
    sp.add_argument("source")
    sp.add_argument("--out-dir", default="")
    sp.add_argument("--name", default="")
    sp.add_argument("--engine", default="auto", help="auto, unity-il2cpp, unreal, source2")
    sp.add_argument("--class-filter", default="")
    sp.add_argument("--max-classes", type=int, default=50)
    sp.add_argument("--all", action="store_true", dest="all_classes")

    sp = sub.add_parser("export", help="generate an external-tool artifact (ida_script, x64dbg_script, reclass, cheat_table)")
    sp.add_argument("kind")
    sp.add_argument("--out", default="")
    sp.add_argument("--config", default="", help="JSON config path")

    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    as_json = True
    cmd = args.cmd
    try:
        if cmd == "processes":
            res = tools.op_list_processes(args.filter)
        elif cmd == "modules":
            res = tools.op_modules(args.target, args.filter)
        elif cmd == "detect":
            res = tools.op_detect_engine(args.target)
        elif cmd == "read":
            res = tools.op_read_memory(args.target, args.address, args.size, args.module)
        elif cmd == "scan":
            res = tools.op_scan_pattern(args.target, args.pattern, args.module, args.max)
        elif cmd == "dump":
            res = tools.op_dump_module(args.target, args.module, args.out)
        elif cmd == "pointer":
            res = tools.op_pointer_chains(
                args.target, args.module,
                target_address=args.address or "",
                target_offset=args.offset or "",
                max_depth=args.depth, max_offset=args.max_offset)
        elif cmd == "pe":
            res = tools.op_analyze_pe(args.path)
        elif cmd == "strings":
            res = tools.op_strings_file(args.path, args.find, args.min, args.limit)
        elif cmd == "xrefs":
            res = tools.op_xrefs(args.path, args.target, args.max)
        elif cmd == "il2cpp":
            res = tools.op_il2cpp_dump(args.dump, args.class_filter, args.methods, args.max)
            if not _has_error(res) and args.save:
                classes = il2cpp.load(args.dump)
                omap = il2cpp.offsets_map(classes, args.class_filter or None)
                saved = tools.op_save_offsets(args.save, omap, args.out)
                res["saved"] = saved
        elif cmd == "chain":
            res = tools.op_resolve_chain(args.target, args.module, args.static,
                                         args.offsets, args.read_size)
        elif cmd == "retools":
            res = tools.op_detect_tools()
        elif cmd == "ghidra":
            if args.ghidra_cmd == "import":
                res = tools.op_ghidra_import(
                    args.path, project_dir=args.project_dir, project_name=args.project_name,
                    out_dir=args.out_dir, base=args.base, loader=args.loader,
                    timeout=args.timeout, analysis_timeout=args.analysis_timeout,
                    max_cpu=args.max_cpu, overwrite=not args.no_overwrite)
            elif args.ghidra_cmd == "export":
                res = tools.op_ghidra_export(
                    args.project_dir, out_dir=args.out_dir, program=args.program,
                    project_name=args.project_name, timeout=args.timeout,
                    read_only=not args.rw)
            elif args.ghidra_cmd == "decompile":
                res = tools.op_ghidra_decompile(
                    args.project_dir, args.targets, out_dir=args.out_dir,
                    program=args.program, project_name=args.project_name,
                    timeout=args.timeout, read_only=not args.rw)
            else:
                return 2
        elif cmd == "sdk":
            res = tools.op_sdk_dump(
                args.source, out_dir=args.out_dir, name=args.name, engine=args.engine,
                class_filter=args.class_filter, max_classes=args.max_classes,
                all_classes=args.all_classes)
        elif cmd == "export":
            res = tools.op_export_artifact(
                args.kind, out_path=args.out, config_path=args.config)
        else:
            return 2
    except KeyboardInterrupt:
        print("interrupted", file=sys.stderr)
        return 130
    _emit(res, as_json)
    return 1 if _has_error(res) else 0


if __name__ == "__main__":
    raise SystemExit(main())
