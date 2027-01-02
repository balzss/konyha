---
title: Getting started
description: Pick how to run Konyha, then write your first recipe.
---

Konyha is a small recipe manager web app that you host yourself, for writing and reading your own recipes quickly. [Why Konyha](../philosophy/) explains what it does and what it skips on purpose.

:::caution[Alpha]
Konyha is alpha software. Breaking changes can land in any release, with no migration path and no support promised. Back up your data before you update.
:::

## Pick how to run it

| Version | Data lives in | Sign-in | Good for |
|---|---|---|---|
| Docker | A SQLite file on your server | Built-in accounts, or a proxy header | Self-hosting for a household or a few people |
| Cloudflare | D1 | Cloudflare Access | Hosting with no server to manage |
| Static (client-only) | One browser | None | Trying it out, or a personal copy on any static host |

- [Docker](../install/docker/), or the [install brief for AI agents](../install/agents/)
- [Cloudflare](../install/cloudflare/)
- [Static build](../install/static/)

## Your first five minutes

1. Sign in. A short setup asks for your language, your name and handle, and which features to show. Skip it if you like, and change any of it later in Settings. The static build has no setup. See [First sign-in](../usage/accounts-and-pages/#first-sign-in).
2. Open **New recipe** and write a title, a few ingredients and the steps. Paste [Markdown](../usage/recipes/#markdown) if you'd rather type it all in one go.
3. Add a tag or two so you can find it later.
4. Save it as a draft while you're still changing it, and mark it ready when it's done.
5. Open the [share dialog](../usage/recipes/#share) to send it to someone.

Then see [Recipes](../usage/recipes/) for the rest.
