---
name: ov-capture-exclusion
description: "Use SetWindowDisplayAffinity and window styles to exclude overlays from screen capture and make them unobtrusive to streaming/recording."
---

# Capture Exclusion & Stealth Windows

WDA_EXCLUDEFROMCAPTURE makes a window invisible to screen capture APIs (BitBlt, DXGI duplication, OBS window capture) while still visible to the user. It is a display-affinity flag, not a full anti-screenshot system; understand exactly what it hides and what artifacts remain.

**Category:** Overlay & Client UX

## When to use

- The job touches: Use SetWindowDisplayAffinity and window styles to exclude overlays from screen capture and make them unobtrusive to streaming/recording.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Overlay & Client UX` stage.

## Workflow

1. Call SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE) after creating the overlay window (Windows 10 version 2004+).
2. Check the return and GetLastError for unsupported OS/flag; fallback WDA_MONITOR behavior differs.
3. Test with Snipping Tool, OBS (display capture and window capture), and DXGI duplication to see exactly what is captured.
4. Document artifacts: display capture may show a black rectangle where overlay is; window capture of game should exclude overlay entirely.
5. Combine with click-through and no-activate styles; do not rely on it as the only anti-detection layer.

## Technical playbook

- **Flag values:** WDA_NONE=0, WDA_MONITOR=1 (shows black on capture), WDA_EXCLUDEFROMCAPTURE=0x11 (invisible to capture, removed from image).
- **Applied per window:** Only affects that window's pixels in capture; internal overlays rendered into the game backbuffer are not covered.
- **OS support:** Windows 10 2004 (build 19041)+; older builds return failure or behave like WDA_MONITOR.
- **Capture methods:** DXGI desktop duplication, GDI BitBlt and Windows Graphics Capture may treat excluded windows differently.
- **Streaming risk:** Streamers using capture may see the game without overlay - that is the point; reviewers of in-process captures still see internal overlays.

## Quality gates

- [ ] Affinity call succeeds and GetLastError is zero on target OS.
- [ ] Capture test matrix (Snipping Tool / OBS / DXGI) recorded with observed results.
- [ ] Artifacts (black region or missing overlay) documented.
- [ ] Fallback path exists when OS does not support the flag.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ov-external-overlay` - External Overlay Window
- `ov-menu-config` - Cheat Menu & Config System
- `ov-imgui-theme` - ImGui Theme & Styling
