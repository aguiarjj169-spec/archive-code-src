---
name: ac-screenshot-detection
description: "Understand how anti-cheat captures screenshots/desktop and detects overlays, and how capture exclusion and internal rendering change what is seen."
---

# Screenshot & Overlay Detection

Some AC products take periodic screenshots of the desktop or game window and upload them for review/ML. External overlays drawn on the desktop can appear; capture-excluded windows (WDA_EXCLUDEFROMCAPTURE) or internal rendering inside the game present path change the picture.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Understand how anti-cheat captures screenshots/desktop and detects overlays, and how capture exclusion and internal rendering change what is seen.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Determine capture method: BitBlt/PrintWindow from AC service, DXGI desktop duplication, or in-process backbuffer capture.
2. Test what the capture sees: run a capture script yourself with the overlay active and compare variants.
3. Apply WDA_EXCLUDEFROMCAPTURE to external overlay windows (Windows 10 2004+); note BitBlt of desktop may show black block where overlay window is.
4. Alternatively render internally in the game's Present (invisible to external capture but visible in backbuffer captures).
5. Evaluate behavioral review risk: screenshots review players' view; clean visuals and reasonable behavior reduce flags.

## Technical playbook

- **WDA_EXCLUDEFROMCAPTURE:** SetWindowDisplayAffinity with WDA_EXCLUDEFROMCAPTURE makes the window invisible to capture but still visible to the user.
- **Black box artifact:** Desktop capture may include a black rectangle over the excluded window region instead of the game - visible to reviewers.
- **Backbuffer capture:** In-process capture of the swapchain backbuffer includes internally rendered overlays and ESP.
- **External overlay:** Transparent layered window over the game is captured by desktop capture unless excluded.
- **Periodic upload:** Capture timing is server-driven; disabling capture can be a detection, so understand whether capture is required for session.

## Quality gates

- [ ] Capture method and timing identified in lab.
- [ ] Own capture test screenshots recorded for overlay active/hidden/excluded variants.
- [ ] Chosen overlay approach documented with what reviewers would see.
- [ ] Residual visual artifacts (black boxes, overlay in backbuffer) acknowledged.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-handle-stripping` - Handle Stripping & Access Evasion
- `ac-etw-telemetry` - ETW & Telemetry Blinding
- `ac-heartbeat` - Heartbeat & Watchdog Analysis
