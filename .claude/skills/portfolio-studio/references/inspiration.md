# Finding references

The goal is to raise the bar above the average site the agent already knows. Real references, chosen with the owner, do that. Aim for 6-10 on the final board, from at least two of the source types below.

## Where to look

**Galleries (mood, ideas, visual vocabulary)**
- dribbble.com/search/portfolio, /landing-page, /personal-website - strong visuals, but many shots are concepts that were never built. Use for colour, type and composition ideas, not for behaviour.
- awwwards.com (Portfolio and Personal categories, Sites of the Day) - built, ambitious, often heavy. Great for motion ideas; check whether the content survives the effects.
- godly.website - curated, animated previews, very current.
- land-book.com, lapa.ninja, onepagelove.com - landing pages and one-pagers; good for layout and section rhythm.
- minimal.gallery, siteinspire.com - restrained and typographic.
- hoverstat.es, httpster.net, brutalistwebsites.com - for owners with a more experimental taste.
- Behance - for designers and illustrators.

**Live portfolios (behaviour, density, what works for hiring)**
Search for "best developer portfolio <year>", "designer portfolio examples", or the field ("researcher personal website", "data scientist portfolio"). Load them; don't trust screenshots. Note how fast the name, role and projects appear, and how the layout behaves on a phone.

**Product sites (polish)**
Sites of well-designed products (developer tools, design tools, hardware, editorial publications) are the best source of crisp detail: button states, type scale, spacing, motion timing. Borrow their discipline, not their branding.

**The owner's own domain**
If the portfolio is for a specific field (neuroscience, architecture, game dev, music), look at the best sites in that field too. A page that speaks the visual language of the field the owner wants to enter reads as fluent.

**By track** (see `tracks.md`)
- Visual creatives: Behance, Cargo sites, photographers' and illustrators' own sites, Siteinspire's "portfolio" tag, the sites of studios they admire. Judge how fast the work appears and how images are sequenced.
- Freelancers and studios: small agency and studio sites, landing-page galleries (Land-book, Lapa Ninja), and the best local businesses in the client's sector. Judge how quickly a client understands the offer and finds the button.
- Researchers: the personal sites of well-known researchers and labs in the field, plus editorial sites (they share the long-reading needs).
- Hebrew or Arabic sites: look at the best local sites too (Israeli design studios, cultural institutions, publications, and Hebrew type foundries' specimen sites), because English references don't show how RTL type and layout should feel.

## What to do with each reference

1. Capture it at laptop (1440x900) and phone (390x844) size. With a browser: `node scripts/capture.cjs <url> --out refs/<name>`. Without one: ask the owner for links and screenshots.
2. Measure the first screen where you can: word count, number of type styles, number of buttons/links, page height. These numbers make "calm" and "busy" concrete. Admired portfolios often show 4-7 type styles and fewer than 10 controls on the first screen.
3. Write the take-line:

```
<site> - Take: <one concrete thing>. Ignore: <what not to copy>. (Fits because <why for this owner>.)
```

Examples:
- `emilkowal.ski - Take: one column, no boxes, two-line project rows. Ignore: near-zero imagery (the owner has strong screenshots).`
- `linear.app - Take: near-black ground, bordered cards, a real product image bleeding off its card. Ignore: the 14 type styles.`
- `a game studio site - Take: the hover sound and the 2px press offset on buttons. Ignore: the 4-second intro.`

4. Note for game-like or very visual references: how many seconds and clicks until you reach the owner's name, role and projects. If it's more than a few seconds, that's what *not* to copy.

## Building the board

Make one HTML page: a grid of thumbnails (phone and laptop side by side), the take-line under each, and a short paragraph at the top naming where the owner's taste seems to sit (see `style-archetypes.md`). Ask the owner to mark each reference yes / no / partly. Their "partly" answers are gold: they show which detail they actually respond to.

## Legal and ethical line

Take ideas, techniques and principles. Don't copy a specific site's layout pixel for pixel, its illustrations, its copy or its brand. The owner's site should be recognisably theirs, which is also the whole point.
