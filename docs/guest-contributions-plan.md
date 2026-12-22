# Guest contributions plan

Visitors can submit a recipe to a user's collection. Nothing goes live until that user approves it. The first version is an open form with spam protection. Private invite links come later, only if wanted.

This plan builds on [multi-user-plan.md](multi-user-plan.md). Each user has their own inbox, switch and caps. Start after multi-user phase 1 (users and ownership).

## Decisions

- **Submit, don't edit.** Guests send a new recipe. They never touch existing ones.
- **A contribution goes to one user.** The form lives on that user's page, and only that user sees it in their inbox. The admin has no special access to other users' inboxes.
- **Pending submissions live in their own table**, not in `recipes`. A flag on `recipes` would mean every public read (lists, tags, search, export, link previews) has to remember to filter it. A separate table is safe by default.
- **Review state is not a recipe status.** `status` (`development`, `ready_private` or `ready_public`) tracks cooking progress and visibility. Submission state is a different question, and an approved guest recipe can still be in development.
- **Approved recipes are normal recipes** owned by that user, with a nullable `guest_name` and a "Contributed by" label. There is no separate guest section.
- **Guest edit link.** After submitting, the guest gets a secret link to their pending submission. They can edit or withdraw it until the owner reviews it. The link dies when the submission is published or rejected (the row is deleted), or after 30 days. A published recipe is never editable by a guest. Later changes go through the owner.
- **Open form first.** A "Contribute a recipe" button for visitors who aren't the page owner, behind spam protection (honeypot, fill-time check, rate limit and caps, plus an optional captcha), with an on/off switch in the user's own settings.

## Data model

New migration (next free number), `migrations/NNNN_contributions.sql`:

- `recipes.guest_name TEXT` (nullable). Set on approval.
- `contributions`: `id`, `owner_id`, `guest_name`, `data` (JSON, the `RecipeDraft` fields a guest can fill in), `token_hash` (unique), `created_at`, `updated_at`.
- `users.accepts_contributions` (default off). `GET /api/users/:handle` is public, so the UI reads the switch from there.

Guests can fill in title, ingredients, instructions, notes, total time, yield and their name. Tags and status stay with the owner.

## Worker

- `worker/db/contributions.ts`: `createContribution`, `listContributions`, `countContributions`, `deleteContribution`, `publishContribution`. Re-export from `worker/db/index.ts`. Every query takes the owner id.
- `publishContribution` creates the recipe and deletes the submission in one `db.batch`, so a submission can't be published twice.
- Routes in `worker/api.ts`:
  - `POST /api/users/:handle/contributions`: public. Needs the user's switch on, an empty honeypot, a plausible fill time, a valid captcha token (when a captcha is configured) and a rate-limit pass.
  - `GET /api/contributions`, `GET /api/contributions/count`, `DELETE /api/contributions/:id`: signed-in user, scoped to their own submissions.
  - `POST /api/contributions/:id/publish`: signed-in user, own submissions only. Body: `{ status: 'ready_public' | 'development' }`.
  - `GET`, `PUT` and `DELETE /api/contributions/by-token/:token`: public. The token is hashed and looked up. Edits use the same validation, caps and `rateLimit` as the submit route. An expired or missing row returns 404. `publishContribution` only succeeds if `updated_at` still matches what the owner previewed, so a guest edit during review isn't lost silently.
  - The submit response returns the raw token once. Only the hash is stored.
  - A purge of pending rows older than 30 days runs on a schedule or opportunistically on submit.
