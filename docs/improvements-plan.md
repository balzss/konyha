# Improvements plan

Two changes still open. Both serve the core use: cook from a recipe on a phone and find the right one. Each section says what changes, where, and what to decide first.

1. Multi-word search is independent and can ship any time.
2. Adding ingredients to the shopping list builds on the shopping list's offline save, which already exists.

## 1. Multi-word search

`searchRecipes` in `src/features/recipes/lib/search.ts` treats the whole query as one string. "csirke rizs" only finds recipes where those words sit next to each other.

- Split the normalized query on whitespace. A recipe matches when every word appears somewhere in it: title, ingredients, steps, or notes. The words don't have to be on the same line.
- Title group: every word is in the title. Keep the prefix ranking, using the first word.
- Content group: everything else that matches. For the snippet under the card, pick the line that contains the most words.
- `highlightSegments` in `src/features/recipes/lib/highlight.ts` marks one term. Change it to take a list, find every range and merge the ones that overlap.
- Keep accent folding and substring matching as they are. Folding already copes with many Hungarian endings ("csirke" finds "csirkét"). No stemming.
- Extend `search.test.ts` and add tests for `highlight.ts`.

## 2. Add ingredients to the shopping list

The shopping list and the recipes don't know about each other. Building a list from a recipe means retyping its ingredients.

- Editor only, like the list itself: an "Add to shopping list" item in the recipe page's ⋮ menu.
- It opens a `ResponsiveDialog` (a drawer on phones) listing the ingredients, grouped like on the page, all ticked. The cook unticks what they already have and taps "Add N items".
- Don't reuse the checkboxes on the recipe page. They mean "done" while cooking, and giving them a second meaning would muddle both.
- Amounts follow the current scale factor.
- Lines already on the list (same text, ignoring case and accents) start unticked and are marked as already on the list.
- **Optional:** lines without a leading amount, like "salt to taste", start unticked, since people usually have them. `scale-quantity.ts` already finds the amount.
- New items go to the end of the unchecked part of the list, through `useShoppingListMutations` in `use-shopping-list.ts`, so this works offline too. When online, fetch the list first so a change from another device isn't overwritten.
- Toast: "Added 7 items", with a link to the list.

**Later, if it proves useful:** store which recipe each item came from (a nullable `recipe_id` on `shopping_list`, in a new migration) and show the recipe name under the item.

**Not planned:** merging quantities, like adding "2 eggs" and "3 eggs" into "5 eggs". Parsing units from free text in two languages isn't worth the effort.

