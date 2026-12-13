---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

Scope: Active rockslope inspection route in `app/page.tsx`.
Mode: Operate.
Audience: Field inspectors using laptops, tablets, and phones beside the expressway.
Job: Complete one four-step inspection while keeping risk, geometry, and asset identity visible.
Constraints: Preserve inventory data, GPS, photos, local draft, risk calculation, and PDF export. No backend or authentication.

## Direction contract

THESIS: One engineering workbench keeps the active form, workflow position, and calculated field telemetry in view; it refuses the stacked-card questionnaire.

OWN-WORLD: Slate canvas, white bordered work surfaces, near-black text, and deep teal only for selection and the primary export action. Compact controls, tabular measurements, and crisp six-pixel radii carry the system.

STORY: The inspector identifies the active slope, completes one bounded step at a time, checks live RX and geometry at the side, saves locally, and exports the completed proforma.

FIRST VIEWPORT: A 56px utility bar spans a 240px step rail, a fluid form canvas capped at 3xl, and a 340px sticky telemetry rail. Export occupies the only solid teal control.

FORM: seed: none (pinned). The user pinned a “3-pane Split-Screen Engineering Workbench” inspired by Linear and Siemens iX, with exact widths, regions, palette, and interactions.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
