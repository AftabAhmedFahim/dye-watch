# Devpost draft — rewrite before publishing

> Draft only. The team must rewrite this in its own words, check every number and link, and remove anything that does not match the final demo.

## Tagline

Dye Watch: human-reviewed river reports for Dhaka

## Description

Dye Watch helps residents record suspected changes in river water from public places. A resident sends a photo and chooses a map pin. AI describes visible features such as water colour, foam and whether an outlet can be seen. A person reviews the report before anything is shown on the public map.

The map uses outlet codes and does not name a company or reveal the reporter. The satellite chart shows when the river's colour changed. It is not a chemical measurement and cannot prove who caused a change, so satellite information is shown beside photo reports and human review.

## Built with

- Next.js, React and TypeScript
- Supabase for reports, review state and approved public data
- Google Gemini for first-pass photo labels
- Sentinel-2 data and a green-to-red river-colour ratio
- Leaflet for the map and Recharts for the chart

## How we used AI

Gemini receives a cleaned test image and returns structured labels for visible properties. It is instructed not to guess a cause or name a responsible party. A human reviewer remains in the approval loop and can correct labels. We are measuring the model against human labels in a separate 30+ photo accuracy test; the final score will be added only after that test is run.

## Credits

The team should add the five member names and roles here in its own words. Credit the Copernicus Sentinel data, the map data and any openly licensed evaluation photos with their sources and licences. Credit Google Gemini as the AI labelling tool. Confirm every credit and link before publishing.
