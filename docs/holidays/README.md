# Holiday scenes (option F, Dec 2026)

Screenshots of the live page's voxel scene on each special day `src/options/f/calendar.ts` knows, plus a plain day to compare. Taken at 1440x900 on the dev server (no `/api/weather`, so a clear sky) with `?q=0` to pin full quality.

| File | URL flags |
|---|---|
| `0-regular-day.jpg` | `?hour=13` |
| `1-hanukkah.jpg` | `?hour=19&fest=hanukkah&festn=8` |
| `2-purim.jpg` | `?hour=13&fest=purim` |
| `3-sukkot.jpg` | `?hour=16&fest=sukkot` |
| `4-independence-day-night.jpg` | `?hour=21.5&fest=independence` |
| `4b-independence-day-noon.jpg` | `?hour=12&fest=independence` |
| `5-shabbat.jpg` | `?hour=17.8&fest=shabbat` |
| `6-birthday.jpg` | `?hour=14&fest=birthday` |
| `holidays-overview.jpg` | all of the above on one sheet |

Known issue: on Independence Day night the fireworks burst above the top edge of a 1440x900 window (fixed `y = 210` in `engine.ts`), so only the falling tails show. `4c-independence-fireworks-cut-off.jpg` is a crop of the top of the frame showing it.
