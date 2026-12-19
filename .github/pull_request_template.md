## What and why

<!-- What does this change, and why? Link the issue if there is one. -->

## How to check it

<!-- Steps a reviewer can follow on the preview deployment or locally. Screenshots for UI changes. -->

## Checklist

- [ ] `npm run check` passes locally
- [ ] UI text is in `src/lib/i18n/en.ts`, and new pages work on a phone-sized screen
- [ ] Database changes: a new migration (no edits to merged ones), RLS policies for new tables,
      `npm run db:types` committed, tests in `tests/integration/`
- [ ] No secrets, personal data or production data in the code, tests or screenshots
- [ ] README or CONTRIBUTING updated if setup or behaviour changed
- [ ] Content needed in production after merge (for example a trek page) is listed under "How to check it";
      merging never copies data (see CONTRIBUTING, "What reaches production, and how")
