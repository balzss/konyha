# Konyha development notes

Konyha is a recipe site: Vite + React + React Router on the front, one Hono app on the back, SQLite for data, and one of four sign-in modes (`AUTH_MODE`: `none`, `cloudflare-access`, `trusted-header`, `builtin` accounts). The app in `worker/` runs as a Cloudflare Worker with D1, or as a Node server (`server/`) with a SQLite file, which is what the Docker image runs. Read the README for the full picture.

## Rules that matter

- Konyha is alpha. Breaking changes can land in any release, and nothing promises compatibility, migration paths or support. Don't add aliases, shims or deprecation paths to avoid a breaking change. A breaking change still gets `type!:` and a `BREAKING CHANGE:` body.
- Every user owns their recipes, tags, ideas, knowledge entries and shopping list. `getUser` in `worker/auth.ts` turns what the auth mode proves (an Access token, a proxy header, or a `builtin` session cookie) into a user (created on first sign-in, except `builtin`, where a signup link makes accounts), and the middleware in `worker/api.ts` puts it in `c.var.user`. Queries in `worker/db/` take the owner id and filter on `owner_id`, so another user's row is not found and the API answers 404. Any new query on user data must do the same, with a test in `test/worker/ownership.test.ts`.
- Reads are public, but a visitor sees only `ready_public` recipes. `development` and `ready_private` are visible to their owner alone, the admin included. Every write, the shopping list and export need a user. New write endpoints go under `/api` and are protected by the existing middleware. Never rely on hiding UI.
- `ADMIN_IDENTITY` (the admin's email, an env var on both runtimes) names the admin. Their first sign-in claims every row with no owner. The language and the feature switches are per user.
- The session comes from `useSession()` (`src/app/providers/SessionProvider.tsx`): `user`, `signedIn`, `isAdmin`. Edit UI follows ownership, at three levels:
  - Pages and queries that belong to the signed-in user (shopping list, ideas, knowledge, archive, settings) need `signedIn`. Wrap whole pages in `EditorOnly`.
  - Controls on a list page (selection, bulk actions, new recipe, tag rename and delete, the status filter) need `usePageOwner().isOwn`.
  - Controls on one recipe (edit, status, archive, delete, notes) need `useIsRecipeOwner(recipe)`. `/r/:id/edit` also checks it.
- Lists are per owner. `usePageOwner()` gives the handle of the page being shown: the `:handle` in `/u/:handle`, the owner `PageShell` was given (recipe pages), for a visitor the last owner they viewed (`src/lib/remembered-owner.ts`, so Settings and other owner-less pages keep their sidebar), or the signed-in user. It also returns `showOwner`, false for a visitor on a one-user site, where no page names its owner. `useRecipes` and `useTags` fetch with `?owner=<handle>` and key their cache by it, and `useRecipe(id)` reads one recipe with its owner. Build links to a user's page with `getUserUrl` in `src/lib/urls.ts`. Tag filters stay in `?tag=` on that page.
- Talk to the API through `api()` in `src/lib/api.ts`. Server state goes through TanStack Query hooks that live with their feature (`src/features/<name>/use-*.ts`, or `hooks/` inside `features/recipes`).
- Strings go in `messages/en.json` and `messages/hu.json`. Use `useTranslations` from `use-intl`.
- Routing is React Router (`src/app/router.tsx`). The theme is per visitor (`src/app/providers/ThemeProvider.tsx`). The language and the feature switches are each user's own (`users.features`, a JSON object of the switches they set, merged over `DEFAULT_FEATURES`). View preferences (sort order, list or grid, columns) are per visitor, in localStorage, through `useViewPreferences`.
- Spacing is on a 4 px grid: 4 inside a line, 8 between siblings, 12 between groups and between cards, 16 for a card's inset (12 on phones). Follow it for new cards and panels.
- Optional features (shopping list, ideas, archive, knowledge, contributions) can be switched off by each user in settings. A feature is an area with its own page and menu entry. Its key is in `FEATURE_KEYS` and `DEFAULT_FEATURES` in `shared/types.ts`, and typecheck fails until it also has an entry in `featureNav` (`src/app/layout/feature-nav.tsx`) and `featureRoutes` (`src/app/router.tsx`). They're two lists because pages import the sidebar, so one list would be an import cycle. Add the strings `feature_<key>` and `feature_<key>Description` in both languages (say in the description what turning it off changes beyond hiding its page), an icon in `FEATURE_ICONS` in `FeatureSwitches.tsx`, and a `bottomNav` label and icon in `featureNav`. Entry points inside other features check `useFeatures()`. Hiding a feature is not protection: the API stays behind the signed-in check. Contributions is the exception, because it opens a public write, so the worker checks the owner's switch on every submit.
- Schema changes are new files in `migrations/`. Never edit an applied migration. wrangler applies them to D1, and the Node server applies them when it starts (`server/migrate.ts`).
- Code in `worker/` runs on both runtimes, so it uses no Workers-only or Node-only APIs. It reaches the database through `Db` (`worker/db/types.ts`) and the built frontend through `Assets` (`worker/env.ts`). Queries must work on both D1 and SQLite. The worker suites run on both to prove it.

## Where code goes

```
src/app/         entry (main.tsx), router, providers/, and the app shell:
                 AppSidebar, PageShell, BottomNav, NotFoundPage
src/features/    one folder per feature: recipes, tags, ideas, knowledge, shopping-list, settings, admin
src/components/  generic UI: ui/ (shadcn), layout/, inputs/, feedback/
src/hooks/       hooks used by more than one feature
src/lib/         generic helpers (api, utils, urls, view-preferences)
shared/          code the worker and the frontend both import: types, id, time, import-validation
worker/          the Hono app: routes (api.ts), sign-in by mode (auth.ts), local account routes (auth-routes.ts), the recipe page (index.ts)
worker/db/       queries over `Db`, one file per entity. index.ts lists what api.ts can call.
server/          the Node entry: SQLite adapter, migration runner, static files, settings from env vars
test/worker/     suites for the app, run in the Workers runtime and on SQLite (setup in test/node/)
```

- A page is `<Name>Page.tsx` in its feature. Wrap its content in `PageShell`, which gives it the top bar, sidebar and main area.
- `features/recipes` is split into `components/`, `hooks/`, `lib/`, `edit/` (the edit form), `view/` (the recipe page) and `pages/` (list pages). The smaller features are flat.
- A component or hook used by one feature stays in that feature. Move it to `components/` or `hooks/` once a second feature needs it.

### Imports

- `components/`, `hooks/` and `lib/` never import from `features/`. A feature imports another feature only when it has to (`recipes` uses `tags` and `ideas`). `app/` can import any feature.
- Any layer can use the hooks in `src/app/providers/` (session, theme, confirm dialog), since they apply everywhere.
- Import files by path, with `@/` for `src/` and `@shared/` for `shared/`. There are no barrel files that re-export components or hooks. `worker/db/index.ts` is the one re-export list, for the Worker's queries.
- The worker, `server/`, `scripts/` and `test/` import `shared/` by relative path (`../shared/types`), because `@shared` is a frontend alias.
- Keep the import graph free of cycles. `npx madge --circular --extensions ts,tsx --ts-config tsconfig.app.json src shared` should report none.

### Naming

- Components, pages and providers: `PascalCase.tsx`, named after the component. Hooks, helpers and other modules: `kebab-case.ts`. Use `.tsx` only when the file has JSX.
- Named exports. A default export is only for what the router loads: the pages, the two views that `features/recipes/routes.tsx` wraps (`RecipePage`, `EditRecipeView`) and `Providers`.
- `components/ui/` is shadcn output. Leave its style and file names as generated.
- Tests sit next to the code in a `__tests__` folder. Worker tests are in `test/worker/`, and Node server tests in `server/__tests__/`.

## Comments and commits

- Comments describe the code as it is now: what it does and why. Don't write history in them ("used to", "no longer", "moved from"). That belongs in the commit message.
- Commit messages are a single lowercase line, `type: summary`, with no body. The types in use are `feat`, `fix`, `refactor`, `test`, `docs` and `chore` (release commits only). Don't add a `Co-Authored-By` or other attribution trailer, even if the tooling asks for one.
- The one exception is a breaking change: write `type!: summary` and add a body that starts with `BREAKING CHANGE:` and says what breaks and how to migrate. Pull request titles use the same `type: summary` format, because a squash merge uses the title as the commit message.
- `feat`, `fix` and `refactor` commits appear in `CHANGELOG.md`, and `feat` and `fix` decide the next version. Write the summary for a reader of the changelog.

## Releasing

Versions follow semantic versioning, and `git-cliff` (`cliff.toml`) reads the commits. On a clean branch, run `npm run release` (or `npm run release -- minor`). It updates `package.json` and `CHANGELOG.md` and makes a `chore: release vX.Y.Z` commit. Once that commit is on `main`, `.github/workflows/release.yml` sees it, creates the `vX.Y.Z` tag and publishes the GitHub release and the Docker image. Don't tag by hand.

## Checks before finishing

`npm run typecheck && npm run lint && npm test && npm run build`

Run the Node server with `npm run build && npm start`. CI also builds and smoke-tests the Docker image.

Pushing to `main` deploys the site, whether or not CI is green.
