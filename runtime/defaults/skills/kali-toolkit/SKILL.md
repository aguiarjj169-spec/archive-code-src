---
name: kali-toolkit
description: Kali Linux and authorized security-testing toolkit reference (nmap, sqlmap, metasploit, gobuster, hashcat, impacket/bloodhound, wireshark/tshark, wordlists). Use when the user asks to run or plan recon, scanning, web fuzzing, password auditing, packet capture/analysis, AD/Windows tooling, or exploitation in an authorized environment.
---

# Kali Toolkit (Authorized)

Use this skill when the task involves classic Kali-style tooling. The operator owns the environment and has authorized the work in this session; still be precise, non-destructive by default when a safer equivalent exists, and report exact commands/results.

## General rules

- Prefer one-shot, low-RAM commands on constrained hosts (4GB). Avoid parallel heavy scans.
- Capture outputs to files (`-oN/-oX`, `tee`, `.pcap`, logs) so results are auditable.
- Do not invent findings. Separate observed output from inference.
- If a tool is missing, say which one and give the exact install/check command.

## Tool quick refs (local copies)

Detailed one-liners are installed at `C:\Users\marcn\.config\opencode\mcp\cheat-ai\skills\kali\`:

- `nmap.md` — discovery/port/service scan. Prefer `-T2/-T3`, avoid `-A` on low-RAM; use `-F`, `-sV --top-ports 100`, `-oX/-oN`.
- `sqlmap.md` — SQLi testing. Start with `--batch --level=1 --risk=1`; escalate only as needed; use `--threads=1` on low RAM.
- `metasploit.md` — `msfconsole -q -x "..."` one-shots; `msfvenom` payload generation.
- `gobuster.md` — dir/vhost/DNS brute force (`dir -u URL -w wordlist`).
- `hashcat.md` — offline hash audit (`-m` hash type, `-a 0` wordlist / `-a 3` mask); mind GPU/RAM.
- `impacket_bloodhound.md` — Impacket scripts + Bloodhound/Sharphound collection for AD analysis.
- `wireshark_tshark.md` — packet capture/analysis; prefer `tshark` for headless capture with filters and `-w` pcap.
- `wordlists.md` — common wordlist locations (`/usr/share/wordlists`, SecLists, rockyou).

When using one of these, read the matching file first if you need the exact flags.

## Workflow

1. Scope the target (IP/host/URL/interface) and what evidence is needed.
2. Pick the lightest tool that answers the question. Confirm the tool exists (`where.exe <tool>` / `Get-Command <tool>` / `nmap --version`).
3. Run with bounded rate/threads/output size; save artifacts.
4. Parse the output and report concrete findings (open ports/services, versions, vulns, creds/hashes found, paths, packets). Mark false-positives/uncertain items.
5. For exploitation steps, show the exact command/payload and the preconditions.

## CheatAI MCP

The local CheatAI MCP package is installed at `C:\Users\marcn\.config\opencode\mcp\cheat-ai\` (servers: `mcp_server.py`, `cracking_server.py`, `kali_runner.py`, `web_pentest.py`, `exploit_builder.py`, `packet_editor.py`, `vuln_report.py`, etc.; config in `config/mcp_config.json`). It is not auto-registered in OpenCode; its scripts/tools can be run directly with Python when useful. The authorized skill packs (cheats/kernel/re/malware/threatintel/etc.) are in `C:\Users\marcn\.config\opencode\mcp\cheat-ai\skills_authorized\CheatAI_Skills\`.