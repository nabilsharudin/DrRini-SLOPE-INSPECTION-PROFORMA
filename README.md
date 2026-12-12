# SDEB Rockslope Inventory & Inspection

A UI-only Next.js application that adapts the SDEB slope inspection proforma for rockslope field inspections.

## Run locally

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. Do not open `index.html` directly; GPS and web map requests require a normal localhost or HTTPS origin.

## Included

- Filterable rockslope inventory with mock records
- Four-step rockslope inspection proforma
- Automatic WGS84 GPS capture and accuracy reporting
- Rockslope geometry diagrams and field-reference drawer
- Interactive RL x RF risk matrix with automatic RX and inspection frequency
- Rockslope-specific distress and stabilisation controls
- Damage image capture and preview
- Response-management timeline fields
- Print-ready SDEB proforma preview and browser PDF export
- Local draft save and in-session inventory updates

## Architecture

- Next.js App Router
- TypeScript
- Tailwind CSS 4
- Lucide icons
- Client-only mock state; no backend, database, accounts, roles or passwords

The original static prototype files remain in the repository for reference, but the Next.js app is the active implementation.
