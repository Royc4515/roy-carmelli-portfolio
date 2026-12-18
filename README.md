# Roy Carmelli - Portfolio

Live: https://roy-carmelli-portfolio.vercel.app/

Personal portfolio for a CS & Neuroscience student at Bar-Ilan University, built from scratch in TypeScript + React + Vite. The live page is **Voxel Roy**: a small voxel world drawn with a hand-written WebGL2 renderer (no 3D library), under a live sky that follows the visitor's local time, weather and the Hebrew calendar, with the projects, about, skills, resume and contact in glass panels over it. It is prerendered at build time, so search engines and AI crawlers read the full page without JavaScript.

**Pixel Roy** is an AI chat that answers as Roy, only from this site, his public GitHub and his LinkedIn. A Vercel Function (`api/chat.ts`) runs each question through a daily per-visitor cap, Prompt Guard and BM25 retrieval, then a Groq model with a fallback chain, then output checks (personal details, link allowlist, wording rules). Free tier only, nothing stored. Setup and safety: [`docs/chat/SETUP.md`](docs/chat/SETUP.md).

**The arcade.** "Play a game" opens a shelf of three small games, all built for this site:

- **Stack:** a one-button voxel game where every block is one of Roy's skills. Its own instanced-cube WebGL2 renderer, pure and tested rules, and a public leaderboard.
- **Roy Runner DX:** a pixel endless runner on a small canvas engine: double jump, dive, hearts, combos, missions, power-ups and three zones. A seeded bot plays whole runs in the tests, so a course change that makes a pattern unfair fails a test.
- **Roy's Island:** a one-minute walk around a voxel island whose six places open the page's real sections.

Sound is synthesised with Web Audio (no audio files). The leaderboards sit behind Google sign-in: Vercel Functions (`api/`) verify the Google token, keep a signed session cookie and check every score against the run's real duration; scores live in Neon Postgres. Signed out, the best is kept on the device. Setup: [`docs/leaderboard/SETUP.md`](docs/leaderboard/SETUP.md).

**Also here:** [`/eeg`](https://roy-carmelli-portfolio.vercel.app/eeg), the project page for EEG Tug of War (a team project) with a browser version of the game, and [`/?classic`](https://roy-carmelli-portfolio.vercel.app/?classic), the earlier pixel-RPG version of the site, kept as it was. The design system and pixel art notes below describe that classic site.

## Stack

- Vite + React 18 + TypeScript
- Tailwind CSS v4 (Vite plugin), design tokens in `@theme`
- Framer Motion via `LazyMotion` + `m` (reveals and scene transitions only)
- Vitest + Testing Library
- Raw WebGL2 for the voxel scenes (the live page, Stack, Roy's Island), 2D canvas for Roy Runner DX
- Vercel Functions (`api/`, Web-standard handlers) + Neon Postgres for the games' leaderboards and the chat's rate limit
- Groq (free tier) for Pixel Roy's models and Prompt Guard

## Design system (classic site)

The source of truth is [`docs/redesign/SPEC.md`](docs/redesign/SPEC.md): direction, tokens, type scale, pixel language, motion, components and the quality bar. Before/after screenshots for every step live next to it in `docs/redesign/`.

- **Tokens:** semantic colours (`bg`, `surface`, `accent`, `fg-muted`, …) with night values under `:root[data-theme="night"]` in `src/index.css`. Components never use hex.
- **Type:** Press Start 2P for display and labels only (12/16/24/32/40/48px), IBM Plex Sans for body, IBM Plex Mono for HUD text. Critical faces are self-hosted in `public/fonts` and preloaded.
- **Pixel language:** 4px notched frames and hard drops drawn with `box-shadow` (`src/styles/pixel.css`), sprites only at integer scale with `image-rendering: pixelated`, sprite sheets animated with CSS `steps()`.
- **Components:** `Button`, `PixelPanel`, `Chip`, `ZoneHeader`, `ZoneBanner`, `Toast`, `Reveal` in `src/components/ui`, plus `PixelIcon`, `Character`, `QuestCard`, `Campfire`. Run `npm run dev` and open `/?gallery` for a live gallery (dev only).

## Pixel art pipeline

The character and forest art were exported at a non-integer scale. `scripts/pixelate/pixelate.py` recovers the true pixel grid, writes native-resolution sprites to `public/assets/pixel/` and generates `src/theme/pixelSprites.ts` (frame sizes, anchors, ground row). See `scripts/pixelate/README.md`.

## Dev

```bash
npm install
npm run dev
npm test
npm run build
```

## Deploy

Hosted on Vercel; auto-deploys on push to `main`.
