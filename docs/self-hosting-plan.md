# Self-hosting plan

Goal: let other people run Konyha on their own server (Docker, Node, SQLite) without Cloudflare. Docker is the primary, documented path. Cloudflare Workers stays a supported, optional deploy target, and nothing in the docs or defaults should present it as the default. Nothing here is implemented yet.

Users, ownership and the `local` accounts mode are in [multi-user-plan.md](multi-user-plan.md). A no-backend `client` mode, which doubles as the GitHub Pages demo, is the last section of this file.

Estimated size: 400 to 500 lines added or touched across about 15 files for the Node target with `cloudflare-access` and `none` (steps 1 to 4, 6, 7). The earlier 600 to 900 line estimate assumed a single shared password. Accounts, ownership and the other auth modes are sized separately, in the multi-user plan and step 5 below.

## Approach

Keep `worker/` as the shared Hono app. Make it depend on small interfaces instead of Cloudflare types, then add a second entry point for Node.

- `worker/index.ts` stays the Cloudflare entry. It passes D1 and `ASSETS` straight through.
- `server/index.ts` is the new Node entry (`@hono/node-server`, `better-sqlite3`, `serveStatic`).
- Both entries share the same routes, SQL, and migrations.

## What is Cloudflare-specific today

| Piece | Where | Replacement |
|---|---|---|
| D1 | `worker/db/*.ts` (about 550 lines), `worker/api.ts` | `Db` interface plus a `better-sqlite3` adapter |
| `ASSETS` fetcher and SPA fallback | `worker/index.ts`, `worker/og.ts` | `assets` abstraction; `serveStatic` on Node |
| `HTMLRewriter` on `/r/:id` | `worker/index.ts` | Runtime-neutral string rewrite, shared by both targets |
| `@cf-wasm/og` | `worker/og.ts` | Import the bare `@cf-wasm/og` instead of `@cf-wasm/og/workerd`. It resolves to the package's Node build under Node, which renders a PNG with the repo's Noto Sans fonts. |
| Cloudflare Access JWT | `worker/auth.ts` | Pluggable `getUser` (see Auth) |
| Rate limiting (needed by login and guest contributions) | not built yet | One `rateLimit` function over `Db`, backed by a counter table (see step 5) |
| Custom domain, `TEAM_DOMAIN`, `POLICY_AUD`, `database_id` | `wrangler.jsonc` | Move out of the committed config so forks don't inherit them |
| Workers vitest pool | `vitest.config.ts`, `test/worker/setup.ts` | Second Node config running the same suites against SQLite |

## Steps

1. **`Db` interface.** Define the subset the code already uses: `prepare().bind().all()/first()/run()` and `batch()`. Retype `worker/db/*.ts` and `worker/api.ts`. The D1 binding satisfies it as-is, so the Cloudflare build keeps working after this step.
2. **SQLite adapter.** Wrap `better-sqlite3` to match `Db`. `batch()` runs inside a transaction. Add a migration runner that applies `migrations/*.sql` in order and records what ran.
3. **Assets and HTML rewrite.** Add an `assets` interface to `Env`. Replace `HTMLRewriter` with a string-based rewrite so both runtimes use one code path. Update `og.ts` to load fonts and images through `assets`.
4. **Node entry.** `server/index.ts`: open the DB, run migrations, mount the Hono app, serve `dist/` with SPA fallback, read config from env vars (`PORT`, `DB_PATH`, `AUTH_MODE`, `ADMIN_IDENTITY`, and so on).
5. **Auth modes.** Replace the boolean `isEditor` with a pluggable `getUser(req, env)` that returns a user or `null` and switches on `AUTH_MODE`. The user model is in the multi-user plan, so this step comes after its phase 1.
   - `cloudflare-access`: current behavior. The Access email is the identity.
   - `trusted-header`: trust a header such as `Remote-User` set by Authelia, Authentik, or Pocket ID. The header value is the identity. Only safe when the proxy is the sole way in. The docs must say so.
   - `local`: built-in accounts with admin-created signup links. This replaces the earlier single `EDITOR_PASSWORD` idea. Needs login and signup routes, pages in `src/`, and `en` and `hu` strings in `messages/`. Make this the Docker default. Details are in the multi-user plan.
   - `none`: public read-only site with one implicit user.

   Proxy modes create a user on first sign-in, so the proxy's policy is the allowlist. A policy that admits anyone is open signup, and the docs must say so. Keep `sameOriginWrites` for the cookie-based modes.

   Add one `rateLimit(key, limit, windowSeconds)` function over `Db`, backed by a small table of counters (`key`, `window_start`, `count`). The same code runs on D1 and SQLite, survives restarts, and needs no Cloudflare binding. Login limits by email and by IP. Signup and guest contributions limit by IP. The client IP comes from the socket address on Node, or from the header named in `TRUSTED_PROXY_HEADER` when a reverse proxy sits in front (`CF-Connecting-IP` on Cloudflare). Expired counter rows are deleted on write.
