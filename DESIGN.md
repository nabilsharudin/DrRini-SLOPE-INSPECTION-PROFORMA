---
world: engineering-workbench
mode: operate
---

# Design System

## Direction

The inspection route is a split-screen engineering workbench: workflow, active form, and live telemetry remain spatially stable while the inspector advances through one bounded step at a time. It refuses the stacked questionnaire and generic dashboard card grid.

## Color

- App canvas: `#F8FAFC`
- Working white: `#FFFFFF`
- High-contrast ink: `#0F172A`
- Secondary slate: `#475569`
- Panel line: `#E2E8F0`
- Deep teal: `#0F766E`, reserved for current position, selection, and the single primary action
- Risk colors remain semantic and appear only on RX status

## Typography

Use a compact workhorse system sans. Headings are left aligned and sentence case. Group labels are uppercase micro-headers. Measurements, coordinates, dates, KM chainage, and risk values use tabular numerals.

## Structure

- A 56px utility header carries the breadcrumb, active asset, local save, secondary Word export, and primary PDF export.
- Desktop inspection uses a 240px step rail, fluid form canvas capped at 3xl, and 340px sticky telemetry rail.
- The center renders only the active step and ends with an internal sticky step bar.
- Tablet and phone layouts convert the step rail into a horizontal strip and place telemetry after the form.
- Panels use one-pixel borders, six-to-eight-pixel radii, and no shadows or gradients.

## Interaction

Only PDF export is solid teal. Word export and other secondary actions are text or outline controls. Selected choices use a pale teal surface, teal border, and dark teal text. The right rail reacts to geometry and failure-mode selection without decorative motion.
