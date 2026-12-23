# Improvements plan

Two changes are open. Optional features keeps the interface small, and the knowledge base is a new editor-only area that depends on it. Build the toggles first, so the knowledge base ships as a feature that starts off.

## Optional features

Non-essential, editor-only areas can be switched on and off in settings, so the sidebar, bottom nav and recipe menus show only what the editor uses. A recipe site that only holds recipes stays that way until the editor asks for more.

- **Features:** shopping list, ideas and knowledge base. Recipes, tags, settings and export are always on.
- **Defaults:** shopping list and ideas start on, so the live site doesn't change. The knowledge base starts off.
- **Storage.** The setting is site config in D1, next to `name` and `language`, because it describes the site and should follow the editor across devices. It isn't a view preference. Add `features: { shoppingList, ideas, knowledge }` to `UserConfig` in `shared/types.ts`, extend `CONFIG_KEYS` and `configSchema`, and store each flag as a key in the `config` table (for example `feature_ideas`), so no migration is needed. Missing keys fall back to the defaults. In the multi-user plan these become per-user, like language.
- **Hiding is not protection.** Turning a feature off removes it from the UI and stops its queries. It doesn't delete data and doesn't change the API. The routes stay behind the editor check, and turning a feature back on restores everything. Say so under the switch.
- **A `useFeatures()` hook** in `src/hooks/` (used by the app shell and several features) reads the config and returns the flags. It treats a loading config as the defaults, so the nav doesn't flicker.
- **What changes when a feature is off:**
  - `AppSidebar` and `BottomNav` drop the entry. Both call `useIdeas` and `useShoppingList` for badge counts today, so those calls move into the entry that renders, or take an `enabled` option, so a disabled feature makes no request.
  - The routes in `router.tsx` render `NotFoundPage` for a disabled feature, so old bookmarks don't land on an empty page.
  - Entry points inside other features follow the flag: the recipe page's add-to-shopping-list button, and anything in the recipe edit and view code that creates or shows ideas.
  - Export and import still carry the data for every feature, on or off.
- **Settings UI.** A "Features" section in `SettingsPage` with one switch and a one-line description per feature. Switching is instant and saved through `useUpdateConfig`. The section is editor-only, like the rest of settings.
- **Tests.** Defaults and config round trip in `test/worker/`. Component tests for the sidebar and bottom nav with each flag off, and for a disabled route.
- Strings in `messages/en.json` and `messages/hu.json`.

**Not planned:** per-visitor feature toggles, and a way to make a feature visible to visitors.

## Knowledge base

A place for cooking facts that aren't recipes: the water-to-rice ratio that works for your pot, how waxy and floury potatoes differ, how long to rest a steak. Editor-only, private, and off until it's switched on under Optional features.

- **Entry shape.** An entry has a title and a body. The body is plain text with line breaks and simple lists, like recipe notes. Rendering markdown needs a sanitizing step, so start without it and add it only if plain text feels limiting.
- **List page.** `/knowledge`: search box, entries sorted by last edited. No tags, folders or nesting. A search over title and body is enough for a personal collection of a few dozen entries. Revisit if it grows past that.
- **Entry page.** `/knowledge/:id` shows the entry, with edit and delete in the ⋮ menu. Editing is inline on the same page, using the existing confirm dialog for delete. Autosave isn't needed, since entries are short.
- **New entry.** A "New entry" button on the list page, and a quick-add from the sidebar entry on desktop, in the way `NewRecipeButton` works.
- **Data model.** New migration, `migrations/NNNN_knowledge.sql`: `knowledge_entries` with `id`, `title`, `body`, `created_at`, `updated_at`. Use the next free number, since the multi-user and contribution migrations may land first. With multi-user, the table gets `owner_id` like ideas and tags do.
- **Worker.** `worker/db/knowledge.ts` with `listEntries`, `getEntry`, `createEntry`, `updateEntry`, `deleteEntry`, re-exported from `worker/db/index.ts`. Routes under `/api/knowledge`. They are not in `PUBLIC_READS`, so reads need the editor check as well as writes. Validate with zod: title trimmed, 1 to 200 characters, body capped at about 20 KB.
- **Frontend.** New feature folder `src/features/knowledge/` with `KnowledgePage.tsx`, `KnowledgeEntryPage.tsx`, `use-knowledge.ts` (TanStack Query through `api()`), wrapped in `EditorOnly` and `PageShell`. Spacing follows the 4 px grid. Page titles use `usePageTitle`.
- **Export and import.** Entries go into the export file and are restored on import. Check `shared/import-validation`, `worker/db/transfer.ts` and `isValidDatabaseSchema`, which all need the new table. An import file without entries must still be valid.
- **Offline.** Not needed in the first version. The shopping list is the only offline-first area, because it's used in a shop. Reading a fact while cooking is online use.
- **Tests.** Worker: all routes return 401 without a session, CRUD works, caps are enforced, and export round-trips entries. Component: search filters, empty state, delete confirmation, and the page is a not-found when the feature is off.

**Later, if it proves useful:** link an entry from a recipe ("see: potato types"), and a quick search from the recipe page. Both need a way to reference entries by id.

**Not planned:** sharing entries with visitors, images or attachments, and nested structure. If entries should be public one day, that's a different feature with its own visibility rules.

## Update notice

When a new frontend version is deployed, an open tab or installed app tells the user and offers an "Update" button. Nothing here is implemented.

Today `VitePWA` in `vite.config.ts` uses `registerType: 'autoUpdate'`, and nothing in `src/` handles updates, so a new version is applied without asking. That can reload the page under someone who is editing a recipe. Pushing to `main` deploys, so new versions arrive often.

- **Switch to prompting.** Set `registerType: 'prompt'` and register the service worker with `useRegisterSW` from `virtual:pwa-register/react`. The hook reports `needRefresh` and gives an `updateServiceWorker(true)` function that activates the new version and reloads.
- **UI.** A small component in `src/app/` (mounted once, next to the other providers) shows a toast through `myToast` when `needRefresh` is true. The message says a new version is available, and the action button says "Update". The toast stays until it's used or dismissed. Dismissing leaves the old version running until the next visit.
- **Checking for updates.** A browser only checks for a new service worker on navigation and every 24 hours or so. Installed apps on a phone can stay open for days, so also call `registration.update()` when the tab becomes visible again, and at most once every hour or so.
- **Unsaved work.** The update reloads the page, so the toast must not reload on its own. The recipe form already keeps a draft in `recipe-draft-cache.ts`, so check that the draft survives the reload, and that a pending shopping list save is flushed first (it sits in IndexedDB and is sent on the next load, so this should already hold).
- **Old front end against a new Worker.** The Worker deploys with the front end, but a stale tab keeps calling the new API. Keep API changes backward compatible for one release, or this notice is the only protection. Mention that in the release habits if a breaking change is needed.
- **Client mode.** The `VITE_MODE=client` build turns the service worker off (see the self-hosting plan), so it needs no update notice.
- **Strings** in `messages/en.json` and `messages/hu.json`.
- **Testing.** There's no DOM test setup, so test by hand: build and serve version A, open it, build version B, and check that the toast appears, that dismissing keeps A running, and that "Update" loads B. Do the same with the form open and a draft typed.

**Not planned:** forced updates, release notes in the notice, and a version number in the UI.
