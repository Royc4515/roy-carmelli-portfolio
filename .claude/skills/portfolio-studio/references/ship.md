# Ship checklist

## Accessibility
- [ ] One `<h1>` (the owner's name), then `<h2>` per section; headings make sense read alone.
- [ ] Landmarks: `header`, `nav`, `main`, `footer`; a skip link to the main content or projects.
- [ ] Text contrast >= 4.5:1 (large text >= 3:1); focus rings and control borders >= 3:1. Check both themes.
- [ ] Every control reachable and usable by keyboard; visible `:focus-visible` everywhere.
- [ ] Tap targets >= 44x44px on phones.
- [ ] Images have meaningful `alt` (or `alt=""` if decorative); icon-only buttons have `aria-label`.
- [ ] `prefers-reduced-motion` respected; no content left invisible.
- [ ] Canvas/WebGL scenes are `aria-hidden` decoration, or have a text equivalent; they have a pause button.
- [ ] `lang` on `<html>`; `lang` and `dir` on any other-language fragment. RTL sites: the checklist in `hebrew-rtl.md` passed.

## Performance
- [ ] First load transfer within budget (a good portfolio fits under ~500KB before optional extras).
- [ ] Images: modern formats (WebP/AVIF), correct sizes, `width`/`height` set, `loading="lazy"` below the fold, the hero image not lazy.
- [ ] Fonts self-hosted, subset, 2-3 files preloaded at most, `font-display: swap`; metrics-matched fallback to avoid layout shift.
- [ ] Heavy parts (3D, game, chat, video) lazy-loaded after content, with a fallback if they fail to load.
- [ ] Layout shift < 0.05; nothing jumps when fonts or images arrive.
- [ ] The real content is in the HTML (static or prerendered), so the first paint isn't blank on a slow phone.

## SEO and sharing
- [ ] `<title>`: "Name - Role" (plus native-script name if relevant).
- [ ] Meta description: one specific sentence.
- [ ] Canonical URL.
- [ ] Open Graph and Twitter tags with a 1200x630 image cut from the real hero (new design = new image file name, since LinkedIn/WhatsApp cache by URL). Test with a link-preview checker.
- [ ] Favicon set (32px, 180px apple-touch, `favicon.ico`) from the owner's photo, avatar or mark, at whole-pixel scales for pixel art.
- [ ] Structured data (JSON-LD), generated from the content file, never hand-written: `Person` (name, jobTitle, sameAs links, alumniOf) and `WebSite`, plus the track's nodes from `tracks.md` (projects, `ImageGallery`/`VisualArtwork`, `ProfessionalService` + `Review`, or `ScholarlyArticle`).
- [ ] Bilingual: `hreflang` alternates on every language version, `og:locale` and `og:locale:alternate`.
- [ ] `robots.txt` and `sitemap.xml`. Optional: `llms.txt` summarising the owner for AI search.
- [ ] Each project with its own page gets its own title, description, OG image and sitemap entry.

## Content and links
- [ ] CV link downloads the current file; file named `First_Last_CV.pdf`.
- [ ] Every external link opens and points at the right thing (repo public? demo up?).
- [ ] Email link works; copy button gives feedback.
- [ ] No placeholder text, no "lorem", no TODOs, no test data visible.
- [ ] Claims re-checked against sources one last time.

## Cross-device
- [ ] Captured at 360, 390, 768, 1280x600, 1280x800, 1440x900, 1920 wide: no horizontal scroll, nothing clipped, name/role/action on the first screen.
- [ ] Landscape phone checked.
- [ ] If possible: a real iPhone (Safari) and a real mid-range Android. Note honestly if not.
- [ ] JavaScript off: content still readable.

## Launch
- [ ] Deployed from the main branch with automatic deploys (Vercel / Netlify / GitHub Pages / Cloudflare Pages).
- [ ] Custom domain if the owner has one; HTTPS.
- [ ] Analytics only if the owner wants it, and privacy-friendly.
- [ ] Final capture of the live URL on phone and laptop, sent to the owner.

## Handover note for the owner
(For an owner who doesn't code: `HOW_TO_EDIT.md` in their language, as described in `non-coder.md`.)

- The live link.
- "To change a project or your bio, edit `<content file>` and push."
- How to replace the CV file.
- What was not tested.
- The design spec location, so the next change (by them or an agent) stays consistent.
