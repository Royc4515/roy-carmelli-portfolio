# Hebrew, Arabic and right-to-left sites

Read this whenever the site is in Hebrew or Arabic, bilingual with one of them, or shows any right-to-left text. RTL done badly looks broken to native readers within a second (a period at the wrong end, an arrow pointing back, an English word that jumps), and it is one of the clearest signs of a site built from an English template.

## 1. Fonts: check the glyphs first

Most fashionable Latin fonts have **no Hebrew or Arabic letters at all**. The browser then silently falls back to a system font for those characters, so the Hebrew headline appears in Arial next to a carefully chosen Latin face. This is the most common RTL bug.

Hebrew fonts that are free and well made (Google Fonts / Fontsource):

| Font | Character | Good for |
|---|---|---|
| Heebo | Neutral grotesk, many weights | Body and UI; safe default |
| Assistant | Light, open, friendly sans | Body, calm minimal sites |
| Rubik | Rounded, soft, playful | Playful or illustrated sites, UI |
| Varela Round | Rounded, single weight | Labels, friendly accents |
| Secular One | Bold condensed display | Headlines with punch |
| Karantina | Narrow, poster-like display | Large display only |
| Suez One | Heavy serif display | Editorial headlines |
| Frank Ruhl Libre | Classic Hebrew serif (book type) | Editorial, academic, long reading |
| David Libre | Traditional serif | Editorial body, formal sites |
| Noto Sans Hebrew / Noto Serif Hebrew / Noto Rashi Hebrew | Complete, many weights | Reliable body text, pairing |
| IBM Plex Sans Hebrew | Technical, pairs with Plex Sans and Plex Mono | Developer and product looks |
| Fredoka | Rounded display with Hebrew | Very playful, children-friendly |
| Bellefair | Elegant light serif | Fashion, art, refined display |
| Amatic SC | Hand-drawn | Short accents only |
| Arabic: Noto Sans/Naskh Arabic, IBM Plex Sans Arabic, Cairo, Tajawal, Almarai, Amiri | | |

Rules:
- Pair a Hebrew face with a Latin face that matches its weight, x-height and mood (Plex Sans Hebrew + Plex Sans + Plex Mono; Frank Ruhl Libre + a Latin book serif; Heebo + Inter). Put both in the stack: `font-family: "Heebo", "Inter", system-ui, sans-serif;` so each script gets its intended face.
- Subset by script with `unicode-range` (Fontsource does this): Hebrew pages load the Hebrew subset, Latin pages don't.
- **Verify, don't assume:** in the capture, look at a Hebrew headline and check it is in the intended font. In DevTools, the Computed panel's "Rendered fonts" shows the real face. A quick in-page check: render the same Hebrew word in the target font and in `monospace` and compare widths; equal widths mean the font is missing the glyphs. `scripts/capture.cjs` does this for every font used by Hebrew or Arabic text and lists the failures. A system font that simply isn't installed on the capture machine (e.g. Arial on Linux) is listed too; that is not a bug on real devices, but a web font in the list is.
- When choosing a direction from `style-archetypes.md`, swap its Latin font suggestions for Hebrew-capable ones before building the preview.

## 2. Direction

