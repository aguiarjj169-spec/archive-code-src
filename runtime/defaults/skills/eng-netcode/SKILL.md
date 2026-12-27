---
name: eng-netcode
description: "Understand client-server authority: what the client controls, what the server validates, and where a local cheat can and cannot win."
---

# Netcode & Authority Model

Before planning features, know who owns state. Client-authoritative games accept local values; server-authoritative games validate movement, hits and economy server-side. This determines which cheats work and which are only visual.

**Category:** Engine Internals

## When to use

- The job touches: Understand client-server authority: what the client controls, what the server validates, and where a local cheat can and cannot win.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Engine Internals` stage.

## Workflow

1. Identify authority: does the client send positions/commands or does the server compute them? Capture traffic with Wireshark or study engine netcode symbols.
2. Classify features: visual-only (ESP, skins) = client side; movement/hit claims = command packets checked by server.
3. Inspect packet flow: snapshots vs delta updates, tick rate, prediction and lag compensation.
4. Infer server validation tolerance by testing controlled changes in offline/private server or observing rollback.
5. Write an authority matrix mapping each planned feature to client/server owner and expected outcome.

## Technical playbook

- **Client-authoritative:** Client reports position/damage; local writes persist. Common in co-op and older games; easy but easily detected by any server audit.
- **Server-authoritative:** Server owns truth; ESP still works (client receives positions for visibility), aimbot/silent aim work within server latency compensation, teleport/speed gets corrected.
- **Prediction:** Client predicts movement and reconciles; local overrides may snap back on server correction.
- **Lag compensation:** Server rewinds targets to client view time; aimbot angle math must use the right tick/target data it already receives.
- **Boundary:** If the server never sends hidden info (fog-of-war / no enemy positions until visible), ESP cannot show unseen enemies - it is a data limit, not a bypass problem.

## Quality gates

- [ ] Authority model for the target documented with evidence (packet capture or code).
- [ ] Each feature classified client-only, client-claimed or server-owned.
- [ ] Limits stated clearly (features that cannot bypass server truth).
- [ ] Latency/tick considerations included for aim features.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `eng-mobile-unity` - Mobile Unity & Android Notes
- `eng-unity-il2cpp` - Unity IL2CPP Internals
- `eng-unity-mono` - Unity Mono Internals
