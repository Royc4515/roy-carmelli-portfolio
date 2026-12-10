# Portfolio Studio

A skill for AI coding agents that builds a premium personal portfolio site in the owner's own style, the way Roy Carmelli's portfolio (roy-carmelli-portfolio.vercel.app) was built.

סקיל לסוכני קוד שבונה אתר פורטפוליו ברמה גבוהה, בסגנון האישי של מי שהאתר שלו - לפי שיטת העבודה שבה נבנה הפורטפוליו של רועי כרמלי.

## Who it's for / למי זה מתאים

Four tracks, picked at intake, each with its own first screen, way of showing work and review personas: **job seekers** (developers, data, product, students), **visual creatives** (photographers, illustrators, designers, architects), **freelancers and studios** looking for clients, and **researchers / grad applicants**. Hebrew, Arabic and bilingual RTL sites get their own guide (fonts that really have Hebrew letters, direction, mixed text), and owners who don't code get a site they can update themselves plus a `HOW_TO_EDIT.md` in their language.

ארבעה מסלולים: מחפשי עבודה, יוצרים חזותיים, פרילנסרים ועסקים, חוקרים ומועמדים לתארים מתקדמים. יש מדריך נפרד לאתרים בעברית ו-RTL, ומסלול למי שלא מתכנת.

## How it works / איך זה עובד

1. **Intake** - who visits, what they should do, your material, your taste, your personal hooks.
2. **Taste research** - real reference sites (Dribbble, Awwwards, Godly and live portfolios), each with "what to take".
3. **Directions** - 3-4 small working previews with your real content; you pick (and round two if they're all "fine").
4. **Content** - true, specific, in your voice, in one data file.
5. **Design spec** - tokens, type, motion, quality bar.
6. **Build** - small steps, each screenshotted.
7. **Motion and polish** - "premium and smooth" turned into concrete numbers.
8. **Review passes** - screenshots, measurements, references, an honest critic; fix; repeat.
9. **Ship** - SEO, share image, favicon, deploy.

## Install / התקנה

- **Claude Code:** copy the `portfolio-studio` folder to `~/.claude/skills/` (all projects) or `<project>/.claude/skills/` (one project). Then just ask: "build me a portfolio site".
- **Claude.ai / Claude app:** upload `portfolio-studio.skill` in Settings -> Capabilities -> Skills (if your plan allows skills).
- **Other agents (Cursor, Codex, Gemini CLI, Windsurf...):** put the folder in your project and tell the agent: "Read `portfolio-studio/SKILL.md` and follow it." The references are plain Markdown, so any agent can use them.

The capture script needs Node and Playwright: `npm i -D playwright && npx playwright install chromium`, then `node scripts/capture.cjs http://localhost:5173 --out captures`.

## Tips from experience / טיפים מהניסיון

- Bring 4-5 sites you love, and one you hate. The one you hate is often more useful.
- React to the previews honestly. "They're all nice" is a signal to push further, not to pick one.
- Your hobby, field or art is where the memorable part comes from. Say it out loud at intake.
- Never let the agent invent numbers for your projects.
