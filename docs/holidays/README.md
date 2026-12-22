# Holiday scenes (option F, Dec 2026)

The live page's voxel scene on every special day `src/options/f/calendar.ts` knows (`FESTIVE_LABELS` is the list), plus a plain day to compare. Taken at 1440x900 on the dev server (no `/api/weather`, so a clear sky) with `?q=0` to pin full quality. `holidays-overview.jpg` puts them all on one sheet.

| File | Day | Rule (Israel's calendar) | URL flags |
|---|---|---|---|
| `00-regular-day.jpg` | none | | `?hour=13` |
| `01-rosh-hashanah.jpg` | Rosh Hashanah | 1-2 Tishri | `?hour=12&fest=roshhashanah` |
| `02-yom-kippur.jpg` | Yom Kippur | 10 Tishri | `?hour=15&fest=yomkippur` |
| `03-sukkot.jpg` | Sukkot | 15-21 Tishri | `?hour=16&fest=sukkot` |
| `04-simchat-torah.jpg` | Simchat Torah | 22 Tishri | `?hour=12&fest=simchattorah` |
| `05-hanukkah.jpg` | Hanukkah | 25 Kislev, 8 days | `?hour=19&fest=hanukkah&festn=8` |
| `06-tu-bishvat.jpg` | Tu BiShvat | 15 Shevat | `?hour=11&fest=tubishvat` |
| `07-purim.jpg` | Purim | 14 Adar (Adar II in a leap year) | `?hour=13&fest=purim` |
| `08-passover.jpg` | Passover | 15-21 Nisan | `?hour=13&fest=pesach` |
| `09-yom-hashoah.jpg` | Yom HaShoah | 27 Nisan, off Friday and Sunday | `?hour=20&fest=yomhashoah` |
| `10-yom-hazikaron.jpg` | Yom HaZikaron | the day before Independence Day | `?hour=11&fest=yomhazikaron` |
| `11-independence-day.jpg` | Independence Day | 5 Iyar, with the official shifts | `?hour=21.5&fest=independence` |
| `12-lag-baomer.jpg` | Lag BaOmer | 18 Iyar, never on Shabbat | `?hour=21&fest=lagbaomer` |
| `13-jerusalem-day.jpg` | Jerusalem Day | 28 Iyar | `?hour=12&fest=yomyerushalayim` |
| `14-shavuot.jpg` | Shavuot | 6 Sivan | `?hour=12&fest=shavuot` |
| `15-shabbat.jpg` | Shabbat | Friday candle lighting to Saturday night, by local sunset | `?hour=17.8&fest=shabbat` |
| `16-birthday.jpg` | Roy's birthday | 29 July, unless it is the fast of Av | `?hour=14&fest=birthday` |

Size and place come from `FESTIVE_PLACE` in `skyModels.ts`: on wide screens the decorations stand at 1.6x in front of the trees, on phones (which crop the island's right side) at 1.2x and closer to Roy.

Tisha B'Av has no decoration on purpose. The two memorial days get a memorial candle (and on Yom HaZikaron the flag at half-mast) and nothing that celebrates.

The Independence Day fireworks used to burst above the top of a 1440x900 window (only their tails showed); they now burst in the sky beside the moon. A phone shows only a thin strip of sky, under the name and time pills, so there the bursts open over the trees on either side of Roy's head (`11-independence-day-phone.jpg`).

The Lag BaOmer bonfire is a cone of small cubes, red at the edge, orange inside, yellow at the core, behind logs that lie low so the fire shows. At night it glows less than the candles: at their strength every layer tone-mapped to the same yellow and the fire read as one blob. Its light (the scene's lamp, moved into the fire) is redder and stronger than a candle's and flickers on the stones, the trees and Roy; under reduced motion it holds steady.
