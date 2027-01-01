---
title: Recipes
description: Write, organise and share recipes.
---

A recipe is text: no images and no ratings, by design. See [Why Konyha](../../philosophy/).

## What a recipe holds

- A title (required).
- Ingredients, in groups. A group can have a label such as "For the sauce".
- Steps, shown as a numbered list.
- Notes, which only the owner sees.
- Tags, a total time, a yield such as "6 servings", and a status.

On a recipe page you can tick ingredients off while you cook.

Total time reads `1:30`, `1h 30m`, `90 min` or just `45` (minutes). Hungarian units work too.

## Write one

Open **New recipe**. The editor has two modes: a form, and a Markdown box. Switch between them at any time. If the Markdown isn't a single complete recipe, the app asks before it discards it.

If you close an unsaved new recipe, you can keep it as a draft on that device. A warning appears when you leave with unsaved changes.

### Markdown

```text
# Tomato soup

---
servings: 4
time: 45m
status: development
---

- 800 g tomatoes
- 1 onion

### For the topping
- basil

Chop the onion and fry it.
Add the tomatoes and simmer.

## Notes
- Better the next day
```

- `# Title` starts a recipe. Paste several `# Title` blocks and the app offers to save them all.
- The block between `---` lines is optional. Keys: `yield` or `servings`, `time`, and `status` (`development`, `ready_private`, `ready_public`, or `ready`).
- Lines starting with `-` or `*` are ingredients. `### Label` starts a new group.
- The other lines are steps. Leading numbers are removed.
- Lines under `## Notes` are notes.

The Markdown mode has a help dialog and a prompt you can copy into an AI assistant to turn pasted text into this format.

## Status and who sees it

| Status | Who sees it |
|---|---|
| Draft | The owner |
| Ready (private) | The owner |
| Ready (public) | Everyone |

Visitors and other users only see public recipes that aren't archived. That includes the admin, who sees other people's public recipes only. Notes never leave the owner's view, not even in shared links.

The static build has one **Ready** status, which is saved as private. See [Static build](../../install/static/).

## Share

The share dialog offers:

- A link to the recipe page.
- Links to a plain text (`.txt`), Markdown (`.md`) or JSON (`.json`) copy.
- Copy as text, copy as an image, share through your device, and print.

Links only work for recipes the viewer may see. The static build can only copy text or an image.

## Change the amounts

**Adjust amounts** takes a multiplier such as `2`, `1.5` or `1/2`. It scales the number at the start of each ingredient line and the yield. It doesn't convert units, and lines with no leading amount stay as they are.

## Work on recipes from the list

Each card has a menu: edit, share, duplicate, mark as draft or ready, archive or delete, and select. Select a few cards and the top bar offers the same bulk actions: select all, mark as draft or ready, and archive or delete, with a confirmation.

With the archive feature on, removing a recipe archives it and you can undo it. With it off, the menu offers Delete, which can't be undone after the toast goes away.
