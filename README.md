# AIRHOTEL

Housekeeping app for AIRHOTEL: cleaners pick rooms and start/finish them with one tap; admins plan the day, inspect rooms and get monthly reports.
Languages: Lithuanian, Ukrainian, Russian (each person picks their own).

## How it's built

- **App**: React + TypeScript (Vite), installable on phones (home-screen icon).
- **Backend**: Supabase project `ujmrhbnqxugbgiwxpzuv` ("Airhotel v2", EU).
  - `supabase/migrations/` – tables, security rules, server actions.
  - `supabase/functions/pin-login` – checks a PIN on the server and signs the person in. 5 wrong tries lock that person for 15 minutes.
  - `supabase/functions/staff-admin` – add staff, change PINs, switch accounts on/off (admins only).
- **Hosting**: Netlify, settings in `netlify.toml` (build `npm run build`, folder `dist`).

`.env.production` holds the project address and the *publishable* key. Both are meant to be public; security comes from the database rules.
PINs are stored only as hashes and never leave the server.

## Run locally

```bash
npm install
npm run dev
```

Add `?demo` to the address to use demo data instead of the real database (all demo PINs are `1111`).
`npm run build:demo` builds the demo version.

## Change the backend

```bash
npx supabase login
npx supabase link --project-ref ujmrhbnqxugbgiwxpzuv
npx supabase functions deploy pin-login --use-api --no-verify-jwt
npx supabase functions deploy staff-admin --use-api --no-verify-jwt
```

Database changes: add a new file in `supabase/migrations/` and apply it with `npx supabase db push`.

## How it works

- **Room plan per day** (admin/manager): Įvažiuojantis (guest arrives today – cleaned first) / Kapitalinis / Gyvenamas / Nereikia, plus baby cot, pets, note. Night-shift admins use "Žymėti kambarius": pick a task, tap rooms (tap again to clear); "Rytoj" opens tomorrow. A day starts with yesterday's stay-overs still marked as stay-over.
- **Cleaning** (cleaner): Start → Done. Each cleaning is its own record (who, room, task, start, finish), so a room cleaned twice counts twice. The timer runs on the server clock and survives closing the app. "Undo" works for 15 minutes.
- **Inspection** (admin/manager): approve, or send back with a note; the cleaner sees it at the top of her screen.
- **Events**: guest refused entry, guest left, problems with a photo (photos are shrunk on the phone, stored privately).
- **Reports**: per cleaner per month by task type, pets, VIP, sent-back count and average time; CSV export for Excel.
- **Everything is live**: changes appear on every phone within a second or two.
