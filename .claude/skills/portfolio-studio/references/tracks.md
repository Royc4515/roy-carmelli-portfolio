# Tracks: who the site is for

The process is the same for everyone. What changes is the visitor, the one action, the shape of the first screen, how a piece of work is shown, and who you imagine when you review. Pick the track at intake (question 1-2 decide it), write it in the brief, and use its column everywhere this skill says "first screen", "project card" or "persona".

Most people fit one track. Hybrids are common (a designer-engineer is track 1 with track 2's imagery; a researcher who also freelances is track 4 with a track 3 contact block). Pick the primary track by the one action, and borrow single elements from the second.

| | 1. Job seeker (engineer, data, PM, student) | 2. Visual creative (photographer, illustrator, graphic/product designer, architect, 3D) | 3. Freelancer / independent / studio | 4. Researcher / academic / grad applicant |
|---|---|---|---|---|
| **Main visitor** | Recruiter (30 s skim), then a hiring engineer (5 min) | Art director, creative lead, gallery, studio recruiter | A potential client, usually not technical | PI, admissions committee, collaborators, journalists |
| **The one action** | Download CV / email | Look through the work, then contact | Book a call / send an enquiry | Read a paper, email, see CV |
| **First screen** | Availability line, name, role, one-line pitch, CV + email | The work itself: one strong image or a grid, name small but clear, a short line on what they make | What they do and for whom, in the client's words; one proof (a client logo row, a result, a testimonial); one clear button | Name, position and institution, research focus in one sentence, links to Scholar/ORCID/CV |
| **A piece of work** | Project card: summary sentence, role line, outcome, stack chips, live/repo links | A series or case: large images first, minimal chrome; a short caption (client, year, medium, role); full-screen viewer with keyboard and swipe | Case study: the client's problem, what was done, the result, a quote; price signal or "from" if they want it | Publication list (authors with the owner bold, venue, year, PDF/DOI/code); research themes with one image each |
| **What proves quality** | Shipped products, real users, code | The images themselves, at full quality; selection and sequencing | Results, testimonials, recognisable clients, a clear process | Papers, venues, grants, talks, lab |
| **Section order** | Hero, projects, about, skills, CV, contact | Work (index or grid), selected series, about, clients/exhibitions, contact | Hero, services, selected work, process, testimonials, about, contact/booking | Hero, research, publications, teaching/talks, CV, contact |
| **Review personas** | Recruiter on laptop, recruiter on phone, hiring engineer, keyboard user | Art director on a big screen, same person on a phone between meetings, someone on slow mobile data (big images) | Small business owner on a phone, a marketing manager comparing three freelancers, someone ready to book now | Committee member skimming 40 applicants, a researcher looking for one paper, a journalist looking for a bio and photo |
| **Calm first-screen range** | 30-80 words, 4-6 type styles, 5-9 controls | 0-30 words; the image is the content | 20-60 words, one primary button | 40-100 words |
| **Typical pitfall** | Skills padding, no role line, game/show gating the CV | Text-heavy layout, small thumbnails, slow images, a clever navigation that hides the work | Talking about themselves instead of the client's problem; no price or process signal; contact buried | A bare academic template, or a flashy site that makes finding a paper hard |
| **Structured data** | `Person` + a node per project | `Person` + `ImageGallery` / `VisualArtwork` / `CreativeWork` per series | `Person` or `ProfessionalService` / `LocalBusiness`, `Service`, `Review` | `Person` (affiliation, `sameAs` Scholar/ORCID) + `ScholarlyArticle` per paper |

## Track notes

### 1. Job seeker
- The availability line is the most underrated element: it answers the recruiter's first question.
- Every card needs a role line; team work is credited as team work.
- The signature element is a bonus, never between the visitor and the CV.

### 2. Visual creative
- **Images are the content, so images are the performance budget.** Serve AVIF/WebP at several widths (`srcset` + `sizes`), lazy-load everything below the first screen, preload the first image, and reserve its space (aspect ratio) so nothing jumps. A 6 MB hero kills the site on a phone.
- Don't crop the work to fit a grid unless the owner agrees: art directors notice. Offer a grid that respects original ratios (masonry or rows of equal height).
- The viewer: full screen, arrow keys and swipe, Esc to close, the URL changes per image so a single piece can be shared, and the caption is readable.
- Text is short and quiet. The type and layout frame the work and get out of its way; the strongest designer portfolios often have almost no UI.
- Protect the owner's rights: no right-click hacks (they break accessibility); add their name in the image metadata or a subtle caption instead, and ask before publishing photos of other people.
- Hooks here are usually in the work itself: a signature colour, a process (sketch to final), a medium (film grain, paper texture, ink).
- **No images yet?** "Minimal chrome" assumes the work is there to carry the page. Until it is, the frame carries it: the world of the medium (a children's illustrator's site should feel like a children's book: colour, round hand-made shapes, warmth), a few large labelled placeholders, never the hero's main element left blank. Swap back to quiet chrome when the real images arrive.

### Experience-led creatives (creative developers, motion designers, 3D)
- They sell interaction, so the site is the main piece of work. A visitor judges the scroll, the transitions and the moments between sections, not the project cards.
- Each project becomes a scene or a chapter, ideally showing a taste of the project itself (a beat you can play for a music video, a product that assembles on scroll for a launch page), not a card that describes it.
- Navigation can be unusual, but a visitor must still be able to find every project, the contact and a way out in one or two moves; give an index or menu that always works.
- Wild is not careless: keep the fallback, the pause button and readable text, and hit the frame budget. Those are what make wild feel expensive instead of broken.
- **Type leads.** On the sites these owners admire, huge display type is half the show: each project gets a headline set big enough to be part of the scene. Get readability from composition (calm the scene behind the type, a scrim or a darker band, weight and size), not by shrinking the text into boxed cards on top of the scene; small cards over a loud canvas read as a form, not a portfolio.
- Give each project a crafted stand-in of the thing itself (a player, a product mock, a phone with the filter) rather than only a background effect; it reads as product design, not decoration.

### 3. Freelancer / independent
- Write from the client's side: "Websites for clinics that bring in bookings", not "I'm a passionate web developer".
- The primary button is the same everywhere (Book a call / Get a quote) and stays reachable (sticky on phones).
- Proof beats claims: a short result per case ("bookings up from 12 to 30 a week, March to June"), a real testimonial with name and business, logos only with permission.
- Show the process in 3-4 steps and, if the owner is willing, a price signal ("projects from 4,000 NIS"). Both reduce the fear of contacting.
- Contact: a short form only if it really sends (a form service, or a serverless function), otherwise email + WhatsApp link + calendar link. Say how fast they reply.
- Local business? Add the city, a Google Business profile link, and `LocalBusiness` structured data.

### 4. Researcher / academic
- The publication list is the core and must be easy to maintain: keep it in a data file (or generate from BibTeX), with the owner's name highlighted, DOI/PDF/code links, and sorting by year.
- One sentence of research focus that a smart non-specialist understands, then the technical version.
- A good portrait and a short bio the press can copy (third person, 60-100 words).
- The signature element can come straight from the research: a visualisation of their data, a small interactive explanation of their method.
- Committees read on laptops in a hurry; make CV, publications and contact one click each.

## Track decision at intake

Ask: "Who should leave this site convinced, and what should they do next?" Then:

- Hiring decision about the owner as an employee -> 1
- Judging the owner's visual work -> 2
- Deciding whether to pay the owner for a project -> 3
- Academic admission, collaboration or citation -> 4

Write in the brief: `Track: <n> (<primary>), borrowing <element> from <n>`.
