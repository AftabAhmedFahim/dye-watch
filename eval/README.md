# Photo labelling guide

Label each photo before looking at Gemini's answer. Use the first clear view you can see. If the photo is too dark, blurred, distant or blocked to decide, use `cannot_tell` where it is allowed.

## `water_colour`

- `clear`: The water looks clear or has no strong colour.
- `brown_silt`: The water is brown because it looks muddy or carries silt.
- `green`: The water itself looks green, such as from algae or plants.
- `black_grey`: The water looks black, grey or very dark.
- `unnatural_dye`: The water itself has a strong unusual colour, such as bright red, purple, blue or pink.
- `cannot_tell`: You cannot decide the water colour from this photo.

## `foam`

- `none`: No foam is visible.
- `some`: A small or limited amount of foam is visible.
- `heavy`: A large area or thick layer of foam is visible.
- `cannot_tell`: The photo does not show enough of the water to decide.

## `outlet_visible`

- `true`: A pipe, drain or channel entering the water is visible.
- `false`: No pipe, drain or channel entering the water is visible.
- `cannot_tell`: The photo is too unclear or does not show the edge of the water well enough.

## `people_visible`

- `true`: Any person is visible, even partly.
- `false`: No person is visible.

Do not include photos with faces or number plates in the test set. Record the original source and licence for every photo. Keep the photos on the local computer; do not commit them.
