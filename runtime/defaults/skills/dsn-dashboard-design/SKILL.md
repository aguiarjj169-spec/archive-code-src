---
name: dsn-dashboard-design
description: "Design data-dense dashboards (stats, sessions, telemetry, config overview) with clear hierarchy, scannable cards and meaningful charts."
---

# Dashboard Design

Dashboards fail when everything shouts. Use a 12-column grid, a clear page header with status/filters, KPI tiles with one headline number each, and charts that answer one question with minimal decoration.

**Category:** Design & UI

## When to use

- The job touches: Design data-dense dashboards (stats, sessions, telemetry, config overview) with clear hierarchy, scannable cards and meaningful charts.
- You want a repeatable path from unknown to verified result instead of ad-hoc trial and error.
- The task spans recon, build, and validation inside the `Design & UI` stage.

## Workflow

1. Define the dashboard's questions (active status? performance? recent activity? config health?) and pick 3-6 KPIs.
2. Lay out on a 12-column grid: KPI row on top, primary chart/table in the main column, secondary panels in the side rail.
3. Design KPI cards: label, big number, delta/trend, small sparkline; consistent card header with optional actions.
4. Pick chart types by job: line for trends over time, bar for categories, donut only for <=5 parts; label axes with units.
5. Add filtering/time-range controls in a single toolbar; verify density at 1366px and 1920px widths.

## Technical playbook

- **Visual hierarchy:** One main number per KPI card; muted labels, high-contrast values, subtle trend colors.
- **Charts without junk:** Remove gridlines/3D/legends where possible; direct-label series and highlight the key point.
- **Cards:** Elevated surface bg1 with 1px border, 16px padding, 8-12px radius; consistent header height.
- **Tables:** Numeric columns right-aligned with tabular numerals; row hover; sticky header for long tables.
- **States:** Skeleton/loading, empty (with action), and error states designed for each panel.

## Quality gates

- [ ] KPI definitions and data sources documented; each card answers one question.
- [ ] Layout holds at 1366 and 1920 widths without overlap or cramped charts.
- [ ] Charts use appropriate type, units and minimal decoration.
- [ ] Loading/empty/error states exist for every panel.
- [ ] Each result marked OBSERVED / INFERRED / UNKNOWN; no invented offsets or signatures.
- [ ] Artifact isolated from hard-coded addresses: versioned config block with origin notes.

## Deliverables

- Working artifact (code, script, table, or spec) plus usage command.
- Evidence log: hashes, offsets/RVAs, signatures, command outputs, before/after bytes when patching.
- Verification status and exact next check if anything remains UNKNOWN.

## Related skills

- `dsn-wireframing` - Wireframing & Prototyping
- `dsn-landing-showcase` - Landing & Product Showcase
- `dsn-brand-identity` - Logo & Brand Identity
