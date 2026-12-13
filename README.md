# SDEB Rockslope Inventory & Inspection

A Next.js and Supabase application that adapts the SDEB slope inspection proforma for rockslope field inspections.

## Run locally

```powershell
npm install
npm run build
npm run dev
```

Open `http://localhost:3000`. Do not open `index.html` directly; GPS and web map requests require a normal localhost or HTTPS origin.

## Included

- Filterable rockslope inventory seeded with 19 SDEB records
- Four-step rockslope inspection proforma
- Automatic WGS84 GPS capture and accuracy reporting
- Rockslope geometry diagrams and field-reference drawer
- Interactive RL x RF risk matrix with automatic RX and inspection frequency
- Rockslope-specific distress and stabilisation controls
- Damage image capture, preview, and shared Supabase Storage upload
- Response-management timeline fields
- Print-ready SDEB proforma preview with browser PDF and editable Word (`.docx`) export
- Local draft saving and Supabase-backed completed inspections

## Connect Supabase

1. Create a Supabase project.
2. Run [`supabase/migrations/202612130001_initial_schema.sql`](supabase/migrations/202612130001_initial_schema.sql) in the SQL Editor.
3. Copy `.env.example` to `.env.local` and add the project URL and publishable key.
4. Restart the development server.

The app remains usable in local MVP mode when Supabase variables are absent. See [`supabase/README.md`](supabase/README.md) for deployment notes.

## Architecture

- Next.js App Router
- TypeScript
- Tailwind CSS 4
- Lucide icons
- Supabase Postgres, Storage, and Row Level Security
- No accounts, roles, usernames, or passwords
- Shared slope drafts and completed inspections keyed by slope designation
- Public-access records: anyone with access to the app can review or edit them

The original static prototype files remain in the repository for reference, but the Next.js app is the active implementation.