- The auth middleware in `api.ts` sends everything that isn't a public read to the signed-in-user check. Add one explicit `PUBLIC_WRITES` entry for `POST /api/users/:handle/contributions` next to `PUBLIC_READS`, with a comment saying why. `sameOriginWrites` still applies. The by-token routes get entries too. These are the only writes open to visitors.
- Validate with zod, reusing `normalizeIngredients` and the ingredient limits from `shared/ingredients`. Name is trimmed and capped at 100 characters.
- Spam checks (the default, no third party): the form carries a hidden honeypot field and the time the form loaded. The worker rejects a filled honeypot or a submit that comes implausibly fast. The timestamp is best effort, since a client can fake it.
- Optional captcha: a small `verifyCaptcha(token, ip)` hook with a provider interface. Turnstile is one implementation (`TURNSTILE_SECRET` in `Env`, the site key as a var, Cloudflare's always-pass test keys locally), and others can be added. It stays off unless configured.

## Abuse protection

- A honeypot field and a minimum fill time, checked server side. An optional captcha provider can be added on top.
- Rate limit per IP on the submit route through the shared `rateLimit` function (self-hosting step 5), which keeps counters in the database and needs no Cloudflare binding.
- Hard caps: payload size (about 20 KB), field lengths, number of ingredient groups and instruction steps, and a cap on pending submissions per user (for example 50). Over the cap, the form says submissions are closed for now.
- The user's switch closes their form instantly.
- Submitted text is rendered as plain text everywhere. No HTML or markdown rendering of guest input without a sanitizing step.

## Frontend

New feature folder `src/features/contributions/`:

- `ContributePage.tsx`: public route `/u/:handle/contribute`. A small form: name, title, ingredients, instructions, notes, total time, yield, a hidden honeypot field and, if a captcha is configured, its widget. It doesn't reuse the edit form, which is built around edit mode and tags. It says the name will be shown publicly next to the recipe. After submitting, it shows a thank-you state that says the recipe will appear once reviewed.
- `EditContributionPage.tsx`: public route `/contribute/edit/:token`. It reuses the contribute form, prefilled, with a withdraw button (confirm dialog). The thank-you state shows the link prominently with a copy button and says it's the only way back, since no email is collected. It stops working once the recipe is reviewed or after 30 days.
- `ContributionsPage.tsx`: the user's inbox at `/contributions`, behind the signed-in guard that replaces `EditorOnly` (multi-user plan). Each submission shows a read-only preview and three actions:
  - **Publish**: creates the recipe as `ready_public`.
  - **Open in editor**: creates it as `development`, then goes to the normal edit page. This reuses the existing edit form for "edit then approve", with no new editing UI.
  - **Reject**: deletes the submission, with the existing confirm dialog.
- `use-contributions.ts`, `use-submit-contribution.ts`: TanStack Query hooks that go through `api()`.
- `ContributeButton.tsx` in `features/recipes/components/`, rendered next to `NewRecipeButton` at `HomePage.tsx:202`:
  - Shown only when the viewer isn't the page owner, the session has loaded, and the owner's switch is on. Signed-in users viewing someone else's page see it too.
  - While the session loads, it holds its space invisibly, like `NewRecipeButton`, so owners don't see a flash.
  - Uses the `outline` or `ghost` variant so visitors aren't pushed.
  - `NewRecipeButton` is desktop only and `BottomNav` returns `null` for signed-out visitors, so add a "Contribute a recipe" link in `AppSidebar` within the owner context for non-owners too. That covers phones.
- Owner side: a "Contributions" entry in `AppSidebar` (inside the signed-in block) with a pending count badge, and a switch for the form in the user's own settings in `SettingsPage`.
- Recipe page: show "Contributed by {name}" when `guestName` is set. Add `guestName` to the recipe type in `shared/types.ts`. Keep it out of `RecipeDraft` so the edit form doesn't overwrite it.
- Strings in `messages/en.json` and `messages/hu.json`. Page titles use `usePageTitle`.
- Spacing follows the 4 px grid from CLAUDE.md.

## Things to check while building

- `shared/import-validation` and `worker/db/transfer.ts`: export and import need to carry `recipes.guest_name`. Pending contributions are not exported.
- `worker/og.ts` and `worker/recipe-html.ts`: decide whether link previews mention the guest name. Default: no.
- `isValidDatabaseSchema` must accept the new column.
- Visitors only see `ready_public` recipes. Publish defaults to `ready_public` for that reason.
- In `none` and `client` modes nobody can sign in to review an inbox, so the switch is hidden and forced off.

## Data and privacy

The edit token is stored only as a hash. The guest name is the only personal data collected, and it's shown publicly next to the approved recipe, so the form says so. Collect nothing else, such as email. The rate limiter keeps the client IP in a counter row for the length of the window, then deletes it. If a captcha provider is configured, it processes the visitor's IP and browser signals, so mention it in the site's privacy note if there is one. If someone asks for their name to be removed, the recipe's owner clears `guest_name` or deletes the recipe. GDPR applies if there are EU visitors, and the person running the instance is the data controller. A quick privacy check is enough before turning the form on.

## Tests

- `test/worker/`: the public submit works with a valid token and the owner's switch on; fails with the switch off, a filled honeypot, a too-fast submit, a bad captcha token when one is configured, an oversized payload, or the pending cap reached. The owner-only routes return 401 without a session. Publish creates one recipe and removes the submission. Pending submissions never appear in recipe lists or export.
- By-token routes: edit and withdraw work with the right token and fail with a wrong, expired or already-published one. Edits respect the same caps and rate limit. Publish fails after a concurrent guest edit.
- Isolation: a contribution to user A never shows in user B's inbox or count, and B can't publish or delete it.
- Component tests for `ContributeButton` visibility (owner, visitor, signed-in non-owner, loading, switch off) and the form's validation.

## Phases

Starts after multi-user phase 1.

1. Migration, worker routes, spam checks and rate limiting, worker tests.
2. Contribute form and button, plus the sidebar link.
3. Inbox, publish and reject, the pending badge, the settings switch, the "Contributed by" label.
4. Optional: invite links.

## Later: invite links

For private use with the switch off. A `guest_links` table with `id`, `owner_id`, token hash, label, `expires_at`, `revoked_at`. Created and revoked from a "Guest links" section in the user's own settings under `/api/guest-links` (signed-in user, own links only). The form at `/u/:handle/contribute/:token` posts the token with the submission, and the worker checks it in place of the captcha. Store a hash, never the token itself. The label shows in the inbox ("from Grandma's link"). Someone you'd invite regularly can get an account in `local` mode instead, so links are for one-off contributors.

## Later: email

Cloudflare's email sending on the free plan only reaches verified destination addresses in your account. Sending to arbitrary recipients needs Workers Paid ([pricing](https://developers.cloudflare.com/email-service/platform/pricing/)). Two consequences:

- **Notify the owner of a new contribution.** The owner's address can be a verified destination, so this works on the free plan. It needs a `send_email` binding and a per-user opt-in. Self-hosted instances without it simply skip the notification.
- **Email the guest their edit link.** Needs Workers Paid or a third-party provider (Resend, Postmark or similar) behind a small `sendEmail(to, subject, body)` interface, off unless configured, like the captcha hook. The form gets an optional email field. The address is used once to send the link and is never stored. This changes the privacy position ("collect nothing else"), so the form says so, and the provider becomes another processor to mention in the privacy note. The on-screen link stays the default.

## Not planned

- Guests editing existing recipes.
- Guest accounts or sign-in.
- Images from guests.
- Auto-publishing without review.