6. **Packaging.** `Dockerfile` (multi-stage: build, then slim runtime), `docker-compose.yml` with one volume for the SQLite file, `.dockerignore`.
7. **Tests.** Add a Node vitest config that runs the existing `test/worker/*` suites against the SQLite adapter. Only `test/worker/setup.ts` (`env`, `applyD1Migrations`) and `test/worker/helpers.ts` (`env`) import from `cloudflare:`; the suites themselves call `app.request()`. The Node config builds the same env from the SQLite adapter and the step 2 migration runner. The `/r/:id` test needs the string rewrite from step 3, because `HTMLRewriter` only exists in workerd. Add tests for each auth mode.
8. **Config cleanup.** Move the personal domain, `TEAM_DOMAIN`, `POLICY_AUD`, `ADMIN_IDENTITY` and D1 `database_id` into an example file or documented vars. Update `.dev.vars.example`.
9. **Docs.** Restructure the README deploy section with Docker first, static hosting for client mode second, and Cloudflare last as an optional target. Cover env vars, each auth mode and its trust assumptions, the admin and how users get added, reverse proxy and TLS (Caddy or Traefik example), and backups (copy the SQLite file, or use Litestream).

## Risks and open questions

- D1 and SQLite can differ in edge cases (type coercion, `batch` semantics, error shapes). Running the shared suites on both adapters is the guard.
- `trusted-header` is easy to misconfigure. Decide whether to ship it in the first version or document it as a recipe only.
- A wrong `TRUSTED_PROXY_HEADER` makes every visitor share one IP (limits trip for everyone) or lets visitors spoof one (limits are bypassed). The docs must say how to set it for each proxy.
- Decide whether to publish an image to a registry (GHCR) from CI, or only ship the Dockerfile.

## Suggested order if split into PRs

1. Steps 1 to 4, 6, 7 (Node target with `cloudflare-access` and `none`), plus steps 8 and 9 for what exists.
2. Client-only mode (see below). It needs only the `Db` interface from step 1 and a constant implicit user, so it doesn't wait for multi-user. Later PRs keep it working through its CI build.
3. Multi-user phases 1 and 2: users, ownership, `/u/:handle` routing. See [multi-user-plan.md](multi-user-plan.md).
4. The rest of step 5 (`trusted-header` and `local`, plus `rateLimit`), with the login and signup pages, tests, and docs. This is multi-user phase 3.

## Client-only mode (also the GitHub Pages demo)

A mode with no backend. The whole app runs in the browser and the data stays in that browser. The same build serves two purposes: a hosted demo on GitHub Pages, and a mode anyone can host as plain static files. Do it right after the Node target. It needs only the `Db` interface from step 1 and a constant implicit user, so it doesn't wait for multi-user. Without the `Db` interface it would mean reimplementing about 800 lines of API and DB logic on `localStorage`, which would drift from the real app.

Until it ships, add README screenshots or a short GIF plus a link to the live site.

**Approach.** Every frontend request goes through `api()` in `src/lib/api.ts`. In client mode, `api()` calls the Hono app directly through `app.request()` instead of `fetch`. The app runs on `sql.js` (SQLite compiled to WASM) behind the `Db` interface, so this mode uses the same routes, SQL, and migrations as the real app.

**Storage.** `localStorage` caps at about 5 MB and stores strings only, and a base64 SQLite file hits that limit quickly. Persist the exported DB to IndexedDB instead. `idb-keyval` is already a dependency.

**Differences from the server modes**
- **No identity.** One implicit user is owner and admin. There's no sign-in, handle or signup link. The private and public split means nothing here, so show a single "ready" status. Decide which stored value it maps to when someone exports and imports into a server instance. `ready_private` is the safer default.
- **No sharing.** Hide the share option. `/r/:id` link previews and `og.png` need the Worker. Guest contributions don't exist.
- **Data lives in one browser.** There's no sync across devices, and browsers can evict storage, including Safari for sites that go unused for a while. Recommend installing the app to the home screen, which is more durable than a browser tab. Make export the backup path: put it prominently in settings, call `navigator.storage.persist()`, and show a "last exported" hint. Import and export work unchanged.
- **Multiple tabs.** Each tab holds its own in-memory database and writes it back to IndexedDB, so the last tab to write overwrites the others. Use a Web Lock or a `BroadcastChannel` reload to prevent that.
- **Routing.** Static hosting has no SPA fallback. Fix deep-link refreshes with hash routing or a copied `404.html`. GitHub Pages serves under `/<repo>/`, so set Vite's `base`.
- **Hosting.** The output is plain static files, so any static host works, and GitHub Pages is free. The repo ships a workflow that builds with `base` set from the repository name, so a fork only needs Pages enabled.
- **Shared origin.** Every site under `user.github.io` shares one origin, so another project on the same account could read the IndexedDB data. Namespace the database name, and note in the docs that a custom domain avoids the overlap.
- **Build.** A compile-time flag, `VITE_MODE=client`, not an `AUTH_MODE` env var, because there's no server to read one. Check the PWA and service worker config in `vite.config.ts` so a cached shell can't conflict with the real app on a shared origin.

**Demo variant.** The same build with seed data from `db/seed.sql` on first load, a banner saying changes stay in the visitor's browser, and a "reset demo" button. The GitHub Actions workflow builds with the flag and publishes to Pages.

**Guards.** Run the shared worker suites against `sql.js` as well as `better-sqlite3`, and build client mode in CI, so the browser database can't drift from the server one.

**Size.** About 200 to 350 lines on top of the plan. The WASM bundle adds roughly 1 MB.

**Check first.** The seed data is published with the demo. Confirm `db/seed-data.json` has only recipes you're happy to make public.
