# AIRHOTEL

**Live:** https://airhotel-kambarines.netlify.app (deploys automatically from `main` via Netlify)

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

The screens deliberately look and work like the original AIRHOTEL app (`src/classic/`), so staff don't have to relearn anything.
What changed is underneath:

- **Statuses** as before: Tvarkinga, Įvažiuojantis, Kapitalinis, Gyvenamas, Blogai. Admins set them in the room window or with **✏️ Žymėti kambarius** (pick a status, tap rooms; saved instantly). Future days can be marked from the calendar. Every new day (00:00 Lithuanian time, a scheduled job in the database) starts with all rooms "❔ Nepasirinkta" (grey, the admin still has to choose), except long-stay rooms, which follow their schedule. Anything already marked for that day before midnight is kept.
- **🔑 Ilgalaikiai** (long-stay guests): admins enter room, check-in, check-out, "clean every N days" (default 3) and the first cleaning day. The app shows the exact cleaning days, marks the room "Gyvenamas" on those days and "Kapitalinis" on check-out day, and puts a 🔑 on the tile (🔑🏠 once the room has been cleaned). "Visi tvarkyti / Visi kapitalinis" leave these rooms alone; a single room can still be changed by hand. Editing or deleting a stay rewrites only today and future days.
- **Cleaners**: ▶ Pradėti records who is cleaning straight away; ⏹ Baigti marks the room clean (no separate save needed) with an "Atšaukti" undo. The timer runs on the server and survives closing the app or the phone.
- **Every cleaning is its own record** (who, room, status, start, finish), so a room cleaned twice counts twice and reports by status (🚗 / 🏠 / 🔧 / 🐾 / ⭐) are correct.
- **Blogai**: the admin's comment goes to that cleaner; the room pulses red on her screen.
- **Excel**: admin panel → monthly report → ⬇ Excel downloads a real `.xlsx` with four sheets: summary per cleaner, per day, every cleaning (room, cleaner, start, end, minutes, result) and events.
- **Notifications** (🔔) are per person; comments and photos from cleaners, "Neįsileista", problems, "guest left".
- **PINs** are checked on the server and never shown; 5 wrong tries lock that person for 15 minutes. Admins can add people, change PINs and switch accounts off.
- **Chat** with dates; text can't run code. Photos are shrunk on the phone and stored privately.
- No more "Archyvuoti viską": history is kept per day, so nothing has to be wiped.
