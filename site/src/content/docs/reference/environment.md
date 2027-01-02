---
title: Environment variables
description: Settings for the Node server and the Docker image.
---

Set these in `docker-compose.yml` or a `.env` file. The repository's [`.env.example`](https://github.com/balzss/konyha/blob/main/.env.example) has the same list with comments.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | Port to listen on. |
| `HOST` | `127.0.0.1`, `0.0.0.0` in the image | Address to listen on. |
| `PUBLIC_URL` | unset | The address visitors use, such as `https://recipes.example.com`. Set it when a proxy ends TLS in front of the server. |
| `DB_PATH` | `./data/konyha.db`, `/data/konyha.db` in the image | The SQLite file. |
| `ASSETS_DIR` | `dist/client` | The built frontend. |
| `AUTH_MODE` | `none`, `builtin` in the image | `none`, `builtin`, `cloudflare-access` or `trusted-header`. See [auth modes](../auth-modes/). |
| `TEAM_DOMAIN` | unset | Your Access team domain, `<team>.cloudflareaccess.com`. Required for `cloudflare-access`. |
| `POLICY_AUD` | unset | The Access application's audience tag. Required for `cloudflare-access`. |
| `TRUSTED_HEADER` | `Remote-User` | `trusted-header` mode: the request header that carries the signed-in email. |
| `TRUSTED_PROXY_HEADER` | unset | The header your reverse proxy sets to the visitor's address: `X-Forwarded-For` for most proxies, `CF-Connecting-IP` behind Cloudflare. Login and guest contribution limits count attempts by address. Without this they use the socket address, which behind a proxy is the proxy's, so every visitor shares one limit. Name only a header the proxy sets itself and overwrites on every request, or visitors can send their own address and skip the limits. See [Docker](../../install/docker/#reverse-proxy-and-tls). |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | unset | Cloudflare Turnstile keys. Set both to add a captcha to the form guests use to contribute a recipe. Without them the form relies on a honeypot field and a per-address rate limit. |
| `ADMIN_IDENTITY` | unset | The admin's email, the one you sign in with. Required for `builtin`. Their first sign-in claims the recipes that exist before users do, and only they change the site name. |

The server never reads `DEV_AUTH_BYPASS`, so a stray variable can't make every visitor an editor.
