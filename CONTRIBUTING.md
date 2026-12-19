# Contributing to Trekkerz

Thanks for helping. This page is the short version of how we work; the [README](./README.md)
has the full setup, architecture and deployment notes.

## Ground rules

- **Never commit to `main` directly.** Work on a branch and open a pull request. `main` is
  protected: a pull request needs passing checks, an up-to-date branch and an approving review.
- **Never point your local app at production.** Use the development Supabase project,
  `trekkerz-dev` (or your own free Supabase project).
- **Never commit secrets.** `.env.local` and every other `.env*` file except `.env.example` are
  ignored by git. If a secret leaks, tell the owner straight away so it can be rotated.
- Do not edit a migration that has already merged. Add a new migration instead.

## Getting started

1. Get write access to the repository from the owner (or fork it and open pull requests from your
   fork).
2. Clone it and install: `nvm use && npm install` (Node 24, see `.nvmrc`).
3. `cp .env.example .env.local` and fill it in with the **development** project's values:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase dashboard >
     project **trekkerz-dev** > Project Settings > API Keys.
   - `SUPABASE_DB_URL`: trekkerz-dev > **Connect** > Direct connection, with the database password
     from the owner (URL-encoded: `@` becomes `%40`). Without IPv6, use the **Session pooler**
     string instead.
   - `SEED_USER_PASSWORD`: from the owner. The test users already exist with that password, and
     Development sign-in uses it.
   - `DEV_LOGIN_ENABLED=true`. Leave `SUPABASE_SECRET_KEY` empty unless you work on Razorpay
     payments.

   The owner shares passwords privately, never in an issue, pull request or chat channel.
4. `npm run dev` and open http://localhost:3000. Use **Development sign-in** on the login page to
   act as any seeded role (member, trekker, operator, moderator, admin).

## Day-to-day workflow

1. Update `main` and branch from it: `git switch main && git pull && git switch -c feat/short-name`.
   Prefixes: `feat/`, `fix/`, `docs/`, `chore/`, `db/` (migrations).
2. Commit small, focused changes. Keep the branch current with
   `git fetch && git rebase origin/main` (or GitHub's **Update branch** button) to avoid conflicts.
3. Before pushing, run `npm run check` (type check, lint, unit tests).
4. Push and open a pull request. Fill in the template. Vercel posts a preview link on the pull
   request; CI runs automatically.
5. Address review comments. When CI is green and the review is approved, the pull request is
   merged with **Squash and merge**. The branch is deleted afterwards.

## What CI checks

| Job | What it does |
| --- | --- |
| **Checks** | `npm run check`: TypeScript, ESLint, Vitest unit tests |
| **Database & build** | Starts a throwaway Supabase in Docker, applies every migration, loads the seed, runs the database security tests (`npm run test:db`), checks `database.types.ts` matches the migrations, and runs a production build |

The end-to-end browser tests run on demand: **Actions → End-to-end tests → Run workflow**.

## Database changes

Development and production share the **schema** (tables, policies, functions), which lives in
`supabase/migrations/`. They never share **data**: nothing you create on the development project
(test treks, users, bookings) reaches production, and real users' data never comes back.

1. Create a migration: `supabase/migrations/<YYYYMMDDHHMMSS>_<what>.sql`. Enable RLS on every new
   table and add policies; keep privileged logic in `private` schema functions.
2. Apply it to the development project: `npm run db:migrate`, then regenerate the types with
   `npm run db:types` and commit them with the migration.
3. Add or update tests in `tests/integration/` for new rules (who can read or write what).
4. Open the pull request. CI applies every migration to a throwaway database and runs the tests.
5. After the pull request merges, **Deploy database** applies the migration to the development
   project (already done in step 2, so it reports "up to date"), then waits for the owner to
   approve it for production.

If a migration you applied to the development project is dropped or rewritten before it merges,
tell the owner: the development database then has a change that `main` does not, and needs
rebuilding. Changes to content on the live site (trek pages, regions, operators) are made in the
app on https://trekkerz.in, not through migrations.

## Deployments

- Every pull request gets a Vercel preview deployment that uses the development database. Previews
  are production builds, so Development sign-in is off there: sign in with an emailed link
  (Supabase's built-in sender only delivers to members of the Supabase organisation, a few emails
  per hour).
- Merging to `main` deploys https://trekkerz.in automatically.
- Database migrations reach production only through the **Deploy database** workflow, with the
  owner's approval.

## What reaches production, and how

Merging a pull request does **not** copy any data. Each kind of change has one path:

| Change | Example | How it reaches production |
| --- | --- | --- |
| Code, pages, styles | the site redesign | Merge to `main`; Vercel deploys it |
| Static media in `public/` | `public/treks/buran-ghati/` photos and clips | Merge to `main`; served by Vercel with the code |
| Database schema | a new table or column | A migration; **Deploy database** applies it to development, then to production once the owner approves |
| Content (treks, itineraries, operators, users) | the Buran Ghati trek page | Not synced. Production content lives only in production |

Seed data (`supabase/seed/`) is fake data for development, CI and previews. Editing it changes
nothing on https://trekkerz.in. To get content into production:

- **In the app (preferred):** sign in at https://trekkerz.in. A Verified Trekker adds a page from
  **Account > Contributions** or uses **Suggest an edit**; a moderator publishes it at
  `/admin/drafts` or `/admin/revisions`. This is also how a published trek is changed later.
- **A new trek written in the seed (owner):** `npm run db:prod -- trek <slug> --as <email>`
  imports it as a draft, with its GPX. It needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`
  and `SUPABASE_DB_URL` for production in `.env.prod.local`. Then a moderator other than that
  account publishes it at `/admin/drafts`. The command refuses once the trek is published; after
  that, edit it in the app.

So a trek page can work on your machine and on a preview, and still show 404 on trekkerz.in, until
its content has been added there. Mention in the pull request when content needs adding.
