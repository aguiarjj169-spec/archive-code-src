---
name: feat-savegame-edit
description: "Locate, decode, modify and re-sign savegame/config files for offline games and local profiles."
---

# Savegame & Config Editing

For single-player games and local profiles, save editing is often easier than memory. Find the file format (plain JSON, binary struct, compressed, encrypted), modify fields, recalculate checksums if needed.

**Category:** Cheat Features

## When to use

- The job touches: Locate, decode, modify and re-sign savegame/config files for offline games and local profiles.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Cheat Features` stage.

## Workflow

1. Locate save/config files via game docs, file monitors, or strings in the binary; back up originals.
2. Identify format: magic header, compression (zlib/LZ4), encryption (XOR/AES), or plain text/JSON/XML.
3. Parse with the game's own schema or reverse the binary layout; map important fields (money, level, inventory, stats).
4. Modify fields within valid ranges; if the file has a checksum/HMAC, recompute or find the validation routine and neutralize locally.
5. Reload in game to verify; keep backup and re-verify after game updates (format may change).

## Technical playbook

- **Backup first:** Always copy original saves; corruption loses progress.
- **Compression/encryption:** Common wrappers: zlib/gzip (0x78 0x9C), base64 JSON, XOR with repeating key. Identify before guessing structure.
- **Checksums:** CRC32/MD5/HMAC over save region; compare two saves with small gameplay differences to locate checksum field.
- **Binary layout:** Use known field values as anchors (money amount, level) to find offsets in binary saves.
- **Cloud sync:** Cloud saves may overwrite local edits; disable sync or edit offline, note Steam Cloud conflict behavior.

## Quality gates

- [ ] Original save backed up and edit verified in-game after reload.
- [ ] Format and wrapper documented with field offsets.
- [ ] Checksum handling solved or file rejection explained.
- [ ] Volatile fields (version-dependent) flagged with tested game build/version.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `feat-trainer` - Trainer & Cheat Table Builder
- `feat-esp` - ESP / Wallhack
- `feat-aimbot` - Aimbot
