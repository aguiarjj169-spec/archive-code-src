---
name: net-fake-server
description: "Stand up a local stub server that mimics a game/launcher auth or license API to study protocol or unlock lab-only flows."
---

# Local Auth/License Server Stub

When a client calls a server for auth/license/config, a local stub returning expected responses lets you test behavior and isolate server dependencies. It requires reversing the request/response format from captures or code.

**Category:** Network & Protocol

## When to use

- The job touches: Stand up a local stub server that mimics a game/launcher auth or license API to study protocol or unlock lab-only flows.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Network & Protocol` stage.

## Workflow

1. Capture real request/response pairs for the target endpoint (login, validate, entitlement, config).
2. Reconstruct minimal response schema with required fields; note signing/HMAC/timestamps.
3. Write a small server (Python http.server/Flask or asyncio) on localhost matching paths, methods, status codes and headers.
4. Redirect the client endpoint to localhost via hosts/DNS or client config; ensure TLS works (custom cert or hook).
5. Test login/flow end-to-end, log unmatched requests and iterate until client accepts responses.

## Technical playbook

- **Minimal schema:** Return only required fields first; unknown missing fields produce client parsing errors visible in logs.
- **Signatures:** If responses are signed with a public-key scheme, client verifies and stub cannot forge without key. If HMAC with embedded key, recover key from client.
- **Timestamps/nonce:** Requests may include nonce/timestamp checked by server; stub should validate or ignore consistently.
- **Stateful flows:** Auth often spans init -> login -> heartbeat -> entitlement; implement stateful handlers not just static JSON.
- **Boundary:** Server-side data not present in captured responses may be impossible to stub without a real session; note it.

## Quality gates

- [ ] Client completes auth flow against local stub (log evidence).
- [ ] All endpoints hit by client are handled or logged as unknown.
- [ ] TLS/cert steps work for the client.
- [ ] Redirect cleanup restores original config.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `net-tls-pinning` - TLS Pinning Bypass
- `net-replay` - Replay & Token Analysis
- `net-packet-capture` - Packet Capture & Analysis
