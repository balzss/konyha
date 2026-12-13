# Improvements plan

Seven changes picked from a brainstorm, plus one (structured data) still to decide on. They all serve the core use: cook from a recipe on a phone, find the right one, and pass it on. Nothing here is implemented yet. Each section says what changes, where, and what to decide first.

## Suggested order

| # | Change | Size | Depends on |
|---|---|---|---|
| 1 | Keep the screen on | Small | |
| 2 | Multi-word search | Small | |
| 3 | Public tips | Medium | |
| 4 | Copy recipe as text | Small | 3, so tips are included |
| 5 | Print stylesheet | Small to medium | 3, so tips are included |
| 6 | Shopping list that survives a bad connection | Medium | |
| 7 | Add ingredients to the shopping list | Medium | 6, so both use one write path |
| 8 | Recipe structured data (JSON-LD) | Small | Decide first |

1 and 2 are independent and can ship any time. Tips come before copy and print because both need to know what to include. The shopping list fix comes before adding from recipes, so there's only one way to write the list.

## 1. Keep the screen on

Phones dim and lock after a minute or two, so a cook with flour on their hands has to wake the phone to read the next step.

- Add `use-wake-lock.ts` in `src/features/recipes/hooks/`. It calls `navigator.wakeLock.request('screen')` when the recipe page opens and releases the lock when the page closes.
- The browser drops the lock whenever the page is hidden (app switch, screen off). Listen for `visibilitychange` and request it again when the page is visible.
- Feature-detect `'wakeLock' in navigator` and do nothing when it's missing. The request can also be refused (low battery mode, for example). That isn't worth showing an error for.
- Only on `RecipePage`. The lists and the editor don't need it.

**Decide first:** always on, or a toggle? Recommendation: on by default, with a "Keep screen on" item in the recipe page's ⋮ menu to turn it off. Save the choice with the other view preferences (`src/lib/view-preferences.ts`), since it's per visitor like the list layout.

**Check:** the API needs HTTPS, which production and `localhost` both have. Support in installed home-screen apps on iOS came later than in Safari itself, so test on a real phone with the installed app, not only on desktop. Browser support is listed at caniuse.com/wake-lock.

## 2. Multi-word search

`searchRecipes` in `src/features/recipes/lib/search.ts` treats the whole query as one string. "csirke rizs" only finds recipes where those words sit next to each other.

- Split the normalized query on whitespace. A recipe matches when every word appears somewhere in it: title, ingredients, steps, or notes (and tips, once they exist). The words don't have to be on the same line.
- Title group: every word is in the title. Keep the prefix ranking, using the first word.
- Content group: everything else that matches. For the snippet under the card, pick the line that contains the most words.
- `highlightSegments` in `src/features/recipes/lib/highlight.ts` marks one term. Change it to take a list, find every range and merge the ones that overlap.
- Keep accent folding and substring matching as they are. Folding already copes with many Hungarian endings ("csirke" finds "csirkét"). No stemming.
- Extend `search.test.ts` and add tests for `highlight.ts`.

## 3. Public tips, private notes

Notes are editor-only today: the recipe page hides them and the API strips them for visitors. But the LLM prompt sends tips, substitutions and storage advice to notes, and the markdown example puts "Tastes better the next day" there. Those are the lines a visitor most wants to read.

Add a second list, tips, that everyone sees. Notes stay private, for development work: what to try next, where the recipe came from, what went wrong last time.

Rejected alternative: a public flag on each note. It changes notes from `string[]` to objects, which spreads through import validation, markdown, the LLM prompt and ideas, for little gain over two lists.

