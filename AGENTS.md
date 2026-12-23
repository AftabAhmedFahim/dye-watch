# AGENTS.md

Instructions for any AI coding agent working in this repo. People should read it too.

## Project

Dye Watch is a web app for reporting suspected dye wastewater in Dhaka's rivers. Residents send photos, AI labels them, a person reviews them, and approved reports appear on a map beside the river's colour from satellite images.

Read these before you change anything:
- `PRD.md`: what to build, label values, safety rules
- `ARCHITECTURE.md`: folders, database, API, satellite steps
- `PLAN.md`: current task and cut list
- `REVIEW.md`: what your change will be checked against

## Commands

```bash
npm install
npm run dev          # local app
npm run lint
npx tsc --noEmit     # type check
npm run build        # must pass before a merge
npm run eval         # accuracy test

# satellite script
cd satellite
python -m venv .venv
# Windows: .venv\Scripts\activate    Mac or Linux: source .venv/bin/activate
pip install -r requirements.txt
python river_colour.py --out ../data/river_colour.json
```

If a command doesn't exist yet, create it with this name. If you change one, update this file in the same commit.

## Rules you must not break

1. **Nothing is public without human approval.** Public routes return only `status = 'approved'`.
2. **Never name or suggest a factory or company** in code, labels, test data or screen text. Use outlet codes such as `BG-001`.
3. **Remove photo metadata on the server** before saving. Never save EXIF or GPS from the file.
4. **Keep secrets on the server.** No secret may start with `NEXT_PUBLIC_`. Never print or commit a key.
5. **Never invent data.** No made-up accuracy scores, reports or satellite values. Test data must be marked `demo: true` and look like test data on screen.
6. **Don't overstate the satellite.** Write "the river's colour changed". Don't write "dye detected" or "polluter found".
7. **Keep `ai_labels` exactly as Gemini returned them.** Corrections go in `final_labels`.
8. **Never put the user's note into the Gemini prompt.**

If a task seems to need one of these broken, stop and ask a person.

## Who owns what

| Person | Owns |
|---|---|
| Aftab | `app/api/reports`, `app/api/public`, `lib/`, `supabase/`, `package.json`, `app/layout.tsx`, `app/globals.css`, `components/site-header.tsx`, `README.md`, the setup files (such as `.env.example`, `.gitignore` and `next.config.ts`), and the slides |
| Noman | `app/page.tsx`, `app/report`, `app/outlets`, `components/outlet-map.tsx` |
| Samia | `satellite/`, `data/`, `components/river-colour-chart.tsx` |
| Masrafi | `app/review`, `app/api/review`, login |
| Mustakim | `eval/`, `docs/`, the accuracy test, river photos, the demo video and the Devpost text |

**Rule:** to change a file someone else owns, ask that person.

**Login runs on the server**, because `SUPABASE_URL` isn't visible in the browser.

## How to work

- Do the smallest change that finishes the task. We have hours, not weeks.
- Don't add a library if a few lines of code will do. Ask before adding any that isn't in `ARCHITECTURE.md`.
- Don't rename, reformat or tidy files that you weren't asked to change.
- Label values live in `lib/labels.ts` only. Import them. Don't retype them.
- Check all outside input with `zod`: forms, API bodies and Gemini's answers.
- Handle the failure cases in `ARCHITECTURE.md`, section 9.
- Use TypeScript strict mode. Don't use `any` to hide an error.
- Write short, plain English on screen. Many users will read it as a second language.
- If you aren't sure how a library works today, read its current docs. Gemini, Supabase and Next.js change often.

## Satellite code

- Subtract the 1000 offset before you compute any ratio.
- Use the saved river outline. Don't make a new one for each date.
- Keep rejected dates in the output, with a reason.
- After a change, 11 December 2026 must still be rejected and 16 December 2026 must still be accepted.
- Compare the result with `buriganga_colour_timeline.csv`. Explain any difference above 0.03.

## Before you say "done"

1. `npm run lint`, `npx tsc --noEmit` and `npm run build` pass.
2. You ran the changed part and saw it work. Say what you tried.
3. You tried one failure case, such as a wrong file or no network.
4. Say plainly what you did not test.

## Git

- Branches: `feat/...`, `fix/...`, `sat/...`
- Small commits that say what changed, for example `Add haze check to river script`.
- Don't push to `main`. Open a pull request and let one teammate read it.
- After the feature freeze in `PLAN.md`, commit fixes only.

For AI agents:
- Never run `git commit`, `git push` or `gh pr create`. When a piece is finished and the checks pass, give the person you work with the exact commands to run themselves.
- Never add a `Co-Authored-By` line or a "Generated with" line.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
