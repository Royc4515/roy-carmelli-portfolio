# Style archetypes

Twelve families that cover most strong portfolios. Real sites mix two (a base family plus an accent from another). Use this to name where the owner's taste sits, to make the phase-2 previews genuinely different, and to know each family's failure mode before you hit it.

Fonts listed are free (Google Fonts or Fontsource) and are starting points, not rules. Self-host them. **They are Latin fonts:** for a Hebrew or Arabic site, swap them for the Hebrew-capable faces in `hebrew-rtl.md` (and note that families built on uppercase labels or italics need a different emphasis in Hebrew).

---

### 1. Editorial / monograph
- **Says:** thoughtful, literate, confident enough to be quiet.
- **Looks like:** large serif name, generous margins, one column, hairlines instead of boxes, italic as the only accent, one accent colour (brick red, ink blue, forest green) on warm off-white.
- **Type:** Newsreader, Fraunces, Instrument Serif or EB Garamond for display; Inter or Source Sans for labels.
- **Motion:** almost none; slow fades, a View Transition from list to case study.
- **Fits:** writers, researchers, designers, PMs, anyone with strong long-form case studies.
- **Fails when:** it becomes anonymous ("could be anyone"). Fix with one personal element (a drawing, a photo treatment, a signature).

### 2. Swiss / grid
- **Says:** precise, systematic, rational.
- **Looks like:** strict 12-column grid, big grotesk type, flush-left, numbered sections, black/white plus one primary colour.
- **Type:** Inter Tight, Neue Haas-like grotesks (Geist, Manrope, Archivo).
- **Motion:** snappy, linear-feeling, masks and wipes aligned to the grid.
- **Fits:** engineers, designers, architects.
- **Fails when:** cold and corporate. Fix with an unexpected colour or a tactile hover.

### 3. Product / tool polish
- **Says:** I build real things to a professional standard.
- **Looks like:** near-black or clean white ground, bordered cards, real product screenshots bleeding off cards, small mono labels, command palette, keyboard hints.
- **Type:** Geist + Geist Mono, Inter + JetBrains Mono.
- **Motion:** short (150-250 ms), precise, subtle depth.
- **Fits:** full-stack and front-end engineers with strong shipped products.
- **Fails when:** it's the most common look of the decade (dark bento + glow). Needs a signature element or real screenshots to escape it.

### 4. Terminal / console
- **Says:** technical, playful in a nerdy way.
- **Looks like:** monospace everything, prompt lines, ASCII art, typed commands, green or amber on dark.
- **Type:** JetBrains Mono, IBM Plex Mono, Berkeley-like monos.
- **Motion:** typing, cursor blink (once, not forever), instant state changes.
- **Fits:** backend, security, systems, DevOps.
- **Fails when:** readability suffers and recruiters can't skim. Keep a normal readable layer (the hero can be a terminal; the projects should be readable cards).

### 5. Brutalist / raw
- **Says:** opinionated, unafraid, internet-native.
- **Looks like:** default-ish system fonts or huge display type, visible borders, clashing colours, raw HTML energy, deliberate "wrongness".
- **Type:** system-ui, Space Grotesk, Archivo Black, Times at huge sizes.
- **Motion:** abrupt, no easing, or none.
- **Fits:** designers, creative coders, artists, people whose taste is genuinely this.
- **Fails when:** the owner isn't actually like this, or when "raw" becomes unusable. Brutalist still needs perfect hierarchy.

### 6. Playful / illustrated
- **Says:** warm, human, creative, fun to work with.
- **Looks like:** hand-drawn or custom illustration, a mascot or avatar, rounded shapes, soft bright palette, stickers, doodles.
- **Type:** Bricolage Grotesque, Recoleta-like soft serifs, Nunito, a handwriting accent.
- **Motion:** springy, bouncy (overshoot easing), characters that react.
- **Fits:** front-end, design, education, anyone with a strong personal drawing or avatar.
- **Fails when:** it looks childish for the target role. Balance with crisp, serious project cards.

