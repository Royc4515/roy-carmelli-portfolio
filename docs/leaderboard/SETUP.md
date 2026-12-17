# Game scoreboards (Roy Runner, Stack) - setup

Google sign-in, a saved personal best per player and a public top 10, one board per game. Everything runs on
Vercel: three Vercel Functions in `api/` and a Neon Postgres store from the Vercel
Marketplace. With no env vars the feature switches itself off and the game keeps a personal
best in `localStorage` only, so previews and forks need nothing.

## How it works

- **Sign-in:** Google's own "Sign in with Google" button (Google Identity Services, loaded
  only when a signed-out player opens the leaderboard) hands the page a Google ID token.
  `POST /api/session` verifies it (Google's signature, issuer, expiry, and that it was issued
  to this site's client ID) and sets our own session cookie: `__Host-` prefixed, HttpOnly,
  Secure, SameSite=Lax, a 30-day HS256 JWT. No Google token is stored anywhere.
- **Runs:** `POST /api/runs {action:"start"}` stamps the run start with the database clock;
  `{action:"submit", score}` closes it and rejects a score higher than the elapsed time allows
  (each game has its own rule, below). One submit per run, so replays fail.
- **Games:** every endpoint takes an optional `game` (`?game=stack` on GET, `"game":"stack"` in
  a POST body). Left out, it means the first Roy Runner (`runner`), whose board is kept as it
  was but is no longer written to: Roy Runner DX scores differently, so it has its own board
  (`runnerdx`), a new season.
  The games are the `GAMES` registry in `api/_lib/games.ts`: each has its own two tables, its
  own ceiling and its own time check, and a name that is not in it is answered 400
  `unknown_game` before any query (table names only ever come from the registry). Stack's
  score is the tower's height in blocks; its check allows 2 blocks/s plus 10 blocks
  (`maxPlausibleStackHeight`), and a test plays the real rules flat out to prove an honest
  tower is never refused. Roy Runner DX's check is `maxPlausibleDxScore`: the lower of
  1,200 points/s plus 6,000 and 800 points/s plus 25,000, measured against a "perfect run"
  (every coin and chip, every obstacle a close call, never hit) that a test replays. The first
  Roy Runner's rule was 8 points/s plus 5% and 3s. One session cookie covers every game.
- **Board:** `GET /api/leaderboard` returns the top 10 plus the caller's own row. Names are
  "First L." with invisible and bidi-override characters stripped. Stored per player: the
  Google account id (`sub`, as the row key, never returned), the "First L." name and the best
  score in each game. No e-mail or avatar is stored. `public/privacy.html` says exactly this; keep the two in
  sync.
- **Writes** must come from the site's own origin (checked on every POST/DELETE) and be JSON.
- **Schema:** created by the API on its first request (`create table if not exists`), so
  there is no migration to run by hand, also when a game is added: `runner_scores` and
  `runner_runs` (the first Roy Runner), `runner_dx_scores` and `runner_dx_runs`, `stack_scores`
  and `stack_runs`. See `api/_lib/store.ts`.
- **Limits:** a browser game cannot be made cheat-proof. The time check stops forged scores
  sent straight to the API (a fake 999999 needs about 20 minutes of run time in Roy Runner DX,
  where an honest player would also need that long), not a patched client that
  plays slowly. To remove a row, in Neon's SQL editor:
  `delete from runner_dx_scores where display_name = '...';` (and the same on `stack_scores`
  and `runner_scores`).
  A deletion request covers the player's rows in every game's tables.

## One-time setup

1. **Google OAuth client** ([Google Auth Platform](https://console.cloud.google.com/auth/overview)).
   - Branding: app name, support e-mail, developer contact. "Publish app" stays disabled
     until the App domain links are filled in too (required for every External app):
     - Application home page: `https://roy-carmelli-portfolio.vercel.app`
     - Privacy policy: `https://roy-carmelli-portfolio.vercel.app/privacy.html`
     - Terms of service: `https://roy-carmelli-portfolio.vercel.app/terms.html`
     - Authorized domain: `roy-carmelli-portfolio.vercel.app`
     - No logo: uploading one triggers Google's brand verification.
   - Audience: External.
   - Data Access: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` only
     (non-sensitive, so no Google verification needed).
   - Audience: **Publish app**. While it says "Testing", only listed test users can sign in
     and everyone else gets "Access blocked".
   - Clients -> Create client -> Web application. Authorized JavaScript origins (no
     wildcards allowed, so each origin is listed):
     - `https://roy-carmelli-portfolio.vercel.app`
     - the PR's preview origin, to test before merging:
       `https://roy-carmelli-portfolio-git-claude-fun-158abb-royc4515s-projects.vercel.app`
     - `http://localhost` and `http://localhost:3000` for `vercel dev`
   - No redirect URI is needed (the button uses a popup, not a redirect).
   - Only the Client ID is used. The client secret is never needed; don't put it anywhere.
2. **Neon store.** Vercel project -> Storage -> Create Database -> Neon. Region: Frankfurt
   (`aws-eu-central-1`), next to the functions (`vercel.json` pins them to `fra1`). Connect it
   to the project for Production and Preview. This adds `DATABASE_URL`.
3. **Env vars** (Vercel project -> Settings -> Environment Variables, Production + Preview):
   - `VITE_GOOGLE_CLIENT_ID` = the Client ID from step 1
   - `SESSION_SECRET` = 32+ random characters (`openssl rand -base64 32`)
4. **Redeploy** so Vite bakes in `VITE_GOOGLE_CLIENT_ID`.

## Local development

`npm run dev` (Vite) has no `/api`, so the scoreboard calls fail there and the game falls
back to signed-out play. To run the functions locally: `vercel link`, `vercel env pull`,
then `vercel dev` (port 3000).

## Screenshots

Taken against a mocked API with Google's real button (`docs/leaderboard/*.png`): desktop
signed out and signed in, a phone in landscape (trophy in the left rail), a tablet in
portrait (trophy in the top bar), and the game-over screen with "NEW BEST!".
