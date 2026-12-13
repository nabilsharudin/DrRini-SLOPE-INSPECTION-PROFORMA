# Supabase setup

1. Create a Supabase project.
2. Run `supabase/migrations/202612130001_initial_schema.sql` in the Supabase SQL Editor, or apply it with the Supabase CLI.
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
4. Add the same two environment variables in Vercel and redeploy.

The migration makes the slope inventory, saved forms, and completed reports shared without sign-in. Anyone with access to the app can review or edit a slope record. No service-role or secret key belongs in the browser.
