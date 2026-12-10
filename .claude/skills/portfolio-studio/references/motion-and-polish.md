# Motion and the premium layer

"Premium", "smooth" and "high quality" are real goals, but as words they produce generic effects. This file turns them into decisions. Apply it after the layout is right; motion can't save a weak layout.

## What makes a site feel premium

In rough order of impact:

1. **Restraint, measured against the direction.** Fewer type sizes, fewer boxes, more space, and nothing on the page without a job. Most "cheap" feelings come from too many things competing. Restraint is not the same as minimal: a children's illustrator, a playful or a maximal direction is restrained when its many colours each have a role and repeat consistently, not when it is cut down to beige and one accent. A restrained page that no longer says what the owner does has failed.
2. **Consistency.** The same radius, the same hover, the same timing everywhere. One-offs read as unfinished.
3. **Responsive feedback.** Everything you can press reacts within 100 ms, visibly but not loudly.
4. **Real imagery.** Sharp, well-cropped screenshots or art at the right resolution. One blurry image undoes a page.
5. **Typography details.** Balanced headlines (`text-wrap: balance`), no orphans in key lines (`text-wrap: pretty`), real quotes and apostrophes, tabular numbers in stats, tuned letter-spacing on large and uppercase type.
6. **Motion with purpose.** Motion that explains (where did this panel come from?) or rewards (a satisfying press), never motion for its own sake.
7. **No rough edges.** No layout shift on load, no flash of unstyled fonts, no element clipped at 360px, no hover styles stuck on touch, no focus ring missing.

## The motion system

Define once (tokens in the spec), use everywhere:

```css
:root {
  --dur-instant: 90ms;   /* press */
  --dur-fast: 150ms;     /* hover, focus, colour */
  --dur-base: 240ms;     /* menus, panels, reveals */
  --dur-slow: 500ms;     /* scene / page transitions */
  --ease-out: cubic-bezier(.2, .8, .2, 1);      /* things arriving */
  --ease-in-out: cubic-bezier(.65, 0, .35, 1);  /* things moving between places */
  --ease-spring: cubic-bezier(.34, 1.56, .64, 1); /* playful pops only */
}
```

Rules:
- Things entering use ease-out; things leaving are faster than things entering (about 70% of the time).
- Animate `transform` and `opacity` (and `filter`, sparingly). Never `width`, `height`, `top`, `left` for motion.
- Distances are small: reveals move 8-24px, not 100px.
- Stagger lists by 40-70ms, at most 4-6 items, then show the rest at once.
- Pick one motion personality per site and stay in it: snappy (short, ease-out, no overshoot), fluid (longer, in-out), springy (overshoot, for playful sites), stepped (`steps(n)`, for pixel/retro worlds).

## Interaction states

Every interactive element gets all of these:

| State | Typical treatment |
|---|---|
| Hover (pointer devices only) | Colour shift, 1-2px lift, underline grows, arrow nudges 2-4px. Inside `@media (hover: hover)` so phones don't get stuck hover. |
| Press (`:active`) | Scale 0.97-0.98 or 1-2px down, `--dur-instant`. This is what makes buttons feel physical. |
| Focus (`:focus-visible`) | A clear ring (2-3px, offset 2px, accent or focus colour, >= 3:1 contrast). Never `outline: none` without a replacement. |
| Disabled / loading | Reduced contrast plus a reason; loading shows a spinner or progress inside the button without changing its size. |

Project cards: the whole card is the link target (one `<a>` with the title, not nested links); hover lifts the card and slightly zooms or shifts the image inside its frame (`overflow: hidden`), 240ms ease-out.

## Patterns worth using

- **Scroll reveals, done safely.** Content is visible by default in the HTML/CSS. JavaScript adds a "pending" class only when IntersectionObserver exists and reduced motion is off, then removes it on intersect (`threshold: 0`, so short items at the bottom edge still appear). Without JS, during prerender, or under reduced motion, nothing is ever hidden.
- **View Transitions** for list-to-detail (a project card opening into its case study) and theme switches. Supported across modern browsers; fall back to an instant change.
- **Scroll-driven animations** (`animation-timeline: view()`) for progress bars and parallax-lite, inside `@supports`.
- **Magnetic or tilting cards** only on pointer devices and only on the hero or signature element; keep the effect under ~6 degrees / 8px.
- **Cursor reactions** (a custom cursor, a hover label) only if they fit the direction, and never hide the native cursor on text.
- **Micro-copy feedback:** "Copied" toast after copying the email; the CV button shows the file size and date.
- **Sound** only on user action, muted by default or with a clear mute toggle, synthesised or tiny.

## Patterns to avoid

- Full-screen intro loaders and "enter site" gates.
- Scroll-jacking (taking over the wheel to move between slides). Smooth-scroll libraries change native scrolling; prefer native scroll with `scroll-behavior: smooth` for anchor links only.
- Everything fading in on every scroll, every time. Reveals happen once.
- Infinite marquees and blinking cursors that never stop.
- Parallax on text.
- Motion that delays reading: the name, role and actions are on screen immediately.

## Reduced motion

Under `prefers-reduced-motion: reduce`: no reveals (just visible), no parallax, no autoplaying scenes (show a still frame), transitions become instant or a simple fade. User-started things (a game, a video) stay available. Test it: emulate reduced motion in the capture and check nothing is left invisible.

## Performance of motion

- Canvas/WebGL scenes: pause when off-screen (IntersectionObserver) and when the tab is hidden; cap device pixel ratio (1.5-2); step quality down if frames are slow; provide a pause button.
- Lazy-load heavy motion code after the content renders.
- Test scrolling on a mid-range phone if at all possible; a headless browser renders WebGL in software and can't tell you real frame rates.

## When the owner says "make it more premium"

Before adding anything, go through this list and fix what's missing:

- [ ] Are there more than ~6 type styles on the first screen? Cut.
- [ ] Colours competing without a role? Give each one a job (actions, sections, a character) or cut it. A quiet direction gets one accent; a playful or maximal one keeps the palette of the owner's world. Never cut a direction's character to pass this list.
- [ ] Spacing on a scale, sections with consistent vertical rhythm?
- [ ] All buttons and cards have hover, press and focus states, using the same timing?
- [ ] Images sharp, consistent aspect ratios, consistent treatment (radius, border, shadow)?
- [ ] Headlines balanced, no single-word last lines in the hero?
- [ ] No layout shift when fonts and images load?
- [ ] The phone version reorganised (not just shrunk), tap targets >= 44px?
- [ ] One signature moment, and everything else quiet?

Only after that, add one motion detail at a time and check each in a recording.
