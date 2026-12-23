# Dye Watch: Architecture

This file says **how** the system works. `PRD.md` says what it must do. If the two disagree, `PRD.md` wins, and you fix this file.

## 1. Overview

There are two separate paths. They meet only on the map page.

```mermaid
flowchart LR
  subgraph photo["Photo path"]
    P["Resident's phone"] --> A["App server<br/>Next.js routes"]
    A <--> G["Gemini Flash-Lite"]
    A --> D[("Supabase<br/>Postgres + private storage")]
    D <--> R{"Review screen<br/>person approves"}
  end
  subgraph sat["Satellite path"]
    S["Sentinel-2<br/>Planetary Computer"] --> Y["Python script"]
    Y --> H{"Haze check"}
    H --> J["river_colour.json"]
  end
  R --> M["Public map<br/>and case pages"]
  J --> M
  M -.->|stage 2| E["PDF evidence pack"]
```

**Why two paths?** If the satellite script fails, reporting still works. If Gemini is down, the photo is still saved and a person can label it. The demo never calls a live satellite service.

## 2. Tech stack

| Part | Choice | Note |
|---|---|---|
| Web app and API | Next.js (App Router), TypeScript, Tailwind CSS | Use the current stable version |
| Map | Leaflet + OpenStreetMap tiles | Load it only in the browser. Show "© OpenStreetMap contributors". |
| Database, storage, login | Supabase | The free plan pauses after 1 week without activity. Open the project weekly until the final. |
| Photo check | Gemini API | Set the model in `GEMINI_MODEL`. We use `gemini-3.5-flash-lite`. Don't change it after the accuracy test. |
| Image cleaning | `sharp` | Resizes and removes EXIF |
| Input checks | `zod` | For form data and for Gemini's answer |
| Satellite script | Python 3.11+, `pystac-client`, `planetary-computer`, `rasterio`, `numpy`, `scipy` | Runs on a laptop, not on Vercel |
| Hosting | Vercel | Deploys from GitHub |

## 3. Folders

```
dye-watch/
  app/
    page.tsx                  public map + river colour chart
    report/page.tsx           report form
    outlets/[id]/page.tsx     case page for one outlet
    review/page.tsx           reviewer queue (login needed)
    api/reports/route.ts      POST a new report
    api/public/reports/route.ts   GET approved reports only
    api/review/[id]/route.ts  approve, reject, correct
  lib/
    gemini.ts                 prompt, schema, call
    image.ts                  resize, strip EXIF, hash
    supabase-server.ts        server-only client
    labels.ts                 one shared list of label values
  data/
    river_colour.json         made by the satellite script
  satellite/
    river_colour.py           download, mask, haze check, ratio
    pilot_stretch.geojson     river outline
    requirements.txt
  eval/
    photos/                   test photos (not in Git)
    truth.csv                 human labels, written first
    run_eval.ts               prints the score
  supabase/schema.sql
```

## 4. Data model

```sql
create table outlets (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,            -- for example BG-001, never a factory name
  river text not null default 'Buriganga',
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid references outlets(id),
  lat double precision not null,
  lng double precision not null,
  taken_at timestamptz not null,
  note text check (char_length(note) <= 300),
  photo_path text not null,             -- path in the private bucket
  photo_hash text not null unique,      -- blocks the same photo twice
  ai_labels jsonb,                      -- exactly what Gemini returned
  ai_model text,
  ai_status text not null default 'pending'
    check (ai_status in ('pending','done','failed')),
  final_labels jsonb,                   -- what the reviewer accepted
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table outlets enable row level security;
alter table reports enable row level security;
-- No public policies on purpose. The browser never reads these tables directly.
```

- Keep `ai_labels` unchanged after review. The difference between `ai_labels` and `final_labels` is our error record.
- The storage bucket `report-photos` is **private**. The server makes short-lived signed links for approved photos.

## 5. API

### `POST /api/reports`
Form data: `photo`, `lat`, `lng`, `taken_at`, `note` (optional).

1. Check the input: JPEG, PNG or WebP, and inside the Dhaka area (lat 23.5 to 24.1, lng 90.2 to 90.7).
2. Clean the image: rotate it correctly, resize to 1600 px, re-encode as JPEG. This also drops EXIF and GPS.
3. Hash it. If the hash exists, return `409`.
4. Save the photo and a row with `status = 'pending'`.
5. Call Gemini with a 20-second limit. Save the labels, or set `ai_status = 'failed'`.
6. Return `201` with the report id. Don't return the photo link.

Vercel limits the size of a request, so **shrink the photo in the browser first**. This also converts iPhone HEIC photos when the browser can read them.

### `GET /api/public/reports`
Returns only rows with `status = 'approved'`, and only these fields: `id`, `outlet_code`, `lat`, `lng`, `taken_at`, `final_labels`, `photo_url`. Never send `note`, `ai_labels` or reviewer details.

