# Content

A beautiful site with vague or inflated copy fails. Recruiters and hiring engineers read fast and distrust anything that sounds like marketing. The content has three jobs: be skimmable in 30 seconds, survive a 5-minute check, and sound like the owner.

## One source of truth

Put everything in one data file and render from it:

```ts
// src/data/profile.ts (or content.json)
export const profile = {
  name: 'Dana Levi',
  nameNative: 'דנה לוי',          // optional second script, see "Languages"
  role: 'Full-stack developer · CS student',
  pitch: 'I build web apps people actually use, from the database to the last hover state.',
  availability: 'Open to student roles, 2-3 days a week',
  location: 'Tel Aviv',          // only if the owner wants it shown
  email: 'dana@example.com',
  links: { github: '...', linkedin: '...', cv: '/Dana_Levi_CV.pdf' },
  about: ['...', '...'],
  skills: [{ name: 'TypeScript', usedIn: ['groupie', 'aside'] }],
};

export const projects = [
  {
    id: 'groupie',
    name: 'Groupie',
    tier: 'main',                 // main | side | coursework
    summary: 'Groupie is a group-trip planner for students, built with React, Node and Postgres.',
    role: 'Team of 3 - I built the API and the itinerary editor.',
    teamSize: 3,
    outcome: '400 sign-ups in the first month (from the admin dashboard, Oct 2026).',
    stack: ['React', 'Node.js', 'PostgreSQL'],
    links: { live: '...', repo: '...' },
    image: { src: '/projects/groupie.webp', alt: 'Groupie itinerary editor', width: 1600, height: 900 },
    details: '...longer text for the case study or details panel...',
  },
];
```

Why one file: edits become trivial for the owner, the SEO output (structured data, link previews, llms.txt) is generated from the same facts, and if the site has an AI chat about the owner, it reads the same file. Three places can't drift apart if there is only one.

## Project card anatomy (track 1: job seekers)

Other tracks show work differently: an image series with captions (visual creatives), a client case study (freelancers), a publication list (researchers). See `tracks.md` for those; the claim-checking and voice rules below apply to all of them.

In this order of importance:

1. **Name** and a **real image** (screenshot of the actual product, cropped well; or a clean diagram). No stock photos.
2. **Summary sentence:** "<Name> is a <what> for <whom>, built with <stack>." It must make sense quoted alone, since it becomes the project's search snippet.
3. **Role line:** solo or team; if team, "team of N - I did X". This is the line hiring engineers look for first, and the one most portfolios leave out.
4. **Outcome**, only if real and sourced: users, speed, grade, award, adoption. Add "as of <month year>" when it can change.
5. **Stack** as small chips.
6. **Links:** live, source, case study. Every link checked.

Order projects by relevance to the target role, not by date. 3-5 main projects, the rest in a compact list.

## Claim checking

Before any number or claim goes on the site:

- Open the source (repo README, commits, the live site, analytics, the CV) and check it.
- Counts that change (tests, users, stars, problems solved) get a date or get rounded down ("200+").
- If the owner's memory and the source disagree, the source wins; ask the owner.
- Team projects: credit the team. "We built", and the owner's part named specifically.
- Coursework is fine to show. Label it as coursework.
- Skills: list only what a project or the CV backs. A skill with no project behind it reads as padding; either connect it ("used in X") or drop it. Certificates are not skills; give them a short separate line.

Write down claims that were checked and where, in the brief or a comment. It saves the next session from re-checking.

## Voice

- Write the first draft from the owner's own sentences (intake question 7, their CV, their messages). Keep their verbs.
- Specific beats impressive: "I rewrote the search to run in the browser, so it works offline" beats "passionate about building scalable solutions".
- Cut: passionate, innovative, cutting-edge, leverage, synergy, "I am a ... who loves ...", "Welcome to my portfolio".
- Short sentences. One idea per sentence. Plain hyphens, not em dashes (em dashes are a strong "AI wrote this" signal for many readers).
- Show the draft to the owner and ask: "Anything that doesn't sound like you?" Take their corrections literally.
- Sensitive descriptions (military service, health, religion, politics, previous employers) are worded exactly as the owner approves. Write their chosen wording into the brief so no later edit "improves" it.

## Hero copy formula (track 1; the other tracks' first screens are in `tracks.md`)

```
[Availability line - small]     Open to student full-stack roles · from March
[Name - largest thing]          Dana Levi
[Role - second]                 Full-stack developer and CS student
[Pitch - one sentence]          I build web apps people actually use, from the database to the last hover state.
[Actions]                       [Download CV]  [Email me]
```

The availability line is the most underrated element on a job-seeker's site: it answers the recruiter's first question before they ask.

## Languages

For anything in Hebrew, Arabic or bilingual, follow `hebrew-rtl.md`. In short: fonts that really contain the script, `lang` and `dir` on the root, logical CSS properties, and every sentence that mixes in English, numbers or emails checked by eye. A native-script name in the title and structured data (`alternateName`) helps people find the owner by searching in their own language.
