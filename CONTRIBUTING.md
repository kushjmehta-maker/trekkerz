# Contributing to Trekkerz

Thanks for helping. This page is the short version of how we work; the [README](./README.md)
has the full setup, architecture and deployment notes.

## Ground rules

- **Never commit to `main` directly.** Work on a branch and open a pull request. `main` is
  protected: a pull request needs passing checks, an up-to-date branch and an approving review.
- **Never point your local app at production.** Use the development Supabase project (ask the
  owner for its keys) or your own free Supabase project.
- **Never commit secrets.** `.env.local` and every other `.env*` file except `.env.example` are
  ignored by git. If a secret leaks, tell the owner straight away so it can be rotated.
- Do not edit a migration that has already merged. Add a new migration instead.

## Getting started

1. Get write access to the repository from the owner (or fork it and open pull requests from your
   fork).
2. Clone it and install: `nvm use && npm install` (Node 24, see `.nvmrc`).
3. `cp .env.example .env.local` and fill it in with the **development** project's values
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_URL`,
   `SEED_USER_PASSWORD`, and `DEV_LOGIN_ENABLED=true`).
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

1. Create a migration: `supabase/migrations/<YYYYMMDDHHMMSS>_<what>.sql`. Enable RLS on every new
   table and add policies; keep privileged logic in `private` schema functions.
2. Apply it to the development project: `npm run db:migrate`, then regenerate the types with
   `npm run db:types` and commit them with the migration.
3. Add or update tests in `tests/integration/` for new rules (who can read or write what).
4. After the pull request merges, **Deploy database** applies the migration to the development
   project, then waits for the owner to approve it for production.

## Deployments

- Every pull request gets a Vercel preview deployment that uses the development database.
- Merging to `main` deploys https://trekkerz.in automatically.
- Database migrations reach production only through the **Deploy database** workflow, with the
  owner's approval.
