# CLAUDE.md

@AGENTS.md

The shared rules are in `AGENTS.md`, imported above. Keep them there, so that every tool follows the same ones. This file holds only what is specific to Claude Code.

## Start of a session

1. Read `PLAN.md` and find the current time block and task.
2. For a feature, read its part of `PRD.md` and `ARCHITECTURE.md` first.
3. Say in one or two lines what you will change, then start. Use plan mode only for changes that touch the database, login or the public API.

## Working style for this project

- Several people and agents work at once. Stay inside the folder of your task:
  - Report API, public API, AI and database (Aftab): `app/api/reports`, `app/api/public`, `lib/`, `supabase/`, `package.json`
  - Shared layout and setup (Aftab): `app/layout.tsx`, `app/globals.css`, `components/site-header.tsx`, `README.md`, setup files
  - Home page, form, case pages and map (Noman): `app/page.tsx`, `app/report`, `app/outlets`, `components/outlet-map.tsx`
  - Satellite and chart (Samia): `satellite/`, `data/`, `components/river-colour-chart.tsx`
  - Review and login (Masrafi): `app/review`, `app/api/review`
  - Accuracy test and documents (Mustakim): `eval/`, `docs/`
- If you need a change in another person's folder, describe it instead of making it.
- Prefer editing an existing file to creating a new one. Don't create extra summary or notes files.
- When something fails twice in the same way, stop and explain what you see. Don't keep trying variations.

## Check with a person first

- Any change to `supabase/schema.sql` after the first deployment
- Deleting data, photos or branches
- Adding a paid service or a new API key
- Changing the prompt or labels after the accuracy test, because the score is then out of date
- Anything that makes reports public

## Useful checks

- **Photo path:** send one photo with GPS data in it, then download the saved copy and confirm that the GPS data is gone.
- **Privacy:** open `/api/public/reports` while logged out. Only approved reports and the allowed fields may appear.
- **Satellite:** run the script and confirm the two test dates in `AGENTS.md`.

## Slides and documents

- The hackathon rejects unmodified AI-generated content. When you help with slides or the Devpost page, give the team a draft and remind them to rewrite it.
- Every number needs a source from `PRD.md` or a result from our own code. If there isn't one, leave a `[bracket]`.
- Credit AI tools truthfully on the credits slide.
