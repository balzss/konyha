# Roadmap

Suggested order: client-only mode, then the project site, then the self-hosting item. The site comes after client mode because its docs and demo describe the final architecture.

## Client-only mode (also the GitHub Pages demo)

A mode with no backend. The whole app runs in the browser and the data stays in that browser. The same build serves a hosted demo on GitHub Pages and anyone who wants to host it as plain static files.

Until it ships, add README screenshots or a short GIF plus a link to the live site.

### Approach

Every frontend request goes through `api()` in `src/lib/api.ts`. In client mode, `api()` calls the Hono app directly through `app.request()` instead of `fetch`. The app runs on `sql.js` (SQLite compiled to WASM) behind the `Db` interface, so this mode uses the same routes, SQL and migrations as the real app. Without that, it would mean reimplementing the API and DB logic on `localStorage`, which would drift from the real app.

**Storage.** `localStorage` caps at about 5 MB and stores strings only, and a base64 SQLite file hits that quickly. Persist the exported DB to IndexedDB. `idb-keyval` is already a dependency.

### Differences from the server modes

- **Fixed identity.** One implicit user is owner and admin. There's no sign-in, handle or signup link. The private and public split means nothing here, so show a single "ready" status. Decide which stored value it maps to when someone exports and imports into a server instance. `ready_private` is the safer default.
- **Routing past the multi-user frontend.** The client build needs a constant session with `signedIn` and `isAdmin` true, and a `/` that goes straight to the single user's page. Check `getUserUrl` and every `/u/:handle` link assumption (`usePageOwner`, `useSession`, `EditorOnly`).
- **No sharing.** Hide the share option. `/r/:id` link previews and `og.png` need the server. Guest contributions don't exist.
- **Data lives in one browser.** No sync across devices, and browsers can evict storage, including Safari for sites that go unused for a while. Recommend installing the app to the home screen. Make export the backup path: put it prominently in settings, call `navigator.storage.persist()`, and show a "last exported" hint.
- **Multiple tabs.** Each tab holds its own in-memory database and writes it back to IndexedDB, so the last tab to write overwrites the others. Use a Web Lock or a `BroadcastChannel` reload to prevent that.
- **Routing on static hosting.** There's no SPA fallback, so the client build uses `createHashRouter` and deep links survive a refresh. GitHub Pages serves under `/<repo>/`, so set Vite's `base`. The server build keeps `createBrowserRouter`, with `basename` set from `import.meta.env.BASE_URL`.
- **Shared origin.** Every site under `user.github.io` shares one origin, so another project on the same account could read the IndexedDB data. Namespace the database name, and note in the docs that a custom domain avoids the overlap.
- **Build flag.** A compile-time `VITE_MODE=client`, not an `AUTH_MODE` env var, because there's no server to read one. Turn off `VitePWA` and the `cloudflare()` plugin in this build, so a cached shell can't take over a shared origin (`start_url: '/'` and `navigateFallback` would otherwise cover the whole site scope).
- **Hosting.** Any static host works. The Pages workflow is under the project site below.

### Demo variant

The same build with seed data from `db/seed.sql` on first load, a banner saying changes stay in the visitor's browser, and a "reset demo" button. Seed it with synthetic recipes only. Confirm `db/seed-data.json` has only recipes you're happy to make public before publishing.

### Guards

Run the shared worker suites against `sql.js` as well as `better-sqlite3`, and build client mode in CI, so the browser database can't drift from the server one.

## Project site (landing page, docs and demo on GitHub Pages)

One Pages deployment holds the landing page, the user docs and the demo. They are two builds published as one artifact:

| Path | Content | Built from |
|---|---|---|
| `/` | Landing page: hero, feature list, screenshots, links to GitHub and the demo | `site/` |
| `/docs/...` | Getting started, Docker install, auth modes, static hosting, Cloudflare | `site/` |
| `/manifesto` | Manifesto (optional) | `site/` |
| `/demo/` | Client-mode demo app | the main app, `VITE_MODE=client` |

**Site.** `site/` is an Astro Starlight project, separate from the app, so marketing and docs routes stay out of `src/` and its layering rules. Starlight gives docs, search, sidebar and dark mode, and the landing page uses its splash template. User docs live in `site/src/content/docs/`. The README deploy section shrinks to a short summary and a link to the docs.

**Demo base path.** Build the demo with `--base /<repo>/demo/`. The router changes are in the client-only section.

**Workflow.** A `pages.yml`, separate from `ci.yml`, runs on push to `main` or on release tags:
1. Build `site/` into `site/dist`.
2. Build the demo with `VITE_MODE=client` and `--base /<repo>/demo/`.
3. Copy the demo output into `site/dist/demo`.
4. Upload with `actions/upload-pages-artifact` and deploy with `actions/deploy-pages`.

Set the repository's Pages source to "GitHub Actions". The base path comes from the repository name, so a fork only needs Pages enabled. The Cloudflare deploy is separate, and this workflow only touches Pages. With a custom domain, the base paths become `/` and `/demo/` and nothing else changes.

**Screenshots.** A Playwright script drives the demo build with the seed data and writes light and dark PNGs to `site/public/screenshots/`. Commit the output and re-run it on a release, not on every push. The README reuses the same images.

**Order.** Start after client mode, so the docs and screenshots don't need rewriting. The landing page and docs don't technically depend on it, so if that changes, they can ship first with the demo link marked "coming soon".

**Open questions.** Starlight or hand-built Astro (Starlight unless the landing page needs a very custom look). Whether the manifesto is part of the first version.

## Self-hosting

- **Publish a Docker image to GHCR from CI,** or keep shipping only the Dockerfile. CI builds and smoke-tests the image but has no publish step.
