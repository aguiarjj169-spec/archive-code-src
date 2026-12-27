---
name: net-tls-pinning
description: "Bypass TLS certificate pinning in game/launcher clients by hooking certificate verification, trust anchors or using Frida scripts."
---

# TLS Pinning Bypass

Pinning bypass disables or replaces the client's certificate verification so a MITM proxy can read traffic. The hook point depends on the TLS stack: WinHTTP/Schannel, OpenSSL/BoringSSL, libcurl, or a custom check.

**Category:** Network & Protocol

## When to use

- The job touches: Bypass TLS certificate pinning in game/launcher clients by hooking certificate verification, trust anchors or using Frida scripts.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Network & Protocol` stage.

## Workflow

1. Identify the TLS stack from imports/modules/strings (wininet, winhttp, schannel, libssl, bssl, mbedtls, curl, boringssl).
2. Proxy the client through your MITM tool (mitmproxy/Fiddler) with its CA installed and observe which connections fail.
3. For Schannel/WinHTTP: hook CertVerifyCertificateChainPolicy / SChannel verify and return success, or patch the check caller.
4. For OpenSSL/BoringSSL: hook SSL_CTX_set_verify / X509_verify_cert / custom verify callbacks to return 1; Frida scripts exist per library but verify symbols against the target build.
5. For custom pinning (hash of DER/public key), locate compare function via strings/xrefs and patch or hook to always match.

## Technical playbook

- **Where pinning fails:** Chain validation vs hostname check vs pinned public key hash are separate layers; bypass all that trigger.
- **Schannel:** Uses Windows cert store; adding CA may work if only chain validation, but explicit pinning or strict policy still fails.
- **OpenSSL types:** SSL_CTX_set_verify(ctx, SSL_VERIFY_NONE, cb) and X509_verify_cert are common hooks; also SSL_get_verify_result returns.
- **Custom checks:** Error strings like certificate/pin mismatch guide to the check; many clients use BoringSSL with custom verify callback.
- **Integrity:** Modifying client modules/patching may break signature/integrity checks; Frida runtime hook avoids disk changes.

## Quality gates

- [ ] MITM proxy shows decrypted readable traffic after bypass.
- [ ] All failing layers (chain, hostname, pin) identified and addressed.
- [ ] Bypass tested on the exact client build; version-specific symbols listed.
- [ ] Original client binaries unchanged or backup restored (if patched).
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `net-mitm-proxy` - MITM Proxy & Redirect
- `net-fake-server` - Local Auth/License Server Stub
- `net-replay` - Replay & Token Analysis
