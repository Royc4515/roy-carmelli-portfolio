# When the owner doesn't code

Many people who want a great portfolio will never open a terminal. The agent can build anything, but after handover the owner has to change a project, swap their CV or add a photo without the agent. Design for that from the start: a site they can't update goes stale within months, and a stale portfolio is worse than a simple one.

Ask at intake: "After the site is live, who changes things on it, and how comfortable are you with editing a file on GitHub?" Then pick a level.

## Level A - "I'll edit a text file" (default for non-coders)

- **No build step if the site is small.** Plain HTML + CSS + a little JS, with all content in one file: `content.json` (or `content.js`) next to `index.html`, rendered in the browser *and* written into the HTML at deploy time if SEO matters (a tiny script, or a static generator like Astro/Eleventy that reads the same JSON).
- **Host where an edit on the website redeploys automatically:** GitHub Pages, Netlify or Vercel connected to the GitHub repo. The owner edits `content.json` in the GitHub web editor (pencil icon), clicks "Commit changes", and the site updates in a minute.
- **Images in one folder** (`/images`) with simple names. Tell them the size to export (e.g. 2000px wide, under 500KB; or let a build step resize).
- **The CV** is a file with a fixed name (`cv.pdf`); replacing it is "upload a file with the same name".
- **Validate their edits:** a missing comma in JSON breaks the page. Either use a forgiving format (YAML or Markdown front matter with a static generator), or add a check that shows a readable error instead of a blank page, and keep a working example of every field in the file.

## Level B - "I want forms, not files"

Add a Git-based CMS so the owner edits through a web form, while the site stays a static site:
- **Pages CMS** (pagescms.org) or **Decap CMS** (formerly Netlify CMS): a config file describes the fields (project name, image, link...), and the owner logs in with GitHub and edits in a form. Changes commit to the repo and redeploy.
- **TinaCMS** for in-page visual editing (more setup).
- Keep the field list short and named in the owner's language.

## Level C - "I'd rather use a website builder"

If the owner is sure they'll want to restyle and add pages themselves, a hosted builder may serve them better than custom code: **Framer** (closest to custom design and motion), **Webflow** (powerful, steeper), **Squarespace / Format / Cargo** (strong for photographers and artists), **Carrd** (one simple page), **Read.cv / Bento-style link pages** for a minimal presence.

Be honest about the trade: builders cost a monthly fee, limit unusual signature ideas, and lock the site into the platform; custom code is free to host and unlimited but needs Level A or B to stay updatable. The skill's phases 0-4 and 7 (intake, taste, directions, content, spec, review) still apply in full: build the previews in HTML, then recreate the chosen direction in the builder, using the spec's tokens.

## Handover document: `HOW_TO_EDIT.md`

Write it in the owner's language (Hebrew for a Hebrew speaker), with screenshots if possible, covering only what they will actually do:

1. How to change text (which file, which line, what to keep: quotes and commas).
2. How to add a project (copy an existing block, change the values, upload the image).
3. How to replace the CV and the profile photo.
4. How to check the change went live, and what to do if the page looks broken (undo the last commit from GitHub's history page).
5. Where the site is hosted, the domain, and when the domain renews.
6. "Ask an AI agent": a ready prompt they can paste into any agent, e.g. "Read DESIGN_SPEC.md and content.json in this repo, then add a new project called X with this text and image, keeping the design consistent."

## Things that quietly break for non-coders

- Fonts or scripts loaded from a URL that later disappears: self-host them.
- A contact form tied to a service on a free trial: use email/WhatsApp links or a free-tier form service, and tell them.
- A domain bought on a card that expires: tell them where it renews.
- Dependencies that need updating: the less JavaScript tooling, the longer the site lives untouched.
