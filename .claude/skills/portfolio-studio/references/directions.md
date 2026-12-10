# Directions: the 3-4 previews

This is the phase that decides whether the site will be remembered. Spend real effort here; it is far cheaper to change direction now than after the build.

## What one preview is

A single self-contained HTML file (inline CSS and JS, fonts from a CDN or system stack is fine at this stage), about one screen and a half:

1. **The first screen** at laptop and phone size, shaped by the track (`tracks.md`): for a job seeker name, role, pitch, availability and CV; for a visual creative the work itself first; for a freelancer the client's problem, one proof and the booking button; for a researcher the research focus and links.
2. **One real piece of work**, shown the way the track needs it (project card, image series, case study, publication entry), with its hover/focus state and, if the direction uses it, how it opens.
3. **Buttons** with hover, press and focus states.
4. **The defining motion moment**: the one thing that makes this direction feel like itself (a type reveal, a card tilt, a scene, a cursor reaction, a page transition).
5. A plain **direction label** in a corner: letter, name, one-line concept. Mark it as review chrome so measurements skip it (`data-review-chrome`).

Use the owner's real name, role, pitch and one or two real projects. Real content changes the verdict: a design that looks great with lorem ipsum often breaks with a long real project name.

Keep each preview honest about what the full site would cost. If a direction needs a 3D engine, the preview may be a rough version of it, but say so.

If an artifact or canvas tool is available, a single page with tabs or a small gallery of the previews works too. Otherwise write files and screenshot them.

## Making them different

Pick values so no two previews share more than two of these:

| Axis | Options |
|---|---|
| Ground | light / dark / paper / colour field / a scene |
| Type voice | serif / grotesk / mono / display / pixel |
| Layout | single column / grid / bento / full-bleed scene / desktop metaphor |
| Motion personality | still / snappy / fluid / springy / physical / stepped |
| Imagery | photo / illustration / 3D / screenshots / type only |
| Density | airy / balanced / dense |

The standard set:

- **A - Safe.** The best version of what the owner probably expects. Ships tomorrow, nobody objects. Usually a calm base family from `style-archetypes.md`.
- **B - Bold.** Takes the owner's three words further than they asked. If they said "clean", B is starkly typographic; if they said "fun", B is properly playful.
- **C - Signature.** Built around the personal hook from intake. The hook becomes the visual idea, not a decoration: the owner's field, art, hobby or place turned into the hero itself.
- **D - Their reference (optional).** Close to the reference they loved most, adapted to their content, so they can see what that taste looks like on them.

## Finding the signature idea

Go through the hooks from intake and, for each, ask: what is its *visual* or *interactive* form?

| Hook | Possible signature |
|---|---|
| Field: neuroscience | A field of simulated neurons that fire near the pointer |
| Field: architecture | The page as a floor plan; sections as rooms |
| Personal pixel art / avatar | The avatar in a small world, reacting, or rebuilt in 3D |
| Hobby: basketball | A ball you can flick at a hoop that holds the CV link |
| Hobby: music | A waveform or vinyl that plays the site's own short sound |
| Hobby: cooking | Projects as a menu or recipe cards |
| Place / city | The visitor's local weather and time drawn into the scene |
| Culture / calendar | Decorations that change on the owner's holidays or birthday |
| Their best project | A tiny playable version of it, right in the hero |
| Language | Bilingual type treatment, done properly (RTL and LTR both correct) |

Choose the one that is (1) clearly about this person, (2) can be built well in the time, (3) degrades to a still image, and (4) does not block the content.

## Presenting

Use `assets/direction-board.html`: it shows each preview in a laptop frame and a phone frame side by side, with your note under it. Capture stills too (`scripts/capture.cjs`) for owners who look on a phone.

Under each direction write two honest lines:

```
A - Editorial. Strongest first screen, best for long case studies. Cost: could be anyone's; needs one personal element.
C - Voxel world. Nobody else has this; it's literally you. Cost: heavy on old phones; needs a still fallback and real-device testing.
```

Then give your recommendation and its reason. Don't hide behind neutrality: the owner wants a view, and can disagree with it.

## Round two: when the reaction is lukewarm

"They're all fine", "nice but not wow", "competent" mean the previews converged on the average. Run a second round with the opposite brief:

- **Spectacle first.** Each new direction leads with one ambitious idea built from the owner's own material.
- **Still a complete page underneath.** Name, role, projects, CV and contact readable without the show; still fallback under reduced motion or without WebGL.
- **Two directions, not four.** Go deeper, not wider.

In the original project, round one (editorial, console, neural canvas, two-modes) was judged "competent and unremarkable; only one is acceptable". Round two (a particle cloud that forms each project, and the owner's pixel avatar rebuilt as a voxel world) produced the site that shipped and gets the compliments.

## After the pick

- Merge requests ("A's type with C's world") are normal. Make the merged preview and show it once.
- Write the decision into the brief: chosen direction, what was taken from the others, and why. This becomes the direction sentence in the spec.
- Keep the rejected previews in the repo or a folder; they are useful for the owner to look back at, and cost nothing.