- Set it on the root: `<html lang="he" dir="rtl">`. Don't flip with CSS `direction` alone; `dir` also tells screen readers, form fields and the bidi algorithm.
- For a bilingual site, each language version sets its own `lang`/`dir` on `<html>`. Inline foreign fragments get their own: `<span lang="en" dir="ltr">React Native</span>`, or use `<bdi>` for user-provided names whose direction you don't know.
- Use **logical CSS properties** everywhere so one stylesheet works in both directions:
  - `margin-inline-start` instead of `margin-left`, `padding-inline-end` instead of `padding-right`, `inset-inline-start` instead of `left`, `border-inline-start`, `text-align: start`.
  - Flexbox and grid already follow `dir`; avoid `flex-direction: row-reverse` hacks.
  - Tailwind: `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, and the `rtl:` / `ltr:` variants for the rare exceptions.
- Things that must **mirror** in RTL: arrows meaning back/forward or next/previous, chevrons in menus and carousels, progress direction, sliders, the side a drawer opens from, slide-in directions of animations, timelines, a "read more →".
- Things that must **not** mirror: logos, media play/pause/forward symbols, clocks and checkmarks, phone and code text, charts with a numeric x-axis (usually), images and photos.
- Mirror icons with `transform: scaleX(-1)` under `[dir="rtl"]` only for the directional ones, or pick icons per direction.
- Animations: an element that "enters from the left" should enter from the inline start. Write motion with logical values (`translateX(calc(var(--dir) * 24px))` with `--dir: 1` / `-1`), not a hard-coded sign.

## 3. Mixed text (bidi)

Hebrew pages are full of English: tech names, company names, emails, URLs, code, numbers. The Unicode bidi algorithm handles most of it, but these break often:

- **Punctuation at the edge of an English run** jumps to the wrong side: "עבדתי עם React." can render with the period beside the English word. Wrap the English run (`<span dir="ltr">`, or `<bdi>`) or end the sentence with Hebrew.
- **Parentheses and quotes** around English inside Hebrew render mirrored or misplaced. Same fix.
- **Numbers with units, ranges and phone numbers** (054-123-4567, 2021-2024, 3-5 שנים): check every one. Wrap phone numbers and date ranges in `dir="ltr"` spans.
- **Email addresses and URLs**: always in an `dir="ltr"` span.
- **Code**: always `dir="ltr"` with `text-align: left` inside a code block.
- **Lists of tech chips**: the chip row follows RTL order (first chip on the right), each chip's text is LTR.
- In Hebrew, use the Hebrew hyphen (maqaf ־) only if the owner wants it; a plain hyphen is fine. Don't use English-style typographic quotes inconsistently; Hebrew uses ״ ׳ or plain " '.

## 4. Typography differences

- **No uppercase in Hebrew.** Design elements that rely on uppercase + letter-spacing (eyebrows, labels, buttons) need a different treatment: weight, size, colour or a rule. Letter-spacing on Hebrew looks broken; keep it at 0.
- **No real italics in Hebrew.** Most Hebrew fonts have no italic; the browser fakes a slant that looks wrong. Use weight or colour for emphasis. An editorial direction that depends on italics needs rethinking.
- Hebrew letters look smaller than Latin at the same size: Hebrew body text usually needs 1-2px more (17-18px body) and slightly more line height (1.6-1.75).
- Hebrew has no ascenders/descenders like Latin; vertical rhythm and button padding tuned for Latin may look off-centre. Check button labels in captures.
- Line length: Hebrew words are shorter; ~60-75 characters per line still applies.
- Numbers in Hebrew text stay Western digits (0-9).

## 5. Bilingual sites

- Two copies of the content in the data file (`content.he`, `content.en`), never machine translation at runtime. Hebrew copy written (or at least corrected) by the owner.
- A clear language switch in the header, labelled in the target language ("English" / "עברית"), keeping the visitor on the same page.
- Separate URLs per language (`/` and `/en/`, or `/he/` and `/en/`), each prerendered, with `<link rel="alternate" hreflang="he">` / `hreflang="en"` / `x-default` on both, and `og:locale` + `og:locale:alternate`.
- The layout must work in both directions from one stylesheet (logical properties). Capture both.
- Decide what stays in English on the Hebrew page (often tech names, project names, repo links) and keep it consistent.

## 6. Recruiters and audiences

- Israeli tech recruiters often read English portfolios, and international ones only English. For a job seeker in tech, ask whether an English site (with the Hebrew name in the title and metadata) or a bilingual site serves them better. For local clients (track 3) or local public audiences, Hebrew-first usually wins.
- Hebrew name in `<title>`, `og:title` and the JSON-LD `alternateName` helps people searching in Hebrew find an English site.

## 7. Testing checklist

- [ ] `<html lang dir>` correct on every page and language version.
- [ ] Hebrew text renders in the intended font (not a fallback) at every weight used.
- [ ] No uppercase/letter-spacing treatments applied to Hebrew; no fake italics.
- [ ] Directional icons and animations mirrored; logos and media icons not.
- [ ] Every sentence ending in an English word, number, email, phone, range or parenthesis checked visually.
- [ ] Form fields: Hebrew input aligns right; email and phone fields are `dir="ltr"`.
- [ ] Phone and laptop captures in RTL (and in LTR for bilingual sites), checked for clipped or misaligned elements.
- [ ] A native reader looks at it before launch. This catches what no checklist does.
