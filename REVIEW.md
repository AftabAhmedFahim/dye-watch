# Dye Watch: Review Guide

For teammates and AI reviewers. Use sections 1 to 3 for code, and sections 4 and 5 before you submit.

## How to write a finding

Say where it is, what goes wrong and for whom, and how bad it is:

| Level | Meaning | Action |
|---|---|---|
| **Blocker** | Leaks data, shows an unreviewed report, makes a false claim, or breaks the demo | Fix before merging |
| **Important** | Wrong result or a likely crash | Fix before the feature freeze |
| **Small** | Style, naming, polish | Skip it if time is short |

Report a problem only if you can describe how it happens. Don't comment on formatting. We have hours, so a short list of real problems is best.

## 1. Always blockers

- [ ] A public page or API can return a `pending` or `rejected` report
- [ ] A public response includes `note`, `ai_labels`, a reviewer's details or a permanent photo link
- [ ] The review API works without a login, or for an email that isn't in `REVIEWER_EMAILS`
- [ ] A secret key is in browser code, in Git or in a log
- [ ] A saved photo still has EXIF or GPS data
- [ ] Any text, label or test data names a factory or company
- [ ] The app or slides say that the satellite detected dye, or that someone is guilty
- [ ] A number on screen or in the slides is made up

## 2. Photo path

- [ ] Wrong file type, very large file and missing pin each give a clear message
- [ ] The same photo sent twice is refused
- [ ] If Gemini fails, the report is still saved and marked `failed`
- [ ] Gemini's answer is checked with `zod` before saving
- [ ] The user's note is not in the prompt
- [ ] `ai_labels` never changes after it is saved
- [ ] `confidence` is shown as a word, not a percentage
- [ ] The form works on a real phone with one hand

## 3. Satellite path

- [ ] The 1000 offset is subtracted before the ratio
- [ ] The ratio is green ÷ red, not red ÷ green
- [ ] The river outline was checked by eye on top of an image
- [ ] 11 December 2026 is rejected, and 16 December 2026 is used
- [ ] Rejected dates stay in the file with a reason
- [ ] The chart shows the upstream line beside the factory line
- [ ] The Copernicus credit is on the page
- [ ] Differences above 0.03 from `buriganga_colour_timeline.csv` are explained

## 4. Accuracy test

- [ ] A person labelled the photos **before** seeing the AI's answers
- [ ] The score counts every photo, including failures and "cannot tell"
- [ ] The test photos were not used to improve the prompt. If they were, say so.
- [ ] We give the count, such as "24 of 30", not only a percentage
- [ ] We name the most common mistake

## 5. Slides and Devpost

**Required content**
- [ ] Problem statement
- [ ] Proposed solution
- [ ] Technology stack
- [ ] Feasibility
- [ ] Implementation approach
- [ ] Team roles
- [ ] Prototype or demo material
- [ ] System architecture (asked for on inceptrix.in)

**Honest and complete**
- [ ] The team rewrote the text in its own words
- [ ] Every number matches `PRD.md` or our own results
- [ ] Mockups are marked as mockups
- [ ] Features we cut are gone from the slides
- [ ] No `[brackets]` are left
- [ ] Sources, satellite data, map data and AI tools are credited
- [ ] We don't say "first" or "only". We say what we found and compared.

**Works for a stranger**
- [ ] The PDF opens on a phone and is readable
- [ ] Links work while logged out
- [ ] The video plays without asking for access
- [ ] All five members are on the Devpost project

## 6. Questions judges may ask

| Question | Short, honest answer |
|---|---|
| Can the satellite see dye? | Not by itself. It shows the river's colour. Our first test found a river-wide change, so we use photos to find the source. |
| Isn't this like ISRO's Bhuvan Ganga app? | It also collects citizen photos, for the Ganga. We add AI labels, satellite colour and a case for each outlet, and we work on Dhaka's rivers. |
| How accurate is the AI? | Give the real count from section 4 and the most common mistake. |
| What if people send false reports? | A person reviews every report, and no factory is ever named. |
| Why the green-to-red ratio? | It's simple, and it follows the visible change from green to brown-black. It isn't a chemical measurement. |
| Does it work in the monsoon? | The satellite part works less well because of clouds. Photo reports still work. |
| Who will use it? | We hope an NGO or university can review reports, and the Department of Environment can use them as leads. We haven't agreed this with anyone yet. |
