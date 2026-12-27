---
name: net-protocol-re
description: "Reverse custom game protocols: framing, message ids, serialization, compression and state synchronization."
---

# Game Protocol Reverse Engineering

Game protocols usually start with a framing layer (length, opcode, sequence), then serialized messages (bit-packed fields, protobuf, custom). Recover framing first, then message ids, then field layouts per message using action correlation.

**Category:** Network & Protocol

## When to use

- The job touches: Reverse custom game protocols: framing, message ids, serialization, compression and state synchronization.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Network & Protocol` stage.

## Workflow

1. Analyze framing on the first bytes: magic, length prefix (LE/BE, varint), opcode, flags, sequence numbers.
2. Cluster payloads by size/opcode across sessions to identify message types and directions.
3. Correlate payload changes with game actions (move, rotate, shoot, chat) to infer fields (floats for position, ints for ids).
4. Check for compression/encryption layers (zlib magic, high entropy) and locate them in the client code via xrefs to send/recv.
5. Write a dissector/schema (Lua for Wireshark or Python parser) and validate it decodes real captures cleanly.

## Technical playbook

- **Framing first:** Without framing you cannot split messages; find length field by observing packet boundaries and total size.
- **Bit-packed:** Some engines bit-pack fields with bool flags; correlate with client serialization code to avoid guessing.
- **Serialization libraries:** Protobuf/Kaitai/Custom: entropy patterns and repeated field tags can reveal the library; schema-less protobuf decodes via generic wire parser.
- **Delta snapshots:** State updates may be delta-encoded against a baseline; look for baseline/full-state packets at spawn/join.
- **Validation:** Decode at least 100 messages cleanly; misparsed rare messages must be investigated not ignored.

## Quality gates

- [ ] Framing documented with offsets and endianness.
- [ ] Message id table with direction, size and sample bytes.
- [ ] Parser decodes majority of captured traffic without errors.
- [ ] Unknown messages listed with evidence and next test.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `net-packet-capture` - Packet Capture & Analysis
- `net-mitm-proxy` - MITM Proxy & Redirect
- `net-tls-pinning` - TLS Pinning Bypass