- **Migration** `0005_recipe_tips.sql`: `ALTER TABLE recipes ADD COLUMN tips TEXT NOT NULL DEFAULT '[]';`. Existing notes stay private, so nothing becomes public until the owner moves it.
- **Types:** add `tips: string[]` to `Recipe` and `RecipeDraft` in `shared/types.ts`.
- **Worker:** read, insert and update the column in `worker/db/recipes.ts`. Add it to `recipeSchema` in `worker/api.ts`. Visitors keep tips. Only notes are stripped.
- **Import and export:** tips are optional in import files and default to `[]` (`shared/import-validation.ts`, `worker/db/transfer.ts`), so older exports still import.
- **Markdown:** a `## Tips` section, parsed in `parseSingleRecipe` (`src/features/recipes/lib/recipe-utils.ts`) and written by `recipeToMarkdown` (`shared/recipe-markdown.ts`). Update the rules in the help dialog.
- **LLM prompt** (`src/features/recipes/lib/llm-prompt.ts`): tips, substitutions and storage advice go to Tips. Where the recipe came from goes to Notes. The prompt mirrors the parser, so change them together and update `llm-prompt.test.ts`.
- **Editor** (`FormView.tsx`): a Tips list above Notes. The labels say which one visitors see.
- **Recipe page:** a Tips section for everyone, before Notes.
- **Search:** tips are searchable by visitors. Add a `tip` match kind.
- **Ideas:** unchanged. An idea's notes become the recipe's private notes.
- **Strings** in `messages/en.json` and `messages/hu.json`.

**Decide first:** the name ("Tips", "Tippek" in Hungarian, is short and clear), and whether each note in the editor gets a one-tap "Move to tips". That's worth it if there are many old notes to sort.

## 4. Copy recipe as text

A link only helps if the other person opens it. A recipe pasted straight into the chat is often easier.

- Add a "Copy recipe" button to `ShareDialog.tsx`, next to "Copy URL", with the same kind of toast.
- Build the text on the client with a new `recipeToText` helper in `shared/`, next to `recipeToMarkdown`. Use plain text, not markdown, because chat apps show `#` and `---` as typed. In order: the title; yield and time on one line; each ingredient group's label, then its ingredients as `- ` lines; numbered steps; tips; the recipe URL.
- Copy what's on screen. If the recipe is scaled, copy the scaled amounts (`scaleLine`). `RecipePage` passes the factor to the dialog.
- Headings and time units come from `messages/`, passed in as labels, the way `formatTotalTime` takes `TimeLabels`.
- Never include private notes, not even for the editor.
- Unit tests for `recipeToText`.

## 5. Print stylesheet

There are no print styles. Printing a recipe today prints the top bar, the bottom nav and the checkbox states. In dark mode it prints light text, which is hard to read on paper.

- Add a "Print" item to the recipe page's ⋮ menu that calls `window.print()`.
- Use Tailwind's `print:` variant:
  - `print:hidden` on `TopBar`, the sidebar, `BottomNav` and its spacer, the action buttons, the scale reset button and the created and modified line.
  - Remove the top margin that leaves room for the fixed top bar.
  - Hide the ingredient checkboxes. Reset step progress (star, strike-through, muted text) so the printout is clean whatever state the page was in.
- In `globals.css`, set the light theme's color variables under `@media print`, so dark-theme users get dark text.
- `break-inside: avoid` on ingredient groups and steps, `break-after: avoid` on headings.
- A footer that only shows in print, with the site name and the recipe URL, so the paper copy leads back to the page.
- Print scaled amounts when the recipe is scaled, so a doubled batch can be printed. Show the factor next to the Ingredients heading.
- Print tips, not private notes.

**Check:** `window.print()` in the installed iOS app, and both themes in Chrome's print preview.

**Optional:** ingredients and steps side by side on paper, so more fits on one page.

## 6. Shopping list that survives a bad connection

Shops often have weak signal, and the shopping list is the page most likely to be used there.

**What works now:** reading. The query cache is saved to IndexedDB (`src/app/providers/index.tsx`) and queries run `offlineFirst`, so the last loaded list shows offline.

**What doesn't:**

- When the browser knows it's offline, TanStack Query pauses the save and sends it on reconnect, but only while the app stays open. Paused saves aren't stored, so closing the app, or iOS reloading it, loses them.
- When the browser thinks it's online but requests fail (the usual case with weak signal), the save fails once and isn't retried. Only `console.error` records it (`ShoppingListPage.tsx`). The list looks right on screen until the next reload.

Every save sends the whole list (`PUT /api/shopping-list`), so only the latest version matters and no queue is needed.

