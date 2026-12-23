# Dye Watch: Plan for Round 1

**Devpost deadline:** Thursday 24 December 2026, **5:30 pm Dhaka time** (5:00 pm IST)
**Our deadline:** submit by **3:00 pm**. After that, only small edits.
**Note:** inceptrix.in shows a later time (23:59 IST). Ignore it and use the Devpost time.

All times below are Dhaka time.

## 1. Roles (proposed, please confirm tonight)

| Person | Owns | Backup |
|---|---|---|
| Aftab Ahmed Fahim | Lead, report API, public API, Gemini check, database, slides | Masrafi |
| Abdullah Al Noman | Home page, report form, map, case page, phone layout | Aftab |
| Samia Tabassum | Satellite script, river outline, haze check, chart data, river colour chart | Noman |
| Masrafi Iqbal | Review screen, review API, login | Samia |
| Mustakim Musa | Test photo labels, accuracy score, river photos, demo video, Devpost text | Masrafi |

The folders each person owns are in `AGENTS.md`. If you change this, also change the team slide.

## 2. Tonight (Wednesday)

### 9:15 to 10:00 pm: set up, everyone
- [ ] Confirm the roles
- [ ] Create the GitHub repo and add these six files
- [ ] Create the Supabase project, the Gemini key and the Vercel project
- [ ] Put an empty Next.js app online, so deployment works from the start
- [ ] Check that all five members are on the Devpost project
- [ ] Sign in at inceptrix.in/login and see if it asks for a team registration or upload. Message the organisers if it's unclear.

### 10:00 pm to 1:00 am: riskiest parts first

| Who | Task | Done when |
|---|---|---|
| Aftab | `schema.sql`, `POST /api/reports`, Gemini labels | One test photo comes back with valid labels |
| Noman | Report form and map with three fake pins | It works on a real phone |
| Samia | `river_colour.py` up to the haze check | 11 December is rejected and 16 December is accepted |
| Masrafi | Reviewer login, then the review screen with demo reports | An email that isn't in `REVIEWER_EMAILS` can't get in |
| Mustakim | Collect 30 or more test photos and **label them before the AI sees them** | `truth.csv` is complete |
| Aftab, after the API | Rewrite the slides in the team's own words, in the team's template | Slides 1 to 7 are done |

For test photos, use your own photos or openly licensed ones, and write down the source of each.

**1:00 am check:** does one photo go from phone to database with labels? If not, use the cut list in section 5 now.

### 1:00 to 7:30 am: sleep
Tired people break working code. This is part of the plan.

## 3. Tomorrow (Thursday)

| Time | Task | Who |
|---|---|---|
| 7:30 to 10:30 | Review screen and login. Public API shows approved reports only. | Masrafi, Aftab |
| 7:30 to 10:30 | Case page and river colour chart | Noman, Samia |
| 8:00 to 10:00 | Take real river photos from bridges and ghats | Mustakim and one more person |
| **10:30** | **Feature freeze.** After this, only fixes. | Everyone |
| 10:30 to 11:30 | Run the accuracy test and write down the score | Mustakim |
| 10:30 to 12:00 | Go through `REVIEW.md`, sections 1 to 3 | Aftab, Samia |
| 12:00 to 1:00 | Record the 1 to 2 minute demo video. Take screenshots. | Mustakim, Noman |
| 1:00 to 2:00 | Finish the slides: screenshot, score, roles. Export to PDF. | Aftab, everyone reads |
| 2:00 to 2:45 | Fill in Devpost. A second person checks every link while logged out. | Mustakim, Samia |
| **3:00 pm** | **Submit** | Aftab |
| 3:00 to 5:00 | Small edits only | |

### Photo safety
Go in pairs and in daylight. Stay on public bridges, roads and ghats. Don't enter or stand near factory property. Don't photograph faces. Don't touch the water. If anyone objects, leave.

## 4. Demo video (90 seconds)

| Seconds | Show |
|---|---|
| 0 to 15 | The problem: 224 outlets, and few inspectors |
| 15 to 40 | On a phone: take a photo, drop a pin, send |
| 40 to 55 | The AI labels, then a reviewer corrects one and approves it |
| 55 to 65 | The report appears on the map |
| 65 to 80 | The river colour chart, with the rejected 11 December image |
| 80 to 90 | What it can't prove, and what comes next |

Use only real screens. If something is a mockup, say so in the video.

## 5. Cut list

If you are late, cut in this order:
1. Case pages. Show single pins instead.
2. Correcting labels. Keep approve and reject.
3. The 8 river sections. Keep the factory and upstream lines.
4. Phone location. Keep the map pin.
5. Live website. Record the demo from a laptop.

**Never cut:** human review before anything is public, the rejected-image status on the chart, or the "cannot tell" label.

If you cut something, remove it from the slides too.

## 6. Finished means

- [ ] A report goes from a phone to the public map, with a person approving it
- [ ] The chart shows used and rejected dates from **our own** script
- [ ] The accuracy score in the slides is the real one
- [ ] No `[brackets]` are left in the slides
- [ ] The slides are in our own words, and sources and AI tools are credited
- [ ] The PDF opens on another person's phone
- [ ] Every link works while logged out

## 7. After Round 1

Finalists are announced on 10 January 2027. The final is on 19 and 20 February in Bengaluru.

- **If selected:** start visas at once, register between 11 and 20 January, then build stage 2 from `PRD.md`.
- **Either way:** open the Supabase project once a week so that it doesn't pause.
