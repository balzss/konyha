# Improvements plan

Two changes are open. Optional features keeps the interface small, and the knowledge base is a new editor-only area that depends on it. Build the toggles first, so the knowledge base ships as a feature that starts off. Add ingredients to the shopping list is built and described at the end of this file.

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
  - Entry points inside other features follow the flag: the add-to-list button in the recipe page's ingredients heading, and anything in the recipe edit and view code that creates or shows ideas.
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

## Add ingredients to the shopping list

Built. Cooking from a recipe and building a shopping list used to mean retyping ingredients.

- **Select.** The ingredient checkboxes on the recipe page double as the selection. Once the editor ticks a line, a ghost icon button (shopping cart and the count) appears in the Ingredients heading row, next to the ×factor reset. One button covers every group. It's editor-only, and its tooltip and label say "Add N ingredients to the shopping list".
- **Review.** The button opens a `ResponsiveDialog` (a drawer on phones) with the lines grouped like the page. Ticked lines start selected, each line is editable, and the header has Select all and Invert. Invert covers "I have these, add the rest". The footer says "Add N items".
- **Amounts.** Lines go in as written, scaled by the current factor. Ingredient lines are free text, so there is no unit parsing and nothing is stripped. Trim a line in the review sheet when the amount is pointless.
- **Duplicates.** Both checks ignore case and accents and use no word lists, so they work in any language written with letters.
  - Same name: after dropping the amount, text in parentheses and anything after a comma, the line equals a list item. It's labelled "Already on the list" and starts unticked.
  - Similar: every word of the shorter line (3 letters or more, split on non-letters, so `1kg` and `1 kg` are alike) appears in the longer one. It's labelled "Similar to: item" and keeps its tick.
  - Misses: word endings (`tojás` and `tojások`) and synonyms don't match.
- **Saving.** The latest list is fetched first, so a change from another device isn't overwritten. New items go after the open ones and before the checked ones, through `useShoppingListMutations`, so it works offline. A toast says "Added N items" with a "View list" action, and the ticks clear.
- **Code.** `features/recipes/components/AddToShoppingList.tsx`, `features/recipes/lib/ingredient-name.ts` and `shopping-rows.ts`, `features/shopping-list/lib/append-to-list.ts`, and `addShoppingItems` in `use-shopping-list.ts`. No worker or migration change.
- **Known quirk.** The ticks also strike a line through, as "done" while cooking. The cart button's appearance is the only sign that ticks double as the selection. Add a separate select mode if that proves confusing.

**Later, if it proves useful:** store which recipe each item came from (a nullable `recipe_id` on `shopping_list`, in a new migration) and show the recipe name under the item.

**Not planned:** merging quantities, like adding "2 eggs" and "3 eggs" into "5 eggs". Parsing units from free text in two languages isn't worth the effort.
