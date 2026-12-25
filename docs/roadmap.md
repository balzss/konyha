# Roadmap

Suggested order: user removal (the only gap in what exists today), guest contributions, client-only mode, then the other multi-user follow-ups as needed. The project site comes last, once the architecture is final, because its docs and demo describe it.

## Guest contributions

Visitors submit a recipe to one user's collection. Nothing goes live until that user approves it. Needs `rateLimit` (done) and per-user ownership (done).

### Decisions

- **Submit, don't edit.** Guests send a new recipe and never touch existing ones.
- **A contribution goes to one user.** The form lives on that user's page. Only that user sees it in their inbox. The admin has no special access.
- **Pending submissions live in their own table**, not in `recipes`. A flag on `recipes` would make every public read (lists, tags, search, export, link previews) remember to filter it.
- **Review state is not a recipe status.** `status` tracks cooking progress and visibility. An approved guest recipe can still be in development.
- **Approved recipes are normal recipes** owned by that user, with a nullable `guest_name` and a "Contributed by" label. There is no separate guest section.
- **Guest edit link.** After submitting, the guest gets a secret link to their pending submission. They can edit or withdraw it until the owner reviews it. The link dies when the submission is published or rejected (the row is deleted), or after 30 days. A published recipe is never editable by a guest.
- **Open form first.** A "Contribute a recipe" button for visitors who aren't the page owner, behind spam protection, with an on/off switch in the user's settings.

### Data model

New migration (next free number, currently `0009`), `NNNN_contributions.sql`:

- `recipes.guest_name TEXT`, nullable, set on approval.
- `contributions`: `id`, `owner_id`, `guest_name`, `data` (JSON, the `RecipeDraft` fields a guest can fill in), `token_hash` (unique), `created_at`, `updated_at`.
- `users.accepts_contributions`, default off. `GET /api/users/:handle` is public, so the UI reads the switch from there.

Guests fill in title, ingredients, instructions, notes, total time, yield and their name. Tags and status stay with the owner.

### Worker

- `worker/db/contributions.ts`: `createContribution`, `listContributions`, `countContributions`, `deleteContribution`, `publishContribution`. Re-export from `worker/db/index.ts`. Every query takes the owner id.
- `publishContribution` creates the recipe and deletes the submission in one `db.batch`, so a submission can't be published twice.
- Routes in `worker/api.ts`:
  - `POST /api/users/:handle/contributions`: public. Needs the user's switch on, an empty honeypot, a plausible fill time, a valid captcha token (when one is configured) and a rate-limit pass.
  - `GET /api/contributions`, `GET /api/contributions/count`, `DELETE /api/contributions/:id`: signed-in user, own submissions only.
  - `POST /api/contributions/:id/publish`: signed-in user, own submissions only. Body: `{ status: 'ready_public' | 'development' }`.
  - `GET`, `PUT` and `DELETE /api/contributions/by-token/:token`: public. The token is hashed and looked up. Edits use the same validation, caps and `rateLimit` as submit. An expired or missing row returns 404. `publishContribution` only succeeds if `updated_at` still matches what the owner previewed, so a guest edit during review isn't lost silently.
  - The submit response returns the raw token once. Only the hash is stored.
  - Pending rows older than 30 days are purged on a schedule or opportunistically on submit.
