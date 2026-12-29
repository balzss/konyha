# Roadmap

Suggested order: client-only mode, then the guest contribution and multi-user follow-ups as needed. The project site comes last, once the architecture is final, because its docs and demo describe it.

## Guest contributions follow-ups

Guest contributions have shipped: guests submit a recipe to one user's page, and the user reviews it in a Contributions inbox before anything goes live. What's left is below.

### Later

- **Guest edit and withdraw link.** Left out until real guests have used the form, since the right workflow may differ. The earlier design: the guest gets a secret link after submitting, stored only as a hash in a `token_hash` column (a new migration). `GET`, `PUT` and `DELETE /api/contributions/by-token/:token` are public writes, with the same validation, caps and `rateLimit` as submit. `publishContribution` succeeds only if `updated_at` still matches what the owner previewed, and the inbox shows "Updated by guest, review again". An `EditContributionPage` at `/contribute/edit/:token` reuses the form with a withdraw button, and the thank-you state shows the link with a copy button and says it's the only way back. The link dies when the row is published or rejected, and the edit page says the submission is no longer pending. Existing links should keep working when the switch is off.
- **Invite links**, for private use with the switch off. A `guest_links` table with `id`, `owner_id`, token hash, label, `expires_at`, `revoked_at`. Created and revoked from a "Guest links" section in settings under `/api/guest-links` (signed-in user, own links only). The form at `/u/:handle/contribute/:token` posts the token with the submission, and the worker checks it in place of the captcha. The label shows in the inbox. Someone you'd invite regularly can get a `local` account instead, so links are for one-off contributors.
- **Email.** Cloudflare's free plan only sends to verified destination addresses in your account. Sending to anyone else needs Workers Paid ([pricing](https://developers.cloudflare.com/email-service/platform/pricing/)) or a provider such as Resend or Postmark.
  - Notify the owner of a new contribution. The owner's address can be a verified destination, so this works on the free plan. It needs a `send_email` binding and a per-user opt-in. Instances without it skip the notification.
  - Email the guest, such as their edit link once that exists, or the outcome of the review. Needs a provider behind a small `sendEmail(to, subject, body)` interface, off unless configured. The form gets an optional email field, used once and never stored. That changes the privacy position, so the form says so, and the provider becomes another processor to name in the privacy note. The on-screen link stays the default.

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

## Self-hosting follow-ups

- **Publish a Docker image to GHCR from CI,** or keep shipping only the Dockerfile. CI has no publish step today.
- **`TRUSTED_PROXY_HEADER` docs.** The README row covers login and contribution limits. A wrong value makes every visitor share one IP (limits trip for everyone) or lets visitors spoof one (limits are bypassed). Check the README says how to set it for each proxy (`CF-Connecting-IP` on Cloudflare, the proxy's own header elsewhere).
- **D1 and SQLite drift.** Type coercion, `batch` semantics and error shapes can differ. The shared suites on both adapters are the guard, and `sql.js` joins them with client mode.
