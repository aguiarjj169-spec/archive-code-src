---
name: net-packet-capture
description: "Capture game and anti-cheat traffic with Wireshark/pcap/netsh traces and analyze protocols, endpoints and timing."
---

# Packet Capture & Analysis

Before reversing a protocol, capture it cleanly. Record loopback and adapter traffic during specific game actions, filter by process endpoints, and separate game traffic from telemetry and AC heartbeats.

**Category:** Network & Protocol

## When to use

- The job touches: Capture game and anti-cheat traffic with Wireshark/pcap/netsh traces and analyze protocols, endpoints and timing.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Network & Protocol` stage.

## Workflow

1. Start capture on the active adapter plus loopback (Npcap loopback) with a targeted BPF filter for the game's IPs/ports.
2. Perform controlled actions (login, match start, move, shoot, buy, exit) and timestamp each action.
3. Identify endpoints per process (netstat -ano / GetExtendedTcpTable) and map game servers vs AC/telemetry.
4. Export pcap and annotate action timestamps; inspect payloads for structure and encryption.
5. Document endpoints, ports, protocols (TCP/UDP/QUIC) and heartbeat intervals in a flow table.

## Technical playbook

- **Loopback:** Npcap provides NPF_Loopback adapter; capture it for local client-server testing.
- **Encryption reality:** Most game traffic is encrypted or binary; capture still reveals timing, sizes, endpoints and heartbeat cadence.
- **AC separation:** AC telemetry often uses separate endpoints/ports and periodic uploads; label them clearly.
- **TLS keylog:** For TLS game endpoints, capture session keys via SSLKEYLOGFILE only if the client supports it (or hook the TLS library).
- **Packet size patterns:** Movement snapshots are small periodic packets; login/buy are larger request-response bursts.

## Quality gates

- [ ] Flow table lists each endpoint, protocol, direction and observed cadence.
- [ ] Action timestamps annotated in the capture.
- [ ] Encrypted vs plaintext payloads classified.
- [ ] PCAP saved for re-analysis and referenced in notes.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `net-replay` - Replay & Token Analysis
- `net-protocol-re` - Game Protocol Reverse Engineering
- `net-mitm-proxy` - MITM Proxy & Redirect
