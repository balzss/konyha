# Roadmap

Suggested order: the project site, then the self-hosting item. Client-only mode is built and published as a demo on GitHub Pages, so the site's docs can describe the final architecture.

## Client-only mode (done)

`npm run build:client` produces a static site in `dist-client/` with no backend. The whole app runs in the browser and the data stays in that browser. Any static host serves it, from the root or from a subpath. A self-hosted build opens empty. The published demo is the same build with `npm run build:demo`, which adds one sample recipe on a first visit (`VITE_SAMPLE_RECIPE`, `src/lib/sample-recipe.ts`), so visitors can see a saved recipe. There is no banner or reset button.

### How it works

- `api()` in `src/lib/api.ts` calls the Hono app in-process through `app.request()` when `VITE_MODE=client`, so the build uses the same routes, SQL and migrations as the server. `src/lib/local-backend.ts` builds the app, and `src/lib/browser-backend.ts` supplies the WASM and storage.
- The database is SQLite on `sql.js` behind the `Db` interface (`shared/sqljs-db.ts`). The file is saved to IndexedDB shortly after each change and when the page is hidden. Migrations run when it opens, so an app update migrates an older file.
- One implicit user owns everything (`FIXED_IDENTITY` in `worker/auth.ts`). It is never set by a server config.
- The router is a hash router and the base is relative (`--base ./`), so deep links survive a refresh and the build works from any path. IndexedDB, the Web Lock and the "last exported" key are named after the path the app is served from, so sites on one origin don't collide.
- `cloudflare()` is left out of this build. `VitePWA` stays, with a relative manifest and scope, so the demo installs as a PWA and its service worker only controls its own folder. The TanStack persisted cache is off, since the data already lives in IndexedDB.

### What differs from the server modes

- No sign-in, handle, users, contributions or share links. Share offers text and image only.
- One "ready" status, stored as `ready_private`, so an export imports into a server instance as private.
- The data lives in one browser. There is no sync, and a browser may clear storage. The app asks the browser to keep it (`navigator.storage.persist()`), and Settings shows when the data was last exported, which is the backup path.
- Only one tab writes at a time (a Web Lock). A second tab shows a notice and a Try again button.

### Guards

CI builds client mode, checks that `dist-client/index.html`, `sw.js` and `manifest.webmanifest` exist. The shared worker suites also run against `sql.js` (the `worker-sqljs` Vitest project), so the browser database can't drift from the server one.

### Left to check

Not yet confirmed in a real browser: the unsaved-changes prompt on back navigation when editing an existing recipe, the bulk "mark ready" action and its toast, and the "Last exported" line after an export.

## Project site (landing page, docs and demo on GitHub Pages)

One Pages deployment holds the landing page, the user docs and the demo. They are two builds published as one artifact. `.github/workflows/pages.yml` already publishes the demo at `/demo/` and puts a redirect to it at `/`, which the landing page replaces once `site/` exists. The Pages source must be set to "GitHub Actions" in the repository settings.

| Path | Content | Built from |
|---|---|---|
| `/` | Landing page: hero, feature list, screenshots, links to GitHub and the demo | `site/` |
| `/docs/...` | Getting started, Docker install, auth modes, static hosting, Cloudflare | `site/` |
| `/manifesto` | Manifesto (optional) | `site/` |
| `/demo/` | The client-mode app with one sample recipe | the main app, `npm run build:demo` |

**Site.** `site/` is an Astro Starlight project, separate from the app, so marketing and docs routes stay out of `src/` and its layering rules. Starlight gives docs, search, sidebar and dark mode, and the landing page uses its splash template. User docs live in `site/src/content/docs/`. The README deploy section shrinks to a short summary and a link to the docs.

**Demo path.** The client build's base is relative, so it needs no per-repository base. Copy `dist-client/` to `site/dist/demo/`.

**Workflow.** A `pages.yml`, separate from `ci.yml`, runs on push to `main` or on release tags:
1. Build `site/` into `site/dist`.
2. Run `npm run build:demo`.
3. Copy `dist-client` into `site/dist/demo`.
4. Upload with `actions/upload-pages-artifact` and deploy with `actions/deploy-pages`.

Set the repository's Pages source to "GitHub Actions". The Cloudflare deploy is separate, and this workflow only touches Pages.

**Screenshots.** A Playwright script drives the demo build, imports a small JSON file of synthetic recipes for more variety than the one sample, and writes light and dark PNGs to `site/public/screenshots/`. Commit the output and re-run it on a release, not on every push. The README reuses the same images, plus a link to the live site.

**Open questions.** Starlight or hand-built Astro (Starlight unless the landing page needs a very custom look). Whether the manifesto is part of the first version.

## Self-hosting

- **Publish a Docker image to GHCR from CI,** or keep shipping only the Dockerfile. CI builds and smoke-tests the image but has no publish step.