- Add explicit `PUBLIC_WRITES` entries next to `PUBLIC_READS` for the submit and by-token routes, with a comment saying why. These are the only writes open to visitors. `sameOriginWrites` still applies.
- Validate with zod, reusing `normalizeIngredients` and the limits from `shared/ingredients`. The name is trimmed and capped at 100 characters.
- Optional captcha: a `verifyCaptcha(token, ip)` hook with a provider interface. Turnstile is one implementation (`TURNSTILE_SECRET` in `Env`, the site key as a var, Cloudflare's always-pass test keys locally). Off unless configured.

### Abuse protection

- A hidden honeypot field and the time the form loaded, both checked on the worker. The timestamp is best effort, since a client can fake it.
- Rate limit per IP on the submit route through `rateLimit`.
- Hard caps: payload size (about 20 KB), field lengths, number of ingredient groups and instruction steps, and pending submissions per user (for example 50). Over the cap, the form says submissions are closed for now.
- The user's switch closes their form instantly.
- Submitted text renders as plain text everywhere. No HTML or markdown rendering of guest input without a sanitizing step.

### Frontend

New folder `src/features/contributions/`:

- `ContributePage.tsx`: public route `/u/:handle/contribute`. A small form: name, title, ingredients, instructions, notes, total time, yield, the honeypot and the captcha widget when configured. It doesn't reuse the edit form, which is built around edit mode and tags. It says the name will be shown publicly next to the recipe. After submitting, a thank-you state says the recipe will appear once reviewed.
- `EditContributionPage.tsx`: public route `/contribute/edit/:token`. Reuses the contribute form, prefilled, with a withdraw button (confirm dialog). The thank-you state shows the link prominently with a copy button and says it's the only way back, since no email is collected.
- `ContributionsPage.tsx`: the inbox at `/contributions`, wrapped in `EditorOnly`. Each submission has a read-only preview and three actions:
  - **Publish**: creates the recipe as `ready_public`.
  - **Open in editor**: creates it as `development`, then opens the normal edit page. This reuses the edit form for "edit then approve".
  - **Reject**: deletes the submission, with the existing confirm dialog.
- `use-contributions.ts`, `use-submit-contribution.ts`: TanStack Query hooks through `api()`.
- `ContributeButton.tsx` in `features/recipes/components/`, next to `NewRecipeButton`:
  - Shown only when the viewer isn't the page owner, the session has loaded and the owner's switch is on. Signed-in users viewing someone else's page see it too.
  - While the session loads, it holds its space invisibly, like `NewRecipeButton`.
  - Uses the `outline` or `ghost` variant so visitors aren't pushed.
  - `NewRecipeButton` is desktop only and `BottomNav` returns `null` for signed-out visitors, so add a "Contribute a recipe" link in `AppSidebar` for non-owners. That covers phones.
- Owner side: a "Contributions" entry in `AppSidebar` (signed-in block) with a pending count badge, and a switch in `SettingsPage`.
- Recipe page: show "Contributed by {name}" when `guestName` is set. Add `guestName` to the recipe type in `shared/types.ts` and keep it out of `RecipeDraft` so the edit form doesn't overwrite it.
- Strings in both languages. Page titles use `usePageTitle`. Spacing follows the 4 px grid.

### Check while building

- `shared/import-validation` and `worker/db/transfer.ts`: export and import carry `recipes.guest_name`. Pending contributions are not exported.
- `worker/og.ts` and `worker/recipe-html.ts`: link previews don't mention the guest name by default.
- `isValidDatabaseSchema` accepts the new column.
- Visitors only see `ready_public` recipes, so publish defaults to it.
- In `none` and `client` modes nobody can sign in to review an inbox, so the switch is hidden and forced off.

### Data and privacy

The edit token is stored only as a hash. The guest name is the only personal data collected, and it's shown publicly next to the approved recipe, so the form says so. Collect nothing else, such as an email. The rate limiter keeps the client IP in a counter row for the length of the window, then deletes it. A configured captcha provider processes the visitor's IP and browser signals, so mention it in the site's privacy note if there is one. If someone asks for their name to be removed, the recipe's owner clears `guest_name` or deletes the recipe. GDPR applies if there are EU visitors, and the person running the instance is the data controller. A quick Privacy check is enough before turning the form on.

### Tests

- `test/worker/`: the public submit works with a valid token and the switch on. It fails with the switch off, a filled honeypot, a too-fast submit, a bad captcha token when one is configured, an oversized payload, or the pending cap reached. Owner-only routes return 401 without a session. Publish creates one recipe and removes the submission. Pending submissions never appear in recipe lists or export.
- By-token routes: edit and withdraw work with the right token and fail with a wrong, expired or already-published one. Edits respect the same caps and rate limit. Publish fails after a concurrent guest edit.
- Isolation: a contribution to user A never shows in user B's inbox or count, and B can't publish or delete it (add to `test/worker/ownership.test.ts`).
- Component tests for `ContributeButton` visibility (owner, visitor, signed-in non-owner, loading, switch off) and the form's validation.

### Phases

1. Migration, worker routes, spam checks, rate limiting, worker tests.
2. Contribute form and button, plus the sidebar link.
3. Inbox, publish and reject, the pending badge, the settings switch, the "Contributed by" label.

### Later

- **Invite links**, for private use with the switch off. A `guest_links` table with `id`, `owner_id`, token hash, label, `expires_at`, `revoked_at`. Created and revoked from a "Guest links" section in settings under `/api/guest-links` (signed-in user, own links only). The form at `/u/:handle/contribute/:token` posts the token with the submission, and the worker checks it in place of the captcha. The label shows in the inbox. Someone you'd invite regularly can get a `local` account instead, so links are for one-off contributors.
- **Email.** Cloudflare's free plan only sends to verified destination addresses in your account. Sending to anyone else needs Workers Paid ([pricing](https://developers.cloudflare.com/email-service/platform/pricing/)) or a provider such as Resend or Postmark.
  - Notify the owner of a new contribution. The owner's address can be a verified destination, so this works on the free plan. It needs a `send_email` binding and a per-user opt-in. Instances without it skip the notification.
  - Email the guest their edit link. Needs a provider behind a small `sendEmail(to, subject, body)` interface, off unless configured, like the captcha hook. The form gets an optional email field, used once and never stored. That changes the privacy position, so the form says so, and the provider becomes another processor to name in the privacy note. The on-screen link stays the default.

### Not planned

- Guests editing existing recipes.
- Guest accounts or sign-in.
- Images from guests.
- Auto-publishing without review.

## Client-only mode (also the GitHub Pages demo)

A mode with no backend. The whole app runs in the browser and the data stays in that browser. The same build serves a hosted demo on GitHub Pages and anyone who wants to host it as plain static files.

Until it ships, add README screenshots or a short GIF plus a link to the live site.

### Approach

Every frontend request goes through `api()` in `src/lib/api.ts`. In client mode, `api()` calls the Hono app directly through `app.request()` instead of `fetch`. The app runs on `sql.js` (SQLite compiled to WASM) behind the `Db` interface, so this mode uses the same routes, SQL and migrations as the real app. Without that, it would mean reimplementing about 800 lines of API and DB logic on `localStorage`, which would drift from the real app.

**Storage.** `localStorage` caps at about 5 MB and stores strings only, and a base64 SQLite file hits that quickly. Persist the exported DB to IndexedDB. `idb-keyval` is already a dependency.

### Differences from the server modes

- **Fixed identity.** One implicit user is owner and admin. There's no sign-in, handle or signup link. The private and public split means nothing here, so show a single "ready" status. Decide which stored value it maps to when someone exports and imports into a server instance. `ready_private` is the safer default.
- **Routing past the multi-user frontend.** The app now has `/u/:handle` routes, `usePageOwner`, `useSession` and `EditorOnly`. The client build needs a constant session with `signedIn` and `isAdmin` true, and a `/` that goes straight to the single user's page. Check `getUserUrl` and every `/u/:handle` link assumption before choosing hash routing.
- **No sharing.** Hide the share option. `/r/:id` link previews and `og.png` need the server. Guest contributions don't exist.
- **Data lives in one browser.** No sync across devices, and browsers can evict storage, including Safari for sites that go unused for a while. Recommend installing the app to the home screen. Make export the backup path: put it prominently in settings, call `navigator.storage.persist()`, and show a "last exported" hint.
- **Multiple tabs.** Each tab holds its own in-memory database and writes it back to IndexedDB, so the last tab to write overwrites the others. Use a Web Lock or a `BroadcastChannel` reload to prevent that.
- **Routing on static hosting.** There's no SPA fallback. Fix deep-link refreshes with hash routing or a copied `404.html`. GitHub Pages serves under `/<repo>/`, so set Vite's `base`.
- **Hosting.** Any static host works. The repo ships a workflow that builds with `base` set from the repository name, so a fork only needs Pages enabled.
- **Shared origin.** Every site under `user.github.io` shares one origin, so another project on the same account could read the IndexedDB data. Namespace the database name, and note in the docs that a custom domain avoids the overlap.
- **Build flag.** A compile-time `VITE_MODE=client`, not an `AUTH_MODE` env var, because there's no server to read one. Turn off `VitePWA` and the `cloudflare()` plugin in this build, so a cached shell can't take over a shared origin (`start_url: '/'` and `navigateFallback` would otherwise cover the whole site scope).

### Demo variant

The same build with seed data from `db/seed.sql` on first load, a banner saying changes stay in the visitor's browser, and a "reset demo" button. Seed it with synthetic recipes only. Confirm `db/seed-data.json` has only recipes you're happy to make public before publishing.

### Guards

Run the shared worker suites against `sql.js` as well as `better-sqlite3`, and build client mode in CI, so the browser database can't drift from the server one.

### Size

About 200 to 350 lines, plus the multi-user frontend changes above, which the earlier estimate didn't count. The WASM bundle adds roughly 1 MB.

## Project site (landing page, docs and demo on GitHub Pages)

One Pages deployment holds the landing page, the user docs and the demo. They are two builds published as one artifact:

| Path | Content | Built from |
|---|---|---|
| `/` | Landing page: hero, feature list, screenshots, links to GitHub and the demo | `site/` |
| `/docs/...` | Getting started, Docker install, auth modes, static hosting, Cloudflare | `site/` |
| `/manifesto` | Manifesto (optional) | `site/` |
| `/demo/` | Client-mode demo app | the main app, `VITE_MODE=client` |

**Site.** `site/` is an Astro Starlight project, separate from the app, so marketing and docs routes stay out of `src/` and its layering rules. Starlight gives docs, search, sidebar and dark mode, and the landing page uses its splash template. User docs live in `site/src/content/docs/`. The README deploy section shrinks to a short summary and a link to the docs.

**Demo changes on a shared origin.**
- `createBrowserRouter` in `src/app/router.tsx` has no `basename`. Pass `import.meta.env.BASE_URL` and build with `--base /<repo>/demo/`. Use `createHashRouter` in the client build so deep links survive a refresh. Revisit this if shareable `/demo/r/<id>` links matter.
- Turn off `VitePWA` and the `cloudflare()` plugin when `VITE_MODE=client`.

**Workflow.** A `pages.yml`, separate from `ci.yml`, runs on push to `main` or on release tags:
1. Build `site/` into `site/dist`.
2. Build the demo with `VITE_MODE=client` and `--base /<repo>/demo/`.
3. Copy the demo output into `site/dist/demo`.
4. Upload with `actions/upload-pages-artifact` and deploy with `actions/deploy-pages`.

Set the repository's Pages source to "GitHub Actions". The Cloudflare deploy is separate, and this workflow only touches Pages. With a custom domain, the base paths become `/` and `/demo/` and nothing else changes.

**Screenshots.** A Playwright script drives the demo build with the seed data and writes light and dark PNGs to `site/public/screenshots/`. Commit the output and re-run it on a release, not on every push. The README reuses the same images.

**Order.** Start after every architecture decision is final, including client mode, so the docs and screenshots don't need rewriting. The landing page and docs don't technically depend on client mode, so if that changes, they can ship first with the demo link marked "coming soon".

**Open questions.** Starlight or hand-built Astro (Starlight unless the landing page needs a very custom look). Hash routing or a `404.html` copy for the demo. Whether the manifesto is part of the first version.

## Multi-user follow-ups

- **Removing users.** The one real gap. `0008_auth.sql` cascades sessions and tokens on user delete, but user data tables (`recipes`, `tags`, `ideas`, `knowledge_entries`, shopping list) have no `ON DELETE` rule on `owner_id`, and there is no delete-user route. Decide what happens to a removed user's data (delete it, or hand it to the admin), then add an admin route, a confirm dialog and tests in `test/worker/ownership.test.ts`. This is also the GDPR erasure path, so run a Privacy check. Until then, revoking proxy access or a `local` session blocks sign-in and leaves the data in place.

## Self-hosting follow-ups

- **Publish a Docker image to GHCR from CI,** or keep shipping only the Dockerfile. CI has no publish step today.
- **`TRUSTED_PROXY_HEADER` docs.** A wrong value makes every visitor share one IP (limits trip for everyone) or lets visitors spoof one (limits are bypassed). Check the README says how to set it for each proxy (`CF-Connecting-IP` on Cloudflare, the proxy's own header elsewhere).
- **D1 and SQLite drift.** Type coercion, `batch` semantics and error shapes can differ. The shared suites on both adapters are the guard, and `sql.js` joins them with client mode.
