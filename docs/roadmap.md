# Roadmap

Client-only mode and the project site are built. The self-hosting item is next.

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

## Project site (done)

One GitHub Pages deployment holds the landing page, the user docs and the demo. `.github/workflows/pages.yml` builds `site/` and the demo and publishes them as one artifact on every push to `main`. The repository's Pages source has to be "GitHub Actions".

| Path | Content | Built from |
|---|---|---|
| `/` | Landing page: hero, feature cards, links to the demo and the docs | `site/` |
| `/getting-started/`, `/install/`, `/usage/`, `/reference/` | Which version to run, install guides, usage guides, auth modes, environment variables, privacy | `site/` |
| `/demo/` | The client-mode app with one sample recipe | the main app, `npm run build:demo` |

### How it works

- `site/` is an Astro Starlight project with its own `package.json` and lockfile, separate from the app, so docs routes stay out of `src/` and its layering rules. Starlight gives the sidebar, search, dark mode and the splash landing page.
- Pages are Markdown in `site/src/content/docs/`. The sidebar is listed in `site/astro.config.mjs`. The base is `/konyha`, so links written by hand start with it.
- Run `npm run dev` or `npm run build` inside `site/`. The workflow copies `dist-client/` into `site/dist/demo/`, which works from any path because the client build's base is relative.
- The README keeps the intro, a quick start and the developer sections, and links to the site for everything else.

### Left to do

- Set the Pages source to "GitHub Actions", push, and confirm that `/` and `/demo/` both load.
- Screenshots: a Playwright script drives the demo build, imports a small JSON file of synthetic recipes, and writes light and dark PNGs to `site/public/screenshots/`. Commit the output and re-run it on a release. The landing page and the README reuse the images.
- Dependabot for `site/`, monthly and grouped.
- A manifesto page, if it's wanted.

## Self-hosting

- **Publish a Docker image to GHCR from CI,** or keep shipping only the Dockerfile. CI builds and smoke-tests the image but has no publish step.
