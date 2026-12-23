# Dye Watch: Product Requirements

**Version:** Round 1 prototype, 23 December 2026
**Event:** Inceptrix 3.0, Round 1. Devpost deadline: 24 December 2026, 5:30 pm Dhaka time (5:00 pm IST).
**Team:** Aftab Ahmed Fahim, Abdullah Al Noman, Masrafi Iqbal, Mustakim Musa, Samia Tabassum

This file says **what** we build and why. `ARCHITECTURE.md` says how. `PLAN.md` says when and who.

## 1. Problem

Dye factories and other outlets release wastewater into Dhaka's rivers, and nobody records it day to day.

| Fact | Source |
|---|---|
| A survey counted 224 waste outlets: 166 on the Buriganga and 58 on the Turag. Private factories own 107. | bdnews24, 18 Oct 2026 |
| A Navy report in August 2026 measured 1.70 to 2.68 mg/l of dissolved oxygen. The standard is at least 5 mg/l. | bdnews24, 18 Oct 2026 |
| Of 2,220 factories in Gazipur, 556 have a treatment plant on paper. 18 of those have cameras the Department of Environment (DoE) can check remotely. | Dialogue Earth, Jan 2023 |
| Dozens of dyeing factories stand along a 5 km stretch of the Buriganga, from Postogola bridge to Pagla. | The Daily Star, Jan 2022 |

The same bdnews24 article also gives 424 outlets, counted by BIWTA. The two counts are not reconciled, so always say "a survey counted 224".

## 2. Solution in one sentence

Dye Watch turns residents' photos of drains and outlets into reviewed, dated case files, and shows each one beside the river's normal colour as seen by satellite.

## 3. Users

| User | Needs | Gets |
|---|---|---|
| Resident or volunteer | A quick, safe way to report | A form in the phone's browser, with no name shown in public |
| Reviewer (team, university or NGO) | To stop bad or harmful reports | A queue with the photo, the AI labels and approve or reject buttons |
| DoE or other inspector | To know where to look | Dated evidence for each outlet (PDF pack in stage 2) |

## 4. Scope for Round 1

### Must work
| ID | Feature | Done when |
|---|---|---|
| M1 | Submit a report: photo, map pin, time, optional note | A phone can send a report in under a minute |
| M2 | AI photo check | Every photo gets the fields in section 5, or a clear "AI check failed" state |
| M3 | Review screen behind a login | Approve, reject and correct labels all work |
| M4 | Public map | Shows approved reports only |
| M5 | Satellite colour timeline for Postogola to Pagla | The chart shows accepted and rejected dates, made in advance |
| M6 | Accuracy check | We have a score on photos that a person labelled first |

### Show as planned, do not build now
Bangla screens, offline sending, PDF evidence pack, automatic satellite updates, alerts, the Turag, user accounts for residents.

### Not our goal
- Naming or ranking factories.
- Measuring chemicals, or saying water is safe or unsafe.
- Replacing laboratory tests or official inspections.

## 5. AI photo labels

| Field | Allowed values |
|---|---|
| `is_water_scene` | true, false |
| `water_colour` | clear, brown_silt, green, black_grey, unnatural_dye, cannot_tell |
| `foam` | none, some, heavy, cannot_tell |
| `outlet_visible` | true, false, cannot_tell |
| `people_visible` | true, false |
| `confidence` | low, medium, high |
| `reason` | One short sentence about what is visible |

Rules:
- The AI describes what it sees. It never says who caused it.
- `cannot_tell` is a good answer. Do not push the model to guess.
- `confidence` is the model's own guess, not a probability. Never show it as a percentage.
- If `people_visible` is true, the reviewer must crop or reject the photo.

## 6. Satellite requirements

- **Stretch:** Buriganga, from Postogola bridge to the Pagla bridge, 5.6 km in a straight line.
- **Measure:** the median green-to-red ratio of water pixels (Sentinel-2 bands B03 ÷ B04). A lower number means browner or blacker water.
- **Show:** the date, the ratio, the upstream ratio, and whether the image was used or rejected.
- **Wording:** say "the river's colour changed". Never say "the satellite detected dye".

### What our first measurement found
12 images from 12 October to 21 December 2026 had under 10% listed cloud. 11 were usable.

- The factory stretch fell from 1.23 to 0.97.
- The water **upstream** fell almost the same way, from 1.20 to 0.97. So the change is river-wide, and the dry season may explain much of it.
- In 8 sections, 2 of 86 readings differed from the same-day river median by more than 0.10. Both were haze.
- The 11 December image was listed as 0.03% cloud, but haze hid the river.

**So the satellite gives the normal colour of the river. It does not find the source. Photos do.**

## 7. Safety, privacy and law

1. Nothing is public before a person approves it.
2. The public map shows an outlet and its place. It never shows a factory's name or the reporter's identity.
3. Remove hidden photo data (EXIF), including GPS, on the server before saving. Save only the pin the person chose.
4. Reject or crop photos that show faces or number plates.
5. Tell users: take photos only from public places, stay away from factory property, and never touch the water.
6. The free Gemini quota lets Google use submitted content, and people may review it. Use only our own test photos in Round 1. Move to the paid service before any public launch.
7. Gemini's terms require users of the service to be 18 or older and don't allow apps aimed at children. State an 18+ rule on the form.

## 8. How we measure success

| Measure | Round 1 target |
|---|---|
| AI water colour matches the human label | Report the real score on at least 30 photos, whatever it is |
| Time to send a report on a phone | Under 60 seconds |
| Unreviewed reports visible in public | Zero |
| Satellite images shown with a used or rejected status | All of them |

## 9. Main risks

| Risk | What we do |
|---|---|
| AI confuses silt, shadow or algae with dye | Separate `brown_silt` and `green` labels, plus human review |
| False report against a business | No names, review first, "lead, not proof" wording |
| Haze gives a false colour change | Our own haze check on water pixels |
| Judges say "this exists already" | Show the comparison with Bhuvan Ganga and Eyes on the Water openly |
| Not finished in time | Follow the cut list in `PLAN.md` |

## 10. Open questions

- Does inceptrix.in need a separate registration or upload? Ask the organisers.
- Who could act as a real reviewer after the hackathon?
- Would the DoE accept this kind of evidence, and in what form?