- Move saving out of `ShoppingListPage` into a `useSaveShoppingList` hook in `use-shopping-list.ts`. Before sending, it writes the list to IndexedDB under a pending key. It clears the key when the server confirms.
- On failure, retry with backoff. Also send the pending list when the app starts, when it comes back to the foreground, and on the `online` event.
- While a list is pending, don't let the 5-second poll overwrite what's on screen. Either turn `refetchInterval` off or have the page ignore server data until the save goes through.
- Show a small "Not synced yet" indicator in the top bar while a save is pending. No toast for every failed attempt.
- A 401 means the Access session expired. Don't retry it. Show the sign-in prompt and keep the pending list.
- `clearPersistedCache`, which runs on sign-out, also deletes the pending key.

**Known limit:** the whole-list save is last-write-wins. If two devices edit while offline, the one that syncs last wins. That's fine for one owner. Per-item updates would fix it, but they're a bigger change.

## 7. Add ingredients to the shopping list

The shopping list and the recipes don't know about each other. Building a list from a recipe means retyping its ingredients.

- Editor only, like the list itself: an "Add to shopping list" item in the recipe page's ⋮ menu.
- It opens a `ResponsiveDialog` (a drawer on phones) listing the ingredients, grouped like on the page, all ticked. The cook unticks what they already have and taps "Add N items".
- Don't reuse the checkboxes on the recipe page. They mean "done" while cooking, and giving them a second meaning would muddle both.
- Amounts follow the current scale factor.
- Lines already on the list (same text, ignoring case and accents) start unticked and are marked as already on the list.
- **Optional:** lines without a leading amount, like "salt to taste", start unticked, since people usually have them. `scale-quantity.ts` already finds the amount.
- New items go to the end of the unchecked part of the list, through the save hook from section 6, so this works offline too. When online, fetch the list first so a change from another device isn't overwritten.
- Toast: "Added 7 items", with a link to the list.

**Later, if it proves useful:** store which recipe each item came from (a nullable `recipe_id` on `shopping_list`, in a new migration) and show the recipe name under the item.

**Not planned:** merging quantities, like adding "2 eggs" and "3 eggs" into "5 eggs". Parsing units from free text in two languages isn't worth the effort.

## 8. Recipe structured data (JSON-LD)

Still to decide.

**What it is.** A `<script type="application/ld+json">` block in the page's HTML that describes the recipe in the schema.org Recipe vocabulary: name, ingredients, steps, yield, total time. Visitors don't see it. Programs that read the page do.

**What it gets you.**

- **Saving to other apps.** Recipe managers import a URL by reading this block. The open-source ones, Mealie and Tandoor, do it through the recipe-scrapers library, and commercial apps such as Paprika and Mela import the same way. Without it they fall back to guessing from the HTML, and the HTML Konyha serves is an empty app shell until JavaScript runs, so the import usually fails or comes out empty. For visitors who keep their own recipe collection, this is the real benefit.
- **Search results.** Google can show a recipe result with the time and a thumbnail. It requires an image for that (Google Search Central, "Recipe structured data"), and the only image Konyha has is the text share card, `og.png`. It may qualify, but don't expect much. A personal recipe site gets little search traffic either way.

**What it costs.** Very little. The Worker already adds OG tags to `/r/:id` with `HTMLRewriter` (`worker/index.ts`). This is one more element added to `<head>`.

| schema.org | From |
|---|---|
| `name` | title |
| `recipeIngredient` | every ingredient line, with groups flattened, because schema.org has no ingredient groups |
| `recipeInstructions` | steps, as `HowToStep` items |
| `recipeYield` | yield, as typed |
| `totalTime` | an ISO 8601 duration such as `PT1H30M`, from `parseTotalTime`. Left out when it can't be read. |
| `keywords` | tag names |
| `inLanguage` | the site language from config |
| `datePublished`, `dateModified` | created and updated dates |
| `image` | the `og.png` URL |

- Ready recipes only. Drafts can be opened by URL, but an app importing one would get a half-written recipe. Archived recipes already get no OG tags and get no JSON-LD either.
- Never include private notes.
- Escape `<` as `<` in the JSON so recipe text can't close the script tag.
- The self-hosting plan replaces `HTMLRewriter` with a string rewrite. Add the JSON-LD through the same code path as the OG tags, so it moves over with them.
- **Check:** Google's Rich Results Test, validator.schema.org, and importing a recipe URL into one or two recipe apps.
