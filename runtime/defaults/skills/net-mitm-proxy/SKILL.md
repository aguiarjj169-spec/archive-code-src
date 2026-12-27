---
name: net-mitm-proxy
description: "Intercept game traffic with a local proxy via hosts/DNS redirect or transparent proxy for protocol study and local server emulation."
---

# MITM Proxy & Redirect

To read or modify encrypted game traffic you need a MITM: redirect the client endpoint to a local server or use a proxy with its own certificate/keys. For plaintext/loopback setups, hosts or proxy settings suffice.

**Category:** Network & Protocol

## When to use

- The job touches: Intercept game traffic with a local proxy via hosts/DNS redirect or transparent proxy for protocol study and local server emulation.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Network & Protocol` stage.

## Workflow

1. Determine client endpoint resolution: DNS hostname or hard-coded IP; test hosts file/DNS override and check if client connects to your local listener.
2. Set up a local listener (socat/netcat/Python) and verify connection is received; capture what the client sends first.
3. If TLS: either the client trusts a custom CA (emulators or accepting clients) or hook TLS functions in the client to disable verification and log plaintext.
4. Build a proxy that forwards to the real server while logging requests/responses, then begin responding locally for specific endpoints.
5. For game servers with cert pinning/validation, hook the transport layer (WinHTTP/Schannel/OpenSSL/BoringSSL) inside the client to log and redirect.

## Technical playbook

- **Hosts override:** Windows hosts file is at C:\Windows\System32\drivers\etc\hosts; flush DNS with ipconfig /flushdns. Servers may use IP literal or DoH.
- **TLS verification:** Certificate pinning/validation must be bypassed in the client (hook or binary patch) for MITM to work.
- **Loopback routing:** A transparent proxy needs WinDivert/WFP or TUN; a simple explicit local server is easier for auth/API endpoints.
- **Redirect scope:** Redirect only needed endpoints (auth/API) rather than the whole game server to avoid desync.
- **Cleanup:** Remember to revert hosts and stop proxy; leftover redirects break the game.

## Quality gates

- [ ] Client traffic observed hitting the local listener (log proof).
- [ ] TLS interception path or plaintext path works and is documented.
- [ ] Original hosts/proxy configuration restored after tests.
- [ ] Forwarding to real server verified when in proxy mode.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `net-protocol-re` - Game Protocol Reverse Engineering
- `net-tls-pinning` - TLS Pinning Bypass
- `net-fake-server` - Local Auth/License Server Stub
