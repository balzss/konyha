---
title: Settings and data
description: Profile, features, export, import and shortcuts.
---

## Settings

The Settings page has these sections:

- **Theme**: light, dark or system. Everyone sees it, and it's stored in the browser.
- **Profile**: handle, display name, language (English or Magyar) and password. Signed-in users only. The static build has just a language choice.
- **Features**: the [optional features](../optional-features/).
- **Users**: for the admin. See [Accounts and pages](../accounts-and-pages/).
- **Data**: export and import.

## Export

**Export** downloads `konyha-library-<date>.json`. It holds your recipes, tags, shopping list, ideas, knowledge entries, language and feature switches. It doesn't hold the contributions inbox.

Export now and then. It's the backup that works in every version, and the only one in the [static build](../../install/static/), where Settings shows when you last exported. For server backups, see [Docker](../../install/docker/#backups).

## Import

**Import** reads a file from an export and **replaces** your recipes, tags, shopping list, ideas and knowledge entries with its contents. It doesn't ask first, so export before you import. It also takes the language and feature switches from the file, but never turns contributions on. When the admin imports, the site name changes too.

Older exports are accepted. A file from the static build imports as private recipes.

## Shortcuts

Ctrl or Cmd plus `B` shows or hides the sidebar.
