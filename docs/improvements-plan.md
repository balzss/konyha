# Improvements plan

One change is open: the knowledge base, a new editor-only area. It ships as an optional feature that starts off.

## Knowledge base

A place for cooking facts that aren't recipes: the water-to-rice ratio that works for your pot, how waxy and floury potatoes differ, how long to rest a steak. Editor-only, private, and off until it's switched on under Features in settings.

- **Entry shape.** An entry has a title, keywords and a body.
  - **Keywords** are free text, comma separated, and only help search. An entry titled "Krumpli típusok" can carry "burgonya" so both words find it. Capped at 200 characters.
  - **Body** is plain text with a small set of formatting rules, rendered by our own code into React elements, never as HTML, so no sanitizing step is needed:
    - a line starting with `# ` is a heading, `## ` a smaller heading
    - lines starting with `- ` or `* ` form a bullet list, lines starting with `1. ` a numbered list
    - web addresses become links, the same as in recipe notes
    - everything else is a paragraph, and blank lines separate paragraphs
  - Full markdown (bold, tables, images, raw HTML) isn't supported. Revisit only if this feels limiting.
- **Rendering.** A `KnowledgeBody` component in `src/features/knowledge/` splits the body into lines and groups them into headings, lists and paragraphs. It reuses `LinkifiedText` for addresses. That component lives in `features/recipes/view/` today, so move it to `src/components/` when the knowledge base becomes its second user, and update the recipe page import.
- **List page.** `/knowledge`: search box, entries sorted by last edited. No tags, folders or nesting. Search runs in the browser over title, keywords and body, ignoring case and accents, so "tipusok" finds "típusok". The list endpoint returns every entry in full, which is fine for a personal collection of a few dozen entries. Revisit if it grows past that. Results show title and a one-line body preview; a match found only in the keywords shows the matching keyword so the result isn't a mystery.
- **Entry page.** `/knowledge/:id` shows the entry, with edit and delete in the ⋮ menu. Editing is inline on the same page, using the existing confirm dialog for delete. The editor has title, keywords and body fields, plus a short hint listing the formatting rules. Autosave isn't needed, since entries are short.
- **New entry.** Entries are created only from the knowledge base page, through a "New entry" button on `/knowledge`. There is no quick-add in the sidebar or bottom nav, and no "save as knowledge entry" action on recipes, ideas or anywhere else. The sidebar entry opens the list page and nothing more.
- **Feature registration.** Add `knowledge` to `FEATURE_KEYS` in `shared/types.ts` with `false` in `DEFAULT_FEATURES`. Typecheck then requires an entry in `featureNav` (`src/app/layout/feature-nav.tsx`, sidebar entry only, no bottom nav slot) and `featureRoutes` (`src/app/router.tsx`). Add `feature_knowledge` and `feature_knowledgeDescription` to both language files. The feature flag needs no migration, since flags are keys in the `config` table.
- **Data model.** New migration, `migrations/NNNN_knowledge.sql`: `knowledge_entries` with `id`, `title`, `keywords` (text, default empty), `body`, `created_at`, `updated_at`. Use the next free number, since the multi-user and contribution migrations may land first. With multi-user, the table gets `owner_id` like ideas and tags do.
- **Worker.** `worker/db/knowledge.ts` with `listEntries`, `getEntry`, `createEntry`, `updateEntry`, `deleteEntry`, re-exported from `worker/db/index.ts`. Routes under `/api/knowledge`. They are not in `PUBLIC_READS`, so reads need the editor check as well as writes. Validate with zod: title trimmed, 1 to 200 characters, keywords trimmed, up to 200 characters, body capped at about 20 KB.
- **Frontend.** New feature folder `src/features/knowledge/` with `KnowledgePage.tsx`, `KnowledgeEntryPage.tsx`, `KnowledgeBody.tsx`, `use-knowledge.ts` (TanStack Query through `api()`), wrapped in `EditorOnly` and `PageShell`. The hook is disabled while the feature is off, so a hidden feature makes no request. Spacing follows the 4 px grid. Page titles use `usePageTitle`. Strings in `messages/en.json` and `messages/hu.json`.
- **Export and import.** Entries, keywords included, go into the export file and are restored on import. Check `shared/import-validation`, `worker/db/transfer.ts` and `isValidDatabaseSchema`, which all need the new table. An import file without entries must still be valid.
- **Offline.** Not needed in the first version. The shopping list is the only offline-first area, because it's used in a shop. Reading a fact while cooking is online use.
- **Tests.**
  - Worker: all routes return 401 without a session, CRUD works, caps are enforced, and export round-trips entries and keywords.
  - Body rendering: headings, bullet and numbered lists, paragraphs, links with trailing punctuation, and that markup in the text stays text.
  - Page: search matches title, keywords and body, search ignores accents and case, empty state, delete confirmation, the "New entry" button exists only on the list page, and the route is a not-found when the feature is off.

**Later, if it proves useful:** link an entry from a recipe ("see: potato types"), and a quick search from the recipe page. Both need a way to reference entries by id.

**Not planned:** creating entries from anywhere but the knowledge base page, sharing entries with visitors, images or attachments, and nested structure. If entries should be public one day, that's a different feature with its own visibility rules.
