# AIRHOTEL

Housekeeping app for AIRHOTEL: cleaners pick rooms, start and finish them with one tap; admins plan the day, inspect rooms and get monthly reports.

Languages: Lithuanian, Ukrainian, Russian (each person picks their own).

## Status

**Prototype with demo data.** Everything is stored only in the browser it runs in (`src/data/store.ts`). All demo PINs are `1111`.
Next step: connect the real backend (Supabase) behind the same functions in `src/data/store.ts`.

## Run locally

```bash
npm install
npm run dev
```

Build for hosting: `npm run build` (output in `dist/`).

## Structure

- `src/data/` – rooms, types, data store (demo backend)
- `src/screens/` – Login, Cleaner, Admin (board, room panel, events, reports, staff), Chat, Settings
- `src/i18n.ts` – all texts in LT / UK / RU
- `src/ui.tsx` – shared components

## How it works

- **Room plan per day** (admin): checkout / stayover / deep clean / none, plus baby cot, pets, note. Rooms that were "stayover" yesterday stay "stayover" until changed.
- **Cleaning** (cleaner): Start → Done. Each cleaning is its own record (who, room, task, start, finish), so a room cleaned twice counts twice. Timer survives closing the app.
- **Inspection** (admin/manager): approve or send back with a note; the cleaner sees it at the top of her screen.
- **Events**: guest refused entry, guest left, problems with photo.
- **Reports**: per cleaner per month, by task type, with average time; CSV export for Excel.
