# Dye Watch

A web app for reporting suspected dye wastewater in Dhaka's rivers. Residents send photos, AI labels them, and a person reviews them. Approved reports appear on a map beside the river's colour from satellite images.

This is a Round 1 prototype for Inceptrix 3.0. A report is a lead, not proof.

## Start the app

You need [Node.js](https://nodejs.org) 22 or newer, and Git.

**Windows (PowerShell)**

```powershell
git clone https://github.com/AftabAhmedFahim/dye-watch.git
cd dye-watch
npm install
Copy-Item .env.example .env.local
npm run dev
```

If PowerShell says that scripts are disabled, type `npm.cmd` in place of `npm`.

**Mac**

```bash
git clone https://github.com/AftabAhmedFahim/dye-watch.git
cd dye-watch
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. You should see a yellow "Demo data" badge. You don't need any keys for this.

To use real reports, fill in `.env.local` and set `USE_DEMO_DATA=false`. Get the values from Aftab in a private message. Never commit them.

## Satellite script

You need Python 3.11 or newer.

**Windows (PowerShell)**

```powershell
cd satellite
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python river_colour.py --out ../data/river_colour.json
```

**Mac**

```bash
cd satellite
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python river_colour.py --out ../data/river_colour.json
```

## How we used AI

We used Claude Code to help write code and documents. The team reviews, tests and changes the work.

The app uses Gemini to label photos. A person checks every report before it is public.

## Before you open a pull request

```
npm run lint
npx tsc --noEmit
npm run build
```

Work on a branch, not on `main`. `AGENTS.md` lists the rules and who owns which folder. `PLAN.md` lists the tasks.
