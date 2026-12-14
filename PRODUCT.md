# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js App Router, TypeScript, Tailwind CSS, and Lucide icons.

## Users

Anyone carrying out or reviewing an SDEB rockslope field inspection. The primary use case is an inspector working beside an expressway on a phone or tablet, often in bright outdoor conditions.

## Product Purpose

Replace the four-page SDEB paper proforma with a guided rockslope inspection that captures field position, slope geometry, condition, risk, damage evidence, response dates, and downloadable PDF, Word, and register-wide CSV reports.

## Operating Context

Inspections happen along the Senai-Desaru Expressway network. Users work with route sections, KM chainage, WGS84 coordinates, slope IDs, risk classes, stabilisation works, site photographs, and the official SDEB risk matrix. Controls must remain legible in glare and usable by touch.

## Capabilities and Constraints

- Open access with no accounts, roles, usernames, or passwords.
- Automatic device GPS with reported accuracy and manual fallback.
- Supabase Postgres stores the seeded slope inventory, shared drafts, and completed inspections; Storage holds field photographs.
- Records are keyed by slope designation and shared with anyone who can access the application.
- Risk calculation and PDF, Word, and CSV export remain client-side. CSV contains asset and inspection fields but never photograph paths or image data.

## Brand Commitments

SDEB Rockslope Inventory & Inspection. Use exact engineering terminology from the supplied proforma. The product belongs to highway and geotechnical field practice, not generic SaaS administration.

## Evidence on Hand

- `2026-12-02 SDEB Slope Inspection Proforma.pdf`
- Confirmed four-step rockslope adaptation and field requirements in the project brief.
- No official SDEB logo, bespoke typeface, or photography has been supplied.

## Product Principles

1. Field evidence before administrative decoration.
2. Accuracy and uncertainty must be visible, especially for GPS and risk.
3. The paper proforma's terminology remains recognizable.
4. One clear primary action per view.
5. Completed inspections remain portable through PDF and editable Word export; the full register remains analyzable through CSV.

## Accessibility & Inclusion

High contrast, visible keyboard focus, touch-friendly controls, reduced-motion support, and responsive layouts for phones, tablets, and desktops.