### `POST /api/review/[id]`
Needs a logged-in user whose email is in `REVIEWER_EMAILS`. Body: `action` (`approve` or `reject`), `final_labels`, `outlet_id` or `new_outlet`. Check the login **inside the route**, not only on the page.

## 6. Photo check with Gemini

- Send the cleaned image and the prompt. Ask for structured output with the fields in `PRD.md`, section 5.
- Check the answer with `zod`. If it doesn't match, try once more, then mark it `failed`.
- Never put the user's `note` in the prompt. It could contain instructions for the model.

Starting prompt:

```
You describe photos of drains, canals and rivers for a pollution log.
Describe only what is visible. Do not guess the cause, the source or who is responsible.
Muddy brown water is usually silt: use "brown_silt".
Green water is usually algae or plants: use "green".
Use "unnatural_dye" only for colours such as red, purple, bright blue or bright pink in the water itself.
Ignore colours from reflections, boats, clothes and the sky.
If the photo is dark, blurred, far away or not of water, use "cannot_tell".
```

## 7. Satellite path

### Input
Sentinel-2 Level-2A, tile `46QBM`, bands B02 (blue), B03 (green), B04 (red) and B08 (near infrared), all 10 m. Search box: `90.40, 23.64, 90.47, 23.70`. No account is needed.

### Steps
1. **Search** the Planetary Computer STAC API for images with under 10% listed cloud. Sign the links with the `planetary_computer` package.
2. **Read only the box**, not the whole file, with a `rasterio` window. Convert the box to the image's own coordinate system first.
3. **Convert to reflectance:** `(value - 1000) / 10000`. The 1000 offset applies to all images since 2022. If you forget it, every ratio is wrong.
4. **Make the river outline once** from a clear image (16 December 2026): keep pixels where `(green - nir) / (green + nir) > 0` and `nir < 0.08`. Keep only the river, fill small gaps, then trim about 40 m from the banks. Check it by eye and reuse it for every date.
5. **Drop bad water pixels:** blue of 0.10 or more. These are cloud, smoke or boats.
6. **Haze check:** if fewer than 50% of the water pixels remain, reject the whole date.
7. **Measure:** the median of `green / red` for the factory stretch, and for the water upstream of Postogola bridge.
8. **Compare sections:** cut the stretch into 8 sections. Mark a section "check this" only if it differs from the same-day river median by more than 0.10 **and** its blue value is not more than 15% above the rest of the river. That second test removes local haze.
9. **Save** `data/river_colour.json`. Include rejected dates with the reason.

The limits (0.10, 50%, 15%) are our own picks from 12 images. Say so if a judge asks.

```json
{
  "stretch": "Buriganga, Postogola to Pagla",
  "made_at": "2026-12-24T04:00:00Z",
  "credit": "Contains modified Copernicus Sentinel data 2026",
  "points": [
    {"date": "2026-10-12", "status": "used", "kept": 0.96, "ratio": 1.23, "upstream": 1.20},
    {"date": "2026-12-11", "status": "rejected_haze", "kept": 0.0, "ratio": null, "upstream": null}
  ]
}
```

### Expected result
`buriganga_colour_timeline.csv` holds a first run made with 8-bit image exports. Your script reads the full data, so expect small differences. If a date differs by more than about 0.03, find out why before you use either number.

### Traps we already know
- The listed cloud percentage covers a 110 km tile and misses winter haze. 11 December is the proof.
- Sentinel-2's own scene labels can mistake very dark water for shadow. Use our outline instead.
- The colour changes with the season along the whole river. Always show the upstream line beside the factory line.

## 8. Secrets

| Name | Where |
|---|---|
| `GEMINI_API_KEY` | Server only |
| `GEMINI_MODEL` | Server only |
| `SUPABASE_URL` | Server (and browser for login) |
| `SUPABASE_SECRET_KEY` | Server only. It skips all access rules. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser, for reviewer login only |
| `REVIEWER_EMAILS` | Server only |

Put them in `.env.local` and in Vercel's settings. Commit only `.env.example` with empty values.

## 9. When something fails

| Failure | What the user sees |
|---|---|
| Gemini is slow, down or over quota | "Report saved. A person will label it." |
| Supabase is down | "Could not save. Please try again." Keep the form filled in. |
| Location is refused | The user drops a pin by hand |
| Map tiles don't load | A list of approved reports |
| `river_colour.json` is missing | The map works, and the chart says "No satellite data yet" |

## 10. Decisions

| Decision | Reason | We gave up |
|---|---|---|
| Satellite data is made in advance | The demo can't break because of a slow service | Live updates (stage 2) |
| All data goes through our server | Simple rules, no accidental leaks | A little speed |
| A ready-made AI model, not our own | No labelled dye photos exist yet | Full control over accuracy |
| Green-to-red ratio, not a chemical estimate | In a 2023 Buriganga study, satellite data predicted chemical values weakly | Stronger claims |
