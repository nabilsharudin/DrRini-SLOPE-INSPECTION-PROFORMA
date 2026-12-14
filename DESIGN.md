---
world: engineering-workbench
mode: operate
---

# Design System

## Direction

The inspection route is a split-screen engineering workbench: workflow, active form, and live telemetry remain spatially stable while the inspector advances through one bounded step at a time. It refuses the stacked questionnaire and generic dashboard card grid.

## Colors

- App canvas: `#F8FAFC`
- Working white: `#FFFFFF`
- High-contrast ink: `#0F172A`
- Secondary slate: `#475569`
- Panel line: `#E2E8F0`
- Deep teal: `#0F766E`, reserved for current position, selection, and the single primary action
- Risk colors remain semantic and appear only on RX status
- Engineering schematics use named ink, muted, line, fill, surface, accent, and warning tokens; do not repeat raw SVG colors

## Typography

Use a compact workhorse system sans. Headings are left aligned and sentence case. Group labels are uppercase micro-headers. Measurements, coordinates, dates, KM chainage, and risk values use tabular numerals.

## Structure

- A 56px utility header carries the breadcrumb, active asset, local save, secondary Word export, and primary PDF export. Register-wide CSV export stays on the inventory view.
- Desktop inspection uses a 240px step rail, fluid form canvas capped at 3xl, and 340px sticky telemetry rail.
- The center renders only the active step and ends with an internal sticky step bar.
- Tablet and phone layouts convert the step rail into a horizontal strip and place telemetry after the form.
- Panels use one-pixel borders, six-to-eight-pixel radii, and no shadows or gradients.

## Interaction

Only PDF export and the inventory's new-inspection action are solid teal in their respective views. Word and CSV export remain outline controls. Selected choices use a pale teal surface, teal border, and dark teal text. The right rail reacts to geometry and failure-mode selection without decorative motion.

## Components

- **Primary action:** solid deep teal, white text, minimum 44px touch height. Reserve it for the main forward or export action in a region.
- **Secondary action:** white or transparent surface, slate border, dark slate text, minimum 44px touch height for field controls.
- **Field input:** white surface, one-pixel slate border, six-pixel radius, persistent label, teal focus ring, and a 44px minimum height.
- **Segmented group:** wrap tactile choices with a 44px minimum height; selected state uses teal-50, teal-600 border, and teal-900 text.
- **Work sheet:** white surface, one-pixel panel line, eight-pixel radius, no shadow, uppercase micro-header, and generous body padding.
- **Risk badge:** compact semantic color label that always includes both the RX number and written risk class.
- **Inventory row:** dense tabular desktop row; on phones it becomes a readable summary with route, KM, section, status, risk, and a full-width inspection action.
- **Dialog surface:** labelled modal or drawer with focus containment, Escape dismissal, trigger focus restoration, and no heavy shadow.