### 7. Game world / pixel / retro
- **Says:** I love what I make, and I can build a whole system.
- **Looks like:** pixel art at integer scales, a world or level, HUD-like labels, menus as panels, a playable element.
- **Type:** Press Start 2P or Silkscreen for short labels only, a crisp sans (IBM Plex Sans) for sentences.
- **Motion:** stepped (`steps(n)`) sprite motion for the world, smooth UI motion for state.
- **Fits:** game devs, front-end engineers with art skills, anyone with a strong nostalgic hook.
- **Fails when:** the game gates the content, or the pixel font is used for paragraphs. "Pixel for flavour, crisp for reading."

### 8. 3D / WebGL showpiece
- **Says:** technically ambitious, creative coder.
- **Looks like:** a real-time scene (particles, voxels, shaders, a 3D object) as the hero or the whole background, with readable panels over it.
- **Tech:** raw WebGL2 or three.js / OGL; always a still or CSS fallback, quality steps down when frames are slow, pause button.
- **Motion:** scroll-scrubbed scene changes, pointer reactions.
- **Fits:** graphics, creative coding, game devs; anyone whose personal hook can become a 3D world.
- **Fails when:** heavy on phones, unreadable panels, or a generic glowing blob that says nothing about the owner. The scene must be *about* them.

### 9. Kinetic typography
- **Says:** design-literate, bold, rhythmic.
- **Looks like:** type as the image: huge words that move, split, mask, marquee or react to scroll.
- **Type:** variable fonts with weight/width axes (Roboto Flex, Anybody, Bricolage).
- **Motion:** the main event; must be smooth and respect reduced motion.
- **Fits:** designers, motion designers, front-end.
- **Fails when:** motion becomes the only content, or performance drops on phones.

### 10. Scrapbook / maximalist / collage
- **Says:** curious, rich inner world, many interests.
- **Looks like:** layered photos, notes, tape, mixed fonts, objects you can drag, a desk or wall metaphor.
- **Motion:** physics (drag, throw, settle), playful hovers.
- **Fits:** multidisciplinary people, artists, people with many hobbies that matter to the story.
- **Fails when:** a recruiter can't find the projects. Always provide a plain index.

### 11. Retro OS / desktop
- **Says:** nostalgic, witty, technical.
- **Looks like:** windows, icons, a dock or start menu; projects as apps or files.
- **Motion:** window open/close, drag.
- **Fits:** engineers with humour; game devs.
- **Fails when:** it becomes a puzzle. Phones need a different, simple layout.

### 12. Soft minimal / calm
- **Says:** clear, kind, mature, focused.
- **Looks like:** lots of space, soft neutral palette, one gentle accent, rounded but not bubbly, a good portrait.
- **Type:** Inter, Satoshi-like geometrics, General Sans, Manrope.
- **Motion:** gentle fades and lifts, nothing surprising.
- **Fits:** PMs, UX researchers, data people, anyone who wants to read as trustworthy.
- **Fails when:** forgettable. Needs one strong signature image or interaction.

---

## Mixing

A strong recipe is **one calm base + one personal signature**:
- Editorial base + an illustrated self-portrait that reacts to the cursor.
- Product-polish base + a small playable demo of the owner's best project.
- Soft minimal base + a 3D object from the owner's field (a brain, a building, a guitar).
- Game-world base made readable with product-polish cards.

## Matching signals to families

| Signal from intake | Lean towards |
|---|---|
| Words like calm, clean, mature | 1, 2, 12 |
| Words like bold, loud, different | 5, 9, 10 |
| Words like fun, warm, playful | 6, 7, 11 |
| Words like technical, sharp, pro | 2, 3, 4 |
| Strong personal art or avatar | 6, 7, 8 |
| Strong shipped products with screenshots | 3, 1 |
| Long case studies / research | 1, 12 |
| Graphics or game skills to show off | 8, 7 |
| Conservative target employers (banks, enterprise) | Calm base, keep the signature optional |
