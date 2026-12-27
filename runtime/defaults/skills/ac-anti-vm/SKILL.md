---
name: ac-anti-vm
description: "Understand VM/sandbox detection in games and hide virtualization artifacts for lab analysis or testing."
---

# VM Detection Bypass

Games and AC detect VMs via CPUID hypervisor bit, vendor string, timing anomalies, device names/BIOS, drivers and hardware fingerprints. Hiding requires hardening at hypervisor/config level and spoofing remaining artifacts.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Understand VM/sandbox detection in games and hide virtualization artifacts for lab analysis or testing.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Enumerate common checks: CPUID leaf 1 hypervisor bit and leaf 0x40000000 vendor, SMBIOS strings, disk/GPU device names, MAC prefixes, timing deltas.
2. Remove obvious markers in VM config: vendor strings, SMBIOS, model names, MAC OUI; use a hardened VMM that masks these.
3. For KVM/QEMU: patch CPUID hypervisor bits, hide KVMKVMKVM, customize ACPI/SMBIOS tables, virtio drivers or passthrough devices.
4. Use hardware passthrough or nested virtualization setups to reduce timing/device anomalies.
5. Test with known detection tools (vmware-detection scripts, Pafish-style probes) until clean, then verify game runs.

## Technical playbook

- **CPUID:** Hypervisor present bit (ECX bit 31 leaf 1), hypervisor vendor leaf 0x40000000 (KVMKVMKVM, VMwareVMware, VBoxVBoxVBox).
- **SMBIOS/DMI:** Manufacturer/product strings (VMware, VirtualBox, QEMU); edit via hypervisor config or SMBIOS patch.
- **Devices:** VMware Tools/VBox guest drivers, virtual GPU names, virtio/netkvm MAC prefixes.
- **Timing:** RDTSC exits in VM or inconsistent TSC across cores; nested paging config and invariant TSC help.
- **Hardware ID:** AC may bind HWID; VM hardware changes IDs and can be flagged for other reasons.

## Quality gates

- [ ] Detection probe list tested and output logged before/after hardening.
- [ ] All obvious vendor strings and devices removed from guest view.
- [ ] Timing across cores checked for abnormal deltas.
- [ ] Game reaches interactive state in the hardened VM or limitation documented.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-anti-debug-bypass` - Anti-Debug Bypass
- `ac-stackwalk-evasion` - Stack Walk Evasion
- `ac-handle-stripping` - Handle Stripping & Access Evasion
