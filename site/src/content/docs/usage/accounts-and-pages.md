---
title: Accounts and pages
description: Users, personal pages and what the admin does.
---

Every user has their own recipes, tags, ideas, knowledge entries and shopping list. Nobody sees another user's drafts or private recipes, and that includes the admin.

## Personal pages

Each user's recipes live at `/u/<handle>`. A handle is 3 to 30 characters: lowercase letters, digits and hyphens. A few words are reserved, such as `api`, `login` and `settings`. New accounts start with a generated handle, a string of ten letters and digits. Change it in the [first sign-in setup](#first-sign-in) or later in **Settings, Profile**, where the app tells you whether a handle is free. Old `/u/` links stop working after a change, but links to single recipes (`/r/<id>`) keep working.

A display name is optional. It appears on the page and on recipes, and falls back to the handle.

On a site with one user, the owner isn't named anywhere, and `/` shows their page. With several users, the sidebar says "{name}'s recipes" and recipe pages show a byline.

## First sign-in

The first time someone signs in, Konyha shows a setup with three steps:

1. Language.
2. Display name and handle.
3. Which features to show.

Each choice saves as you go. The handle is required to move on from step 2. Every step also has a **Skip setup** button, which keeps a generated handle and the default features. The setup shows once per account. Accounts that existed before it was added don't see it. Everything in it is also in **Settings**. With `AUTH_MODE=none` nobody signs in, so there is no setup.

## The admin

`ADMIN_IDENTITY` names the admin. Their first sign-in claims every recipe that had no owner. Only the admin changes the site name, and only the admin sees **Users** in settings.

Under **Users**, the admin can:

- Create a signup link, with an optional email. It works once and expires.
- Create a reset link for someone who forgot their password. Using it signs that person out everywhere.
- Remove a user. This deletes all of their data. With a proxy sign-in, the account comes back empty on the next sign-in unless you remove their access at the proxy first.

With a proxy sign-in there are no links. People are added in the proxy's policy and get an account on their first sign-in. Konyha sends no email, so pass links on by any channel. Which sign-in methods exist is set by the [auth mode](../../reference/auth-modes/).

## Language and features

Language and the feature switches belong to each user. Visitors see the page owner's language. The theme (light, dark or system) belongs to each visitor's browser.
