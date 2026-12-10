# Design spec template

Copy into the project as `docs/DESIGN_SPEC.md` (or similar) and fill it in after the owner picks a direction. Keep it short enough to read in five minutes; it is the reference for every later change. If code and spec disagree, the spec wins; if the spec is wrong, change it first, in the same commit.

```markdown
# <Owner> portfolio - design spec

## 0. Direction

> <One sentence that a stranger could design from. Concrete nouns, a feeling, a reference world.>
> e.g. "The title screen of a lovingly made indie RPG: a warm forest world where every panel is a
> precise game menu, and the recruiter is always one press away from projects, CV and contact."
> e.g. "A quiet printed monograph: one serif, one red accent, wide margins, and the work speaks."

Principles (3-5; each settles a future argument):
1. <e.g. "Pixel for flavour, crisp for reading.">
2. <e.g. "The show is a bonus, never a gate.">
3. <e.g. "The fast path is always open: CV and contact are one click from anywhere.">
4. <e.g. "Every press feels physical.">

Not this: <the owner's rejected style, in their words>

## 1. Decisions

| Topic | Decision |
|---|---|
| Fonts | Display: <font>. Body: <font>. Mono/labels: <font>. Nothing else. |
| Themes | <light only / dark only / both, chosen how, stored where> |
| Nav | <items, order, primary action> |
| Projects | <main: ids in order; side: ids> |
| Signature element | <what, where, fallback> |
| Contact | <mailto + copy button / form + service> |
| Icons | <one set; no emoji in UI> |

## 2. Tokens

### Colour (semantic names only in components; no raw hex outside this table)
| Token | Light | Dark | Role | Contrast |
|---|---|---|---|---|
| bg | | | page ground | |
| surface | | | cards, panels | |
| fg | | | main text | x:1 on bg |
| fg-muted | | | secondary text | >= 4.5:1 |
| accent | | | one accent: actions, focus, highlights | |
| on-accent | | | text on accent | >= 4.5:1 |
| border | | | hairlines and frames | >= 3:1 if it marks a control |
| focus | | | focus ring | >= 3:1 |

### Type scale
| Style | Font | Phone size/line | Desktop size/line | Weight | Use |
|---|---|---|---|---|---|
| display | | | | | name (H1) |
| h2 | | | | | section titles |
| h3 | | | | | card titles |
| body-l | | 17/27 | 18/28 | | hero pitch |
| body | | 16/26 | 16-18/26-28 | | paragraphs, max ~68ch |
| small | | 14/22 | 14/22 | | meta, captions (floor) |
| label | | 12-13 | 12-13 | | eyebrows, chips (floor 12px) |

Rules: at most ~6 type styles on any one screen. Display sizes step at breakpoints or use one clamp() per style.

### Spacing
Base unit 4px. Scale: 4 8 12 16 24 32 48 64 96 128. Section padding: <phone> / <desktop>. Max content width: <e.g. 72rem>.

### Shape and depth
Radius: <e.g. 0 / 4 / 12 / 999>. Borders: <width, colour token>. Shadows: <none / one soft / hard pixel>.

### Motion
| Token | Value | Use |
|---|---|---|
| dur-instant | 80-100ms | press feedback |
| dur-fast | 150ms | hover, focus, small state |
| dur-base | 220-260ms | panels, menus, reveals |
| dur-slow | 400-600ms | scene and page transitions |
| ease-out | cubic-bezier(.2,.8,.2,1) | UI default (enter) |
| ease-in-out | cubic-bezier(.65,0,.35,1) | moves between two states |
| ease-spring | cubic-bezier(.34,1.56,.64,1) or a spring | playful pops only |

Reduced motion: <what stops, what stays>.

## 3. Components
For each: purpose, anatomy, states (default, hover, press, focus-visible, disabled, loading), sizes, phone behaviour.
- Button (primary / secondary / ghost)
- Link
- Project card (+ how it opens)
- Section header
- Chip
- Nav (desktop and phone)
- Toast (copy email)
- <signature element>

## 4. Sections
Order and content of each section, what is on the first screen at phone and laptop size.

## 5. Quality bar
- Viewports checked: 360x740, 390x844, 768x1024, 1280x600 (150% zoom laptop), 1280x800, 1440x900, 1920x1080.
  Name, role and primary action fit the first screen on all of them.
- Accessibility: WCAG 2.2 AA contrast; visible focus; one H1; landmarks; tap targets >= 44px; works by keyboard; reduced motion respected.
- Performance: first load <= <budget, e.g. 500KB> transferred; initial JS <= <e.g. 120KB gzip>; images sized and lazy below the fold; CLS < 0.05; LCP < 2.5s on 4G.
- No horizontal scroll at 360px.
- Content readable with JavaScript off (prerendered).
```
