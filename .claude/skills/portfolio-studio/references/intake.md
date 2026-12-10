# Intake

Ask these in one batch, grouped, so the owner can answer in a single message. Offer to fill gaps from their CV or LinkedIn if they paste it. Don't block on perfect answers: anything missing can be decided later with a preview.

## The questions

**Goal**
1. Who is the main visitor? (recruiters, hiring engineers, clients, a lab or admissions committee, friends)
2. What should they do after looking? (download the CV, email you, book a call, try a demo, follow you)
3. What roles or work are you aiming for right now?

**Material**
4. Your CV (paste or file), LinkedIn text, and links: GitHub, live demos, papers, Dribbble, etc.
5. Your projects: which 3-5 are you proudest of, and for each, what exactly did *you* do?
6. A photo, avatar, logo, drawing or any visual thing that is yours.
7. Two or three sentences about yourself, written the way you'd say them to a friend.

**Taste**
8. Three words for how the site should feel. (e.g. calm, sharp, playful, warm, technical, bold)
9. 2-5 websites you love - any kind, not only portfolios - and what you love in each.
10. One site or style you can't stand.
11. Light, dark, or both? Any colours you love or hate?

**Personal hooks** (this is where the memorable part comes from)
12. What do people know you for outside work? Hobbies, sports, music, art, food, games, places.
13. Anything about your field, background or language that you'd enjoy seeing in the design?

**Constraints**
14. Language(s) of the site: Hebrew, English, both? (Hebrew and Arabic are right-to-left.)
15. After it's live, who changes things on it, and how comfortable are you editing a file on GitHub? (Fine / I'd rather use forms / I'll never touch code.)
16. Where it will be hosted, if you already know; any domain you own.
17. Deadline, and anything that must stay from an existing site.

## Reading the answers

- **Questions 1-2 decide the track** (`tracks.md`): an employer judging an employee is track 1, someone judging visual work is track 2, a client deciding to pay is track 3, an academic audience is track 4. Ask for the track's material: screenshots and repos (1), the best 20-40 images in full resolution (2), past clients, results and testimonials (3), publication list or BibTeX (4).
- **Visitor decides density.** Recruiters skim: name, role, availability, CV and 3 projects must be on screen or one scroll away. Hiring engineers read: case studies, architecture, code links. Art directors want the work large and fast. Clients want outcomes and a contact button. Committees want research, publications, method.
- **"What did you do" is the most important answer.** It decides the role line on every card. If it's vague, ask again per project. Team work is described as team work.
- **The three words become the direction sentence** in the spec. If two words conflict (e.g. "minimal" and "playful"), that's a design problem worth solving, not an error: it often produces the best result (a minimal page with one playful element).
- **Loved sites:** ask what exactly they love. Often it's one detail (the cursor, the type, how a card opens), not the whole site.
- **The hated site** tells you the boundary. Write it in the brief as a "not this".
- **Hooks:** list every candidate. In phase 2 pick the one that can become something visual or interactive (a hobby with a strong visual language, a field with a natural image, a personal artwork, a place with a recognisable landscape or light, a game they love the feel of).
- **Language:** any Hebrew or Arabic means `hebrew-rtl.md` before fonts are chosen. For a job seeker in tech, ask whether an English, Hebrew or bilingual site serves their target employers; for local clients, Hebrew-first usually wins.
- **Will they edit it themselves?** If not, `non-coder.md` decides the maintenance level before the stack.

## The brief

Write the answers into `PORTFOLIO_BRIEF.md` with these lines at the top; every later decision checks against them:

```
Track: <1-4, plus anything borrowed from another track>
Language: <he / en / both; rtl or ltr>
Maintained by: <owner via code / owner via file edits / owner via CMS / builder>
Visitor: <who, how long, on what device>
Action: <the one thing they should do>
Feel: <three words, in the owner's words>
Impression: <what the visitor should believe about the owner after 30 seconds>
Not this: <the style or behaviour the owner rejects>
```
