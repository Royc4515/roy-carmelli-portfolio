# Review passes

Models reviewing designs have three known weaknesses: from screenshots alone they miss most interaction problems; they invent problems that aren't there; and they drift to the middle of any scale and agree with whoever asks. This process counters each one: drive the real page, require evidence, score against anchors, compare against real references, and try to refute every serious finding.

## Setup

- Review a production build, served (e.g. `npm run build && npx vite preview`), or the live URL. Dev servers hide real loading behaviour.
- Capture: `node scripts/capture.cjs <url> --out review/pass-1` (add `--reduced-motion` for a second run, `--video` for recordings of the arrival and a scroll through the page).
- Look at every screenshot you cite. A capture you didn't look at is not evidence.

## 1. Brief (5 lines, before looking)

Copy the top lines from `PORTFOLIO_BRIEF.md`: track, language, visitor, action, feel, impression, not this. Judge against them, not against your own taste.

## 2. Frozen first impression

Open only the first-screen captures (laptop and phone). Write, and don't edit later:
- What is this site and whose is it?
- What does it want me to do?
- Three adjectives for the person behind it.
- First thing my eye landed on; second thing.
- One sentence a busy visitor would say out loud.

If the answers don't match the brief, that's the most important finding of the review.

## 3. Measure

From `metrics.json` (per viewport): first-screen words, type styles, interactive elements, page height, horizontal overflow, small tap targets, low-contrast text. Useful reference ranges for a portfolio first screen on a laptop:

| Metric | Calm | Busy |
|---|---|---|
| Words | 30-80 | 150+ |
| Type styles | 4-6 | 9+ |
| Interactive elements | 5-9 | 13+ |

Low-contrast hits are computed from the rendered colours and are usually real, but check each against its screenshot first: text caught mid-animation, or deliberately dimmed until scrolled to (a word-by-word reveal), is reported too. Text over images or gradients can't be computed and is counted separately as unknown; check those by eye.

The type-style and control counts are context, not rules: a dense developer-tool look can be right. But the numbers turn "it feels busy" into something you can fix and re-measure.

## 4. Score the rubric

Score 1-5 with these anchors, each with evidence (screenshot name, selector or number):
- 1: broken, actively harms the visitor.
- 2: amateur; a non-designer would notice.
- 3: competent and unremarkable.
- 4: clearly intentional and well made; a designer would approve with notes.
- 5: among the best of its kind; little to change.

A 4 or 5 needs a named reason it beats a reference. Don't give 3 by default; get more evidence instead.

Dimensions:
1. Concept and tone fit (for this visitor and goal). First test, before reading a word: from the first screen with the text blurred, could a stranger guess the owner's profession? An architect's page should feel like architecture, an illustrator's like a picture book. If not, score 2 at most, however clean it is.
2. Visual hierarchy (most important = most prominent, at every scroll position)
3. Typography
4. Colour (both themes designed, not inverted)
5. Layout, spacing, rhythm
6. Restraint (list what could be removed with no loss)
7. Consistency (like things look and behave alike)
8. Imagery (sharp, cohesive, not generated-looking)
9. Motion and feedback (judge from recordings, not stills)
10. Content (specific, credible, clear next step, claims backed)
11. Usability (try it: nav, links, menu, details, the signature element)
12. Responsive (reorganises, not just shrinks)
13. Accessibility (contrast, focus, names, keyboard, targets, reduced motion)
14. Craft (alignment, sharpness, clipping, loading and empty states)
15. Distinctiveness (remembered tomorrow, for the right reason)

## 5. Compare with references

Take 2-3 references from the mood board. For dimensions 1-9 and 15, compare pairwise and name a winner with the concrete difference ("reference uses 4 type styles on the first screen, the site uses 8"). "Premium" verdicts come from here, not from absolute scores.

## 6. Personas

Use the personas of the owner's track from `tracks.md`, plus the accessibility and slow-connection ones below. For RTL pages, also run the checklist at the end of `hebrew-rtl.md`. The track-1 set, as an example of how concrete each walk should be:
- **Recruiter, laptop, 30 seconds:** can they say name, role, availability and find the CV and contact?
- **Recruiter on a phone, from a LinkedIn link:** first screen, scroll to projects, open the CV, tap email.
- **Hiring engineer, 5 minutes:** open the best project, find role and stack, follow the repo link.
- **Keyboard / screen reader:** tab order, visible focus, skip link, headings make sense read alone.
- **Slow connection / small laptop:** what shows at 1s, 3s, 6s on slow 3G; a 1280x600 window (150% zoom).

## 7. Refute before reporting

For every Must fix or Should fix finding and every score of 1, 2, 4 or 5:
- Re-open the evidence; is it really there?
- What would a competent designer say in its defence? If that holds, downgrade or drop it, and list it under "Considered and dropped".
- Is it an artefact of the headless browser, the local build, or a missing environment variable?

## 8. Report

```
1. Verdict (3 sentences max, no hedging)
2. Brief used
3. First impression (frozen)
4. Scorecard (15 lines)
5. Reference comparison table
6. Measured facts
7. Findings: Must fix / Should fix / Could improve
   each: what, where, evidence, tag (Measured / Observed / Opinion), why it matters to this visitor, fix, effort (S/M/L)
8. Cut list (what to remove, fastest gain first)
9. What to keep (what a redesign must not lose)
10. Considered and dropped
11. Not tested
```

Show it to the owner with before/after captures once the fixes are in. Typical sites need 2-4 passes; stop when a pass finds no Must fix and the owner is happy.

## Using a fresh reviewer

If you can start a subagent or a new session, give it only the brief, the URL (or captures) and this file. A reviewer that didn't build the site is less anchored. Ask it for the report, not for fixes, and verify its findings yourself before acting on them.
