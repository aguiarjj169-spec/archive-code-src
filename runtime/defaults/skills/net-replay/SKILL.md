---
name: net-replay
description: "Capture, inspect and replay game auth/session tokens and requests to understand anti-replay protections and session boundaries."
---

# Replay & Token Analysis

Replay analysis tests whether captured tokens/requests remain valid and what bindings exist (timestamp, nonce, IP, device). It maps the server trust model without attacking other users.

**Category:** Network & Protocol

## When to use

- The job touches: Capture, inspect and replay game auth/session tokens and requests to understand anti-replay protections and session boundaries.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Network & Protocol` stage.

## Workflow

1. Capture complete request/response cycles during a legitimate test login; store tokens, cookies, headers and bodies.
2. Inspect token format: JWT (decode header/payload, check alg/exp), opaque session ids, custom signed blobs.
3. Replay requests in a controlled local proxy and observe responses (success, expired, nonce mismatch, device mismatch).
4. Vary one factor at a time (time, nonce, IP/source, device id) to map validation rules.
5. Document what is bound server-side and whether replay is useful for local emulation/testing only.

## Technical playbook

- **JWT inspection:** Decode base64url header/payload; check exp/iat/nbf, alg (HS256/RS256), audience/issuer; note signing key unknown.
- **Anti-replay:** Look for nonce/sequence/timestamp fields and server errors on replay; single-use tokens fail on second use.
- **Binding:** Tokens may bind to IP, device fingerprint or AC session; changing network/device invalidates them.
- **Scope:** Replay only with your own captured session/test account; replaying others' tokens is unauthorized access.
- **Usefulness:** Replay is mainly for protocol study/emulation and testing expiry; not a durable bypass for live accounts.

## Quality gates

- [ ] Captured token/request set stored securely and referenced by session timestamp.
- [ ] Replay outcomes documented (accepted/expired/rejected with error).
- [ ] Token bindings and anti-replay fields mapped.
- [ ] Test account/network used noted; no third-party data involved.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `net-fake-server` - Local Auth/License Server Stub
- `net-packet-capture` - Packet Capture & Analysis
- `net-protocol-re` - Game Protocol Reverse Engineering
