---
name: mem-injection-selection
description: "Choose the right injection technique (LoadLibrary, manual map, APC, thread hijack, module stomp) for the target's anti-cheat and goal."
---

# Injection Method Selection

There is no best injection method, only a tradeoff between stealth, stability and complexity. Map the target's protection level and the artifact you need (external read-only, overlay, internal hook) before picking.

**Category:** Process & Memory

## When to use

- The job touches: Choose the right injection technique (LoadLibrary, manual map, APC, thread hijack, module stomp) for the target's anti-cheat and goal.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Process & Memory` stage.

## Workflow

1. Classify the goal: external-only reader, overlay, internal client, or kernel-assisted driver.
2. Classify protection: none, user-mode anti-cheat, kernel anti-cheat with handle/thread scans, protected process.
3. List candidate methods and their indicators (threads, module list, private memory, RWX, handle).
4. Pick the least complex method that fits the target constraints; prototype in a lab copy with logging.
5. Record the residual footprint and pair with the matching anti-cheat surface skill before going online.

## Technical playbook

- **External first:** If external read + overlay covers the features, avoid injection entirely for lower risk and simpler cleanup.
- **LoadLibrary:** Stable, visible to module enumeration and LoadImage callbacks; good for offline/offline-lab.
- **Manual map:** No module list entry but private executable memory and shellcode threads are detectable.
- **Thread-based methods:** APC and hijack leave thread start/context anomalies; choose based on which telemetry the target actually collects.
- **Kernel-assisted:** Driver-backed external read avoids opening protected handles from user mode; highest setup cost and signing constraints.

## Quality gates

- [ ] Selection matrix written with goal, protection level, method and residual indicators.
- [ ] Chosen method prototyped and verified on a lab target.
- [ ] Cleanup/unload path defined.
- [ ] Detection audit checklist attached for the chosen method.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `mem-module-stomping` - Module Stomping & Hollowing
- `mem-process-attach` - Process Attach & Module Resolution
- `mem-read-write` - Safe Memory Read/Write
