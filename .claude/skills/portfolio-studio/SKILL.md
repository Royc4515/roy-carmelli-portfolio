---
name: portfolio-studio
description: Build a premium, personal portfolio website end to end - taste discovery from real reference sites, 3-4 small working style previews to choose from, honest content, a written design spec, a smooth motion layer, and evidence-based review passes before shipping. Use this whenever someone wants to create, redesign or level up a personal portfolio or personal site - for job seekers (developers, data, product, students), visual creatives (photographers, illustrators, designers, architects), freelancers and studios looking for clients, or researchers and grad applicants - including Hebrew, Arabic or bilingual RTL sites and owners who don't code. Trigger even if they only say "make my portfolio look better", "I want a site like X", "it looks generic", "I need a site for my photography/business" or "help me stand out to recruiters". The point is that the result looks like its owner, not like a template.
---

# Portfolio Studio

A way of working that produces portfolio sites people remember for the right reason: they look like their owner, every claim on them is true, and they feel smooth and finished on a phone and a laptop. It came out of building one such site over many sessions; what made the difference is written down here so it can be repeated for anyone, in any style.

## The ideas everything else rests on

1. **Taste is decided by the owner, from real examples, before any code.** An agent left alone drifts to the average portfolio it has seen most (dark background, gradient headline, glass cards, a glowing blob). The cure is references the owner chose, and previews they react to.
2. **Show, don't ask.** People can't describe a style in words, but they can instantly say "this one, not that one". Build 3-4 small working previews with the owner's real content and let them pick. Mockups and adjectives are not enough; a working page with real motion is.
3. **One signature idea that is about the person.** The memorable part should come from the owner's own material: their field, a hobby, their art, their city, their language, a joke only they would make. A template can't copy that. (In the original site: the owner's pixel-art self became a 3D voxel character on floating islands, under a sky that shows the visitor's real weather and Jewish holidays. Nobody else's portfolio can have that.)
4. **The content is never held hostage by the spectacle.** A visitor who never touches the fun part still gets who this is, what they do, their best work and how to reach them, in seconds. The show is a bonus, never a gate.
5. **Every claim is true.** Numbers, roles and stacks are checked against the source (repo, CV, live product). A sharp-looking site with one inflated claim loses the reader.
6. **"Premium" is details, not adjectives.** Saying "make it premium and smooth" helps a little; specifying motion durations, easings, button states, type scale and spacing rhythm helps a lot. This skill turns the words into numbers.
7. **Judge with evidence, then fix, then judge again.** Screenshots at real viewports, measurements, comparison against references, and an honest critic. Good sites get there in several review passes, not one.

## The workflow

Eight phases. Each ends with something the owner sees. Don't skip the gates marked **Owner picks**: those are where the site becomes theirs. Scale it down for a small job (a refresh of an existing site can start at phase 3 or 6), but don't drop phases 2 and 7 for a new site: they are where most of the quality comes from.

Keep a short `PORTFOLIO_BRIEF.md` (or the project's existing notes file) updated as you go, so decisions survive across sessions and agents.

### Phase 0 - Intake

Goal: know who this is for, what it must make happen, what raw material exists, and which **track** the site belongs to.

Ask in one compact batch (see `references/intake.md` for the full question list and how to read the answers). The essentials:

- Who visits and how long they stay (recruiter skim of 30 seconds? hiring engineer for 5 minutes? clients? academic committee?).
- The one action the page must cause (download CV, email, book a call, try the demo).
- Raw material: CV, project list with repo/demo links, photo or avatar, any art, a few sentences in their own voice.
- Taste: three adjectives for how the site should feel, 2-5 sites they love (any kind, not only portfolios), and one they dislike. Sites they dislike are often more useful than ones they like.
- Personal hooks: field of study, hobbies, origin, things friends know them for. This is the mine for the signature idea.
- Constraints: language and direction (Hebrew/Arabic sites are RTL), hosting, stack preferences, deadline, whether they will maintain it themselves.

Then settle three things and write them at the top of the brief, because they change the rest of the work:

- **Track** (`references/tracks.md`): job seeker, visual creative, freelancer, or researcher. The track decides the first screen, how a piece of work is shown, the section order and the review personas. Hybrids borrow single elements from a second track.
- **Language and direction**: for any Hebrew, Arabic or bilingual site, read `references/hebrew-rtl.md` before choosing fonts. Most fashionable Latin fonts have no Hebrew or Arabic glyphs, and uppercase/italic-based designs don't carry over.
- **Who maintains it**: if the owner doesn't code, read `references/non-coder.md` now and pick the maintenance level before choosing a stack, because it constrains the build.

If they have no references yet, that's normal. Phase 1 fixes it.

### Phase 1 - Taste research

Goal: a mood board of 6-10 real references, each with a note on exactly what to take from it.

- Look at two kinds of source (details and a list in `references/inspiration.md`):
  - **Galleries for mood and ideas** (Dribbble, Awwwards, Godly, Land-book, Lapa Ninja, One Page Love, Minimal Gallery, SiteInspire). Dribbble shots are often unbuildable fantasies, so treat them as mood, not spec.
  - **Live sites for behaviour** (real portfolios and product sites you can load). These show how a layout scrolls, how motion feels, and how it collapses on a phone, which a still shot never does.
- If you can browse, load the live references in a headless browser and capture them (`scripts/capture.cjs` does screenshots plus first-screen measurements). If you can't, ask the owner to paste 4-5 links and describe what they like in each.
- For each reference write one line: "Take: <the concrete thing>" (e.g. "Take: hairline separators and right-aligned dates; Ignore: the 10 type sizes"). A reference without a "take" is noise.
- Identify where the owner's taste sits among the style families in `references/style-archetypes.md`. Usually two families mix (e.g. editorial type + one playful illustrated element).

Show the board to the owner (an HTML page with thumbnails and the take-lines works well). Ask what resonates and what doesn't.

### Phase 2 - Directions (Owner picks)

Goal: 3-4 small working previews, deliberately different, with the owner's real name, role and one or two real projects. The owner picks one, or a mix.

Read `references/directions.md` before building them. In short:

- Each preview is one self-contained HTML file: the first screen (shaped by the track), one piece of work shown the way the track needs it (project card, image series, case study or publication list), a primary and secondary button with full states, and the one motion moment that defines the direction. Real content, no lorem ipsum. For an RTL site, the previews are RTL from the first line, in Hebrew-capable fonts.
- Make them differ on at least three axes: ground (light / dark / paper), type voice (serif / grotesk / mono / display), layout (single column / grid / scene), motion personality (still / snappy / fluid / physical), imagery (photo / illustration / 3D / type only).
- Always include: one **safe** direction (could ship tomorrow, nothing to object to), one **bold** direction (pushes the owner's stated taste further than they asked), and one **signature** direction built around the personal hook. A fourth can follow the owner's favourite reference closely.
- Put them on one board (`assets/direction-board.html`), captured at phone and laptop size, and give a two-line honest note per direction: what it does well, what it costs.

How to read the reaction:

- **"They're all nice"** means they are generic. Do a second round with the opposite brief: spectacle first, built from the owner's personal material, still a complete page underneath. In the original project the first four directions were judged "competent and unremarkable"; the second round produced the design that shipped.
- **"I like the top of A and the colours of C"** is a good answer. Merge, and show the merge once more before moving on.
- **Silence or "whatever you think"**: give a clear recommendation with reasons, then confirm.

### Phase 3 - Content

Goal: every word on the site, true, specific and in the owner's voice, stored in one data file.

Read `references/content.md`. The core rules:

- All copy lives in one structured data file (e.g. `src/data/profile.ts` or `content.json`), never scattered through components. It makes edits trivial and keeps the site, the SEO output and any AI chat telling one story.
- Each piece of work gets what its track needs (`references/tracks.md`): for a job seeker, a one-sentence "<Name> is a <what> for <whom>, built with <stack>", the role in plain words and a real outcome; for a visual creative, a short caption (client, year, medium, role); for a freelancer, the client's problem, what was done, the result and a quote; for a researcher, the citation with links.
- Check every number and claim against its source. If a claim can't be backed, cut it or soften it to what is true. Never invent metrics to make a card look better.
- Write with the owner, not for them. Draft, then ask them to correct anything that doesn't sound like them. Their exact phrasing for their own role beats any polished rewrite.
- 3-5 strong projects beat 12 average ones. Put the rest in a compact "more work" list.
- **Missing work must not make the page empty.** When the owner hasn't sent images or screenshots yet (common for visual creatives), the page still has to show what they do and feel like their field. Carry it in the frame: the palette, shapes, textures and motifs of their medium (paper and ink for an illustrator, plan lines for an architect, grain for a film photographer). The first screen's centrepiece is never an empty box. Use a few large, designed placeholders (labelled with what goes there) rather than a grid of identical striped boxes. If you draw stand-in art, label it on the art itself as a stand-in and never ship it as the owner's work. A blind test showed the cost: an honest page built mostly of empty boxes lost to a page that evoked the owner's craft.
- **Placeholders are part of the design, not hazard tape.** Mark them in the site's own type system (the mono or caption style, a consistent "[draft]" or "[to fill]" treatment), clear enough that the owner can't miss them and that nothing fake looks real, but never in a colour or box that fights the page. Keep the full list in the handover notes so nothing ships by accident. In a blind test, a wild page covered in bright yellow dashed tags read as an unfinished draft next to one whose brackets sat quietly inside its own typography.
- **Draft copy with a voice.** Where the owner gave only facts, write the lines around them in a voice that fits them (a headline per project that says what it feels like, not only what it is), and mark them as drafts for the owner to approve. Flat, descriptive filler is as costly as an empty box. The voice never adds facts: no dates, numbers, clients or availability the owner didn't give.

### Phase 4 - Design spec

Goal: a short written design system so every later step, session and agent stays consistent.

Use `references/design-spec-template.md`. It holds:

- A one-sentence direction ("The title screen of a lovingly made indie RPG..." / "A quiet printed monograph with one red accent...") and 3-5 principles that settle arguments later.
- Tokens: semantic colours (with measured contrast), a type scale with real sizes per breakpoint, a spacing scale, radii, shadows, and **motion tokens** (durations and easings with named roles).
- Components with all their states, and the quality bar (viewports, accessibility, performance budgets).

If the spec and the code disagree later, fix the spec first, in the same change.

### Phase 5 - Build

Goal: the real site, built in small steps, each one checked visually.

- Stack: use what the owner can maintain. Absent a preference, a static-first setup is the safe default (Vite + React or Astro, or plain HTML/CSS for a small site), deployed on Vercel, Netlify or GitHub Pages. Prerender or statically render the content so crawlers, link previews and no-JS readers get the real page. For an owner who doesn't code, follow the level chosen from `references/non-coder.md` (often plain HTML + one content file, or a Git-based CMS) and write `HOW_TO_EDIT.md` in their language.
- RTL sites: logical CSS properties from the first line (`margin-inline-start`, not `margin-left`), so mirroring is free; see `references/hebrew-rtl.md`.
- Build in this order: tokens and fonts -> primitives (button, card, link, section header) -> first screen -> projects -> about/skills/CV -> contact/footer -> the signature element -> mobile pass. Each step: screenshot at phone and laptop size, compare with the chosen preview, then continue.
- **Experience-led owners invert that order.** When the interaction is the work (creative developers, motion designers, 3D artists) or the owner asked for something wild, the experience is the page's structure, not a feature added to a standard one. Design the journey first (how the visitor moves through it, what each project turns into on screen, how sections hand over to each other), build it first, and fit the content into it. The track's section order lists what must be findable, not the layout. A standard hero-cards-about-contact skeleton with a canvas behind it reads as "wanted to be cool, stuck in a template": a blind test lost exactly this way. The rule that content works without the show still holds, through a fallback (reduced motion, no WebGL, a plain index of projects), not by making the show an add-on.
- Mobile first in practice, not in theory: most portfolio visits come from a phone opened from a LinkedIn or WhatsApp link. Phones get a layout that reorganises, not a shrunk desktop.
- Keep the signature element isolated (lazy-loaded, with a still fallback), so the content works and loads fast without it.

### Phase 6 - Motion and the "premium" layer

Goal: the site feels smooth, alive and finished, without feeling busy.

Read `references/motion-and-polish.md` and apply it. Highlights:

- One motion system: 3-5 durations and 2-3 easings, each with a named role, used everywhere. Inconsistent timing is what makes motion feel cheap.
- Every interactive thing has a hover, a press and a focus state. Buttons respond within 100 ms.
- Entrances are short, small and once. Content is visible by default and only animated when JavaScript and IntersectionObserver are there; under `prefers-reduced-motion` it is simply there.
- Animate `transform` and `opacity` only. No layout thrash, no scroll-jacking, no 3-second intro loader.
- One "wow" moment is enough for most owners: the signature element. Everything else supports it quietly. The exception is the experience-led owner (see Phase 5): there the whole page is the demo, and each project can get its own interaction, held together by one visual system.

When the owner says "make it more premium", go to the checklist in that file rather than adding effects.

### Phase 7 - Review passes

Goal: find what is actually wrong, with evidence, and fix it. Expect 2-4 passes.

Read `references/review.md`. Each pass:

1. Build for production and serve it. Capture with `node scripts/capture.cjs <url> --out <dir>` (phone 390x844, tablet 768x1024, laptop 1280x800 and 1440x900, plus a short laptop 1280x600 for a 150%-zoom Windows screen). It saves screenshots and `metrics.json`: words, type styles and controls on the first screen, page height, horizontal overflow, tap targets under 44 px, low-contrast text.
2. Look at every screenshot. Write a frozen first impression before reading any code: what is this, whose is it, what does it want me to do.
3. Score against the rubric and compare pairwise with 2-3 of the phase-1 references. "Premium" is a relative judgement; make it against something real.
4. Walk it as the personas of the owner's track (`references/tracks.md`; for a job seeker: a 30-second recruiter on a laptop, a recruiter on a phone, a hiring engineer), plus a keyboard or screen-reader user. RTL sites: also go through the testing checklist in `references/hebrew-rtl.md`.
5. Try to refute each serious finding before reporting it. Drop what doesn't survive.
6. Fix in priority order, then capture again and show before/after.

If subagents are available, a fresh reviewer with only the brief and the URL (not your reasoning) gives a less anchored critique.

### Phase 8 - Ship

Goal: live, fast, found, and shareable.

Run the checklist in `references/ship.md`: real `<title>` and description, Open Graph image (1200x630, cut from the real hero; a new design gets a new file name because social apps cache by URL), favicon from the owner's photo or mark, structured data (Person, and each project), sitemap, a CV link that works, analytics only if the owner wants it, and a final capture of the live URL on a phone.

Hand over with: the live link, how to edit content (the one data file, or `HOW_TO_EDIT.md` for a non-coder, in their language), how to redeploy, and what was not tested (real devices, Safari, screen readers).

## Working with the owner

- Show something every phase. A picture of progress keeps the owner steering, and early steering is cheap.
- Report honestly. If a direction they love has a real cost (slow on phones, hard for the real visitor to use), say so plainly, with the evidence, and offer the fix. Don't cheerlead.
- Use their words. When they say "it feels generic" or "too much", write that down in the brief and design against it.
- Don't overwrite their identity with your taste. If their taste is maximalist or playful, make it the best maximalist or playful site, not a minimal one with a toy in it.

## Files in this skill

- `references/intake.md` - intake questions and how to read the answers.
- `references/tracks.md` - job seeker, visual creative, freelancer, researcher: first screen, how work is shown, section order, personas, pitfalls.
- `references/hebrew-rtl.md` - Hebrew/Arabic fonts, direction, mixed text, typography differences, bilingual sites, RTL testing.
- `references/non-coder.md` - maintenance levels for owners who don't code, CMS and builder options, the `HOW_TO_EDIT.md` handover.
- `references/inspiration.md` - where to find references and how to extract a "take" from each.
- `references/style-archetypes.md` - twelve style families: what they say about the owner, type and colour starters, who they fit, how they fail.
- `references/directions.md` - how to build and present the 3-4 previews, and the second-round brief.
- `references/content.md` - content model, project card anatomy, claim checking, voice.
- `references/design-spec-template.md` - the spec skeleton to fill in.
- `references/motion-and-polish.md` - motion tokens, interaction states, the premium checklist.
- `references/generic-ai-look.md` - the patterns that make a site read as AI-made or template-made, and what to do instead.
- `references/review.md` - critique rubric with anchors, personas, measurement, self-refutation.
- `references/ship.md` - accessibility, performance, SEO and launch checklist.
- `scripts/capture.cjs` - Playwright screenshots at standard viewports plus first-screen metrics (and, for RTL pages, `lang`/`dir` and fonts missing Hebrew or Arabic glyphs).
- `assets/direction-board.html` - a page that shows the direction previews side by side, at phone and laptop size.
