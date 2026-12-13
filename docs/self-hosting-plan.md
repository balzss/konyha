# Self-hosting plan

Goal: let other people run knyh on their own server (Docker, Node, SQLite) without Cloudflare. Cloudflare Workers stays a supported deploy target. Nothing here is implemented yet.

Estimated size: 600 to 900 lines added or touched across about 20 files. One PR, or two if auth is split out. Without the password mode and login page it drops to 400 to 500 lines.

## Step 0: unify the name (do this first)

The repo, package, Worker, D1 database, and localStorage key say `knyh`. The UI, PWA manifest, domain, and OG card say `KONYHA`. The README has to explain that "KNYH" is pronounced "KONYHA". Rename the internals to match the user-facing name before this work adds Docker image names and env vars that would bake in `knyh`.

- **Rename:** README, docs, and `CLAUDE.md` text; the repo; `package.json` name; the `wrangler.jsonc` Worker name; the `knyh-theme` localStorage key (read the old key once and copy its value, so existing users keep their theme); the `db:*` script names. About 17 files, mostly find and replace.
- **Careful with `wrangler.jsonc`:** renaming the Worker `name` deploys a new Worker, so the custom domain needs re-pointing. `database_name` can change without losing data because the `database_id` is what binds the database, but confirm that on a non-production check before renaming. The `db:*` scripts pass the database name, so they must change together with it.
- **Skip:** test fixtures such as `https://knyh.test`. They're internal and harmless.
- **Search visibility:** "konyha" is a common Hungarian word and a common name for recipe projects. Consider a qualifier such as `konyha-recipes` for the repo and package name, and keep "KONYHA" in the UI.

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
| `@cf-wasm/og` | `worker/og.ts` | Node entry of the same package, or satori plus resvg. Check what the package ships for Node first. |
| Cloudflare Access JWT | `worker/auth.ts` | Pluggable `isEditor` (see Auth) |
| Custom domain, `TEAM_DOMAIN`, `POLICY_AUD`, `database_id` | `wrangler.jsonc` | Move out of the committed config so forks don't inherit them |
| Workers vitest pool | `vitest.config.ts`, `test/worker/setup.ts` | Second Node config running the same suites against SQLite |

## Steps

1. **`Db` interface.** Define the subset the code already uses: `prepare().bind().all()/first()/run()` and `batch()`. Retype `worker/db/*.ts` and `worker/api.ts`. The D1 binding satisfies it as-is, so the Cloudflare build keeps working after this step.
2. **SQLite adapter.** Wrap `better-sqlite3` to match `Db`. `batch()` runs inside a transaction. Add a migration runner that applies `migrations/*.sql` in order and records what ran.
3. **Assets and HTML rewrite.** Add an `assets` interface to `Env`. Replace `HTMLRewriter` with a string-based rewrite so both runtimes use one code path. Update `og.ts` to load fonts and images through `assets`.
4. **Node entry.** `server/index.ts`: open the DB, run migrations, mount the Hono app, serve `dist/` with SPA fallback, read config from env vars (`PORT`, `DB_PATH`, `AUTH_MODE`, and so on).
5. **Auth modes.** Make `isEditor` switch on `AUTH_MODE`:
   - `cloudflare-access`: current behavior.
   - `trusted-header`: trust a header such as `Remote-User` set by Authelia, Authentik, or Pocket ID. Only safe when the proxy is the sole way in. The docs must say so.
   - `password`: a single `EDITOR_PASSWORD` that issues a signed session cookie. Needs a login route, a login page in `src/`, and `en` and `hu` strings in `messages/`. Make this the Docker default.
   - `none`: public read-only site.
   Keep `sameOriginWrites` for the cookie-based modes.
6. **Packaging.** `Dockerfile` (multi-stage: build, then slim runtime), `docker-compose.yml` with one volume for the SQLite file, `.dockerignore`.
7. **Tests.** Add a Node vitest config that runs the existing `test/worker/*` suites against the SQLite adapter. Check how much of `test/worker/helpers.ts` and `setup.ts` depends on `cloudflare:test`. This is the biggest unknown. Add tests for each auth mode.
8. **Config cleanup.** Move the personal domain, `TEAM_DOMAIN`, `POLICY_AUD`, and D1 `database_id` into an example file or documented vars. Update `.dev.vars.example`.
9. **Docs.** Split the README deploy section into "Cloudflare" and "Docker". Cover env vars, each auth mode and its trust assumptions, reverse proxy and TLS (Caddy or Traefik example), and backups (copy the SQLite file, or use Litestream).

## Risks and open questions

- Test portability (step 7) could grow the estimate.
- D1 and SQLite can differ in edge cases (type coercion, `batch` semantics, error shapes). Running the shared suites on both adapters is the guard.
- `@cf-wasm/og` Node support is unverified.
- `trusted-header` is easy to misconfigure. Decide whether to ship it in the first version or document it as a recipe only.
- Decide whether `password` mode needs rate limiting on the login route.
- Decide whether to publish an image to a registry (GHCR) from CI, or only ship the Dockerfile.

## Suggested order if split into PRs

0. Step 0 (the rename), as its own small PR before anything else.
1. Steps 1 to 4, 6, 7 (Node target with `cloudflare-access` and `none`), plus steps 8 and 9 for what exists.
2. Step 5 (`password` and `trusted-header`), with the login page, tests, and docs.
3. Browser-only GitHub Pages demo (see below). It depends on the `Db` interface from step 1, so it comes last.

## Optional: browser-only demo on GitHub Pages

A demo build where visitors can try editing without a backend. Do it after the self-hosting PRs. Before the `Db` interface exists it would mean reimplementing about 800 lines of API and DB logic on `localStorage`, which would drift from the real app.

Right now, add README screenshots or a short GIF plus a link to the live site. That covers most of the value for little work, and the live site is already a read-only demo because anyone can browse it.

**Approach.** Every frontend request goes through `api()` in `src/lib/api.ts`. In the demo build, `api()` calls the Hono app directly through `app.request()` instead of `fetch`. The app runs on `sql.js` (SQLite compiled to WASM) behind the `Db` interface, so the demo uses the same routes, SQL, and migrations as the real app.

**Storage.** `localStorage` caps at about 5 MB and stores strings only, and a base64 SQLite file hits that limit quickly. Persist the exported DB to IndexedDB instead. `idb-keyval` is already a dependency. Seed from `db/seed.sql` on first load and add a "reset demo" button.

**Adjustments**
- Build variant, not a fork: `VITE_DEMO=true`.
- Hide the share option. `/r/:id` link previews and `og.png` need the Worker and don't exist in the demo.
- Treat every visitor as an editor and show a banner saying changes stay in their browser.
- GitHub Pages serves under `/<repo>/`, so set Vite's `base`. Fix deep-link refreshes with a copied `404.html` or hash routing.
- Check the PWA and service worker config in `vite.config.ts` so a cached demo shell can't conflict with the real app on a shared origin.
- Import and export should work unchanged.
- Add a GitHub Actions workflow that builds with `VITE_DEMO=true` and publishes to Pages.

**Size.** About 200 to 350 lines on top of the plan. The WASM bundle adds roughly 1 MB.

**Check first.** The seed data is published with the demo. Confirm `db/seed-data.json` has only recipes you're happy to make public.
