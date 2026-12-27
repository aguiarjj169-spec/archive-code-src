---
name: ac-vanguard
description: "Research Riot Vanguard: boot-start kernel driver, vgc/vgk services, strict virtualization/TPM/secure-boot requirements and hypervisor-level protections."
---

# Vanguard Research Notes

Vanguard is a boot-start driver (vgk.sys) active from system boot, paired with vgc service. It enforces secure boot/TPM, blocks vulnerable drivers and runs with strong kernel protections, making user-mode cheats and classic driver loading hard.

**Category:** Anti-Cheat & Bypass

## When to use

- The job touches: Research Riot Vanguard: boot-start kernel driver, vgc/vgk services, strict virtualization/TPM/secure-boot requirements and hypervisor-level protections.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Anti-Cheat & Bypass` stage.

## Workflow

1. Inventory in a lab VM: vgk/vgc services, driver files, boot-start configuration, registry keys.
2. Understand platform requirements: Secure Boot, TPM 2.0, HVCI/VBS may be enforced for the game to run.
3. Observe driver behavior at boot: callbacks, process mitigations, hypervisor detection, driver blocklist enforcement.
4. Understand DMA/hardware and virtualization vectors that bypass CPU-side kernel checks (e.g., external DMA hardware) and their practical limits.
5. Document which approaches are in-scope lab research (e.g., testing in VM with nested virtualization) and which require physical hardware.

## Technical playbook

- **Boot-start:** Driver loads early (boot start), so late-loading a test driver or mapper is heavily constrained.
- **Hypervisor/VBS:** VBS/HVCI restricts kernel code injection and unsigned driver mapping; driver blocklist enforced by Windows and Riot.
- **Process protection:** Game runs with strong protections; user-mode handle access to game process is restricted.
- **External hardware:** DMA devices (PCIe/Thunderbolt) can read physical memory outside CPU view; these are hardware research and require a second machine.
- **Strict enforcement:** Vanguard blocks known vulnerable drivers and test-signing paths, and can ban hardware IDs.

## Quality gates

- [ ] Vanguard services/drivers and platform requirements observed in lab.
- [ ] Chosen research vector documented with hardware/OS prerequisites.
- [ ] No claim of user-mode-only bypass without observed lab evidence.
- [ ] Hardware-ID/account ban consequences noted before live testing.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `ac-battleye` - BattlEye Research Notes
- `ac-vac` - VAC / VAC Live Research Notes
- `ac-usermode-checks` - User-mode AC Checks
