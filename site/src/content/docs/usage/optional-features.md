---
title: Extras
description: The shopping list, ideas, knowledge, archive and contributions, each one a switch.
---

The core of Konyha is writing and reading recipes. These extras sit beside it, and each person turns them on or off under **Settings, Features**, so the app stays as small as you want. Turning one off hides its page and buttons. It keeps the data, so you can turn it back on. The shopping list, ideas and knowledge are on by default. Archive and contributions are off.

## Shopping list

Add a recipe's ingredients to one list. The add dialog lets you edit lines and untick items, and it warns about items already on the list or similar to one. Tick items off while you shop, then remove the ticked ones, untick them all, or clear the list. The list is private to you.

## Ideas

A list of dishes to try, with a quick-add field. Each idea has a title and notes. You can reorder ideas. **Turn into recipe** creates a draft with the idea's notes and removes the idea. If you close the editor without saving, the idea comes back.

## Knowledge

Private cooking facts you want to find again, such as oven temperatures or substitutions. Each entry has a title, a short summary, keywords for search, and text. The text takes `#` and `##` headings, bullet and numbered lists, `**bold**`, `*italic*`, and links.

## Archive

Archived recipes leave the lists and wait on the Archive page, where you can restore or delete them. With archive off, removing a recipe deletes it.

## Contributions

When this is on, guests can send you a recipe. Share the link `/u/<handle>/contribute`. A guest enters their name, a title, ingredients, steps and optionally notes, a total time and a yield. They can ask that you keep it private.

Submissions wait in your **Contributions** inbox, and nothing is public until you act on it:

- **Publish** makes it a public recipe, or a private one if the guest asked for that. The page then says "Contributed by" with their name.
- **Open in editor** saves it as a draft and opens it so you can change it first.
- **Reject** deletes it, after a confirmation.

Limits: 5 submissions per hour from one address, and 50 waiting per person. A hidden field and, if you set Turnstile keys, a captcha cut down spam. See the [environment reference](../../reference/environment/). Contributions don't work with `AUTH_MODE=none`.

:::caution[Personal data]
The form collects a guest's name, which is personal data. Under GDPR, get their OK before you publish it as "Contributed by". Consider a privacy review before you switch this on for a public site. See [Privacy](../../reference/privacy/).
:::
