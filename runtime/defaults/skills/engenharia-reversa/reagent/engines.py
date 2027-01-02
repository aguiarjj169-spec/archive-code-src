"""reagent.engines — fingerprint the engine behind a live process."""

from __future__ import annotations

from .winmem import Process

KNOWN = {
    "unity-il2cpp": {
        "GameAssembly.dll", "UnityPlayer.dll", "baselib.dll",
    },
    "unity-mono": {
        "mono-2.0-bdwgc.dll", "mono-2.0-boehm.dll", "Assembly-CSharp.dll",
    },
    "unreal": {
        "Engine.dll", "UnrealEditor.exe", "UE4Game.exe",
    },
    "source2": {
        "client.dll", "engine2.dll", "scenesystem.dll", "networksystem.dll",
    },
    "godot": {
        "libgodot.windows.editor.x86_64.dll", "godot.exe",
    },
}

HINTS = {
    "unity-il2cpp": [
        "Modules: GameAssembly.dll (native IL2CPP code) + UnityPlayer.dll.",
        "Dump metadata: Il2CppDumper with GameAssembly.dll + <Game>_Data/il2cpp_data/Metadata/global-metadata.dat.",
        "Get field offsets from dump.cs (reagent il2cpp), static instances from rr_gom_scan-style RIP-relative scans.",
    ],
    "unity-mono": [
        "Modules include mono-*.dll and Assembly-CSharp.dll.",
        "Dump managed code: dnSpy / ilspy on <Game>_Data/Managed/Assembly-CSharp.dll, or Mono module API.",
        "Static fields live in class vtable slots; field offsets are managed metadata, not raw offsets.",
    ],
    "unreal": [
        "Typical modules: <Game>-Win64-Shipping.exe, Engine.dll, CoreUObject; UE4/UE5.",
        "Dump SDK with UE4SS / Dumper-7; find GObjects/GNames/FNamePool and UWorld chain.",
        "PlayerCameraManager -> CameraCachePrivate.POV for view matrix; RootComponent -> ComponentToWorld for positions.",
    ],
    "source2": [
        "Typical modules: client.dll, engine2.dll, scenesystem.dll, networksystem.dll.",
        "Use the schema system for field offsets (schema dump) instead of hardcoded structs.",
        "Entity list / player controller exposed via interfaces; scene node + bone array.",
    ],
    "godot": [
        "Godot runtime; engine is open source, so symbol/struct layouts can be derived from version.",
        "Identify Godot version from exe/resources; GDScript vs C# decides dump tooling.",
    ],
    "generic": [
        "No known engine signature. Start from strings/xrefs in the main module, then "
        "use pointer scans and live validation to identify the entity graph.",
    ],
}


def detect_from_modules(names: list[str]) -> dict:
    low = {n.lower() for n in names}
    scores: dict[str, int] = {}
    for engine, markers in KNOWN.items():
        hits = sorted(m for m in markers if m.lower() in low)
        if hits:
            scores[engine] = len(hits)

    # Unreal shipping executables are often *-Win64-Shipping.exe with no Engine.dll visible.
    if not scores.get("unreal"):
        ue_like = [n for n in names if n.lower().endswith(("-win64-shipping.exe", "-win64-shipping.dll"))
                   or "unreal" in n.lower()]
        if ue_like:
            scores["unreal"] = max(1, len(ue_like))

    engine = max(scores, key=scores.get) if scores else "generic"
    return {
        "engine": engine,
        "scores": scores,
        "process_is_wow64_hint": None,
        "hints": HINTS[engine],
    }


def detect_process(proc: Process) -> dict:
    mods = proc.modules()
    names = [m.name for m in mods]
    result = detect_from_modules(names)
    result["pid"] = proc.pid
    result["process"] = proc.info.name
    result["is_wow64"] = proc.is_wow64()

    # Locate il2cpp metadata near the executable for Unity IL2CPP.
    meta = None
    exe_path = mods[0].path if mods else ""
    if result["engine"] == "unity-il2cpp" and exe_path:
        from pathlib import Path
        data_dir = Path(exe_path).parent / (Path(exe_path).stem + "_Data")
        cand = data_dir / "il2cpp_data" / "Metadata" / "global-metadata.dat"
        meta = {"path": str(cand), "exists": cand.is_file()}
    result["il2cpp_metadata"] = meta
    result["modules_total"] = len(mods)
    result["main_module"] = {"name": mods[0].name, "base": f"0x{mods[0].base:x}",
                             "size": mods[0].size, "path": mods[0].path} if mods else None
    return result
