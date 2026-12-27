---
name: dsn-design-tokens
description: "Define a single source of truth for colors, spacing, typography and radii shared between code, mockups and docs."
---

# Design Tokens & Systems

Tokens are named decisions, not raw values. One tokens file (JSON/TOML/header) feeds C++ constants, CSS variables and Figma variables so a theme change updates everything consistently.

**Category:** Design & UI

## When to use

- The job touches: Define a single source of truth for colors, spacing, typography and radii shared between code, mockups and docs.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Inventory hard-coded values across UI code (colors, spacing, radii, font sizes, durations).
2. Name tokens by role: color.bg.surface, color.text.primary, color.accent, space.2, radius.md, font.body.size.
3. Create tokens.json (or tokens.json5) with resolved values and optional aliases; generate a C++ header and CSS variables from it.
4. Wire the UI code to token constants only; add a CI/lint grep check that fails on hard-coded hex/px values in UI sources.
5. Version tokens with the product; document breaking renames in a changelog.

## Technical playbook

- **Role names:** surface-raised, text-muted, danger-bg are clearer than gray700 or color-17.
- **Spacing scale:** 4px base: 1=4, 2=8, 3=12, 4=16, 6=24, 8=32; stick to scale values.
- **Generation step:** A tiny script generates ui_tokens.h and tokens.css; sync check in CI catches drift.
- **Dark-first:** Default token set is dark; light theme overrides only color tokens, keeps spacing/type.
- **Aliases:** Semantic tokens reference primitives (accent = purple.500) so theme swaps are one-line.

## Quality gates

- [ ] Tokens JSON exists and generates both C++ and CSS outputs.
- [ ] UI source contains zero raw color literals outside tokens/generated files.
- [ ] Lint/check detects hard-coded values and runs in the build.
- [ ] Renaming a token updates generated artifacts in one command.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-iconography` - Iconography & Asset Pipeline
- `dsn-component-library` - Component Library Patterns
- `dsn-figma-to-code` - Figma-to-Code Workflow
