# Konyha Recipe Manager

Konyha (Hungarian for "kitchen") is a recipe site. Anyone can browse the recipes. The owner signs in on the settings page to add and change them.

You can run it on your own server with Docker, or on Cloudflare.

## How it works

- **Frontend:** Vite, React and React Router, with Tailwind and shadcn/ui. English and Hungarian via `use-intl`. Installable as a PWA, including the in-browser client build.
- **Backend:** one [Hono](https://hono.dev) app in `worker/`. It serves the API under `/api/*` and the built site. It runs as a Cloudflare Worker, or as a Node server (`server/`) that the Docker image starts.
- **Data:** SQLite. Cloudflare D1 on Cloudflare, a database file on Docker. Schema in `migrations/`, starter recipes in `db/seed.sql`.
- **Auth:** built-in accounts, Cloudflare Access, or a reverse proxy that sets a header. The app checks who you are on every write and on the shopping list. Reads are public.

## Run it yourself with Docker

```sh
docker compose up --build
```

The site is on http://localhost:8080. The SQLite database lives in the `konyha-data` volume (`/data/konyha.db`), and the app applies any new migrations when it starts.

The image uses built-in accounts, so set `ADMIN_IDENTITY` to your email (the compose file asks for it). On first start the log prints a one-time link that creates your account:

```sh
ADMIN_IDENTITY=you@example.com docker compose up --build
docker compose logs konyha | grep "Create the admin"
```

Open the link, choose a password, and you're signed in. Add other people from Users in settings: create a signup link and send it to them. The link works once and expires after 7 days. If someone forgets their password, create a reset link for them in the same place.

### Settings

Set these as environment variables, in `docker-compose.yml` or a `.env` file. [.env.example](.env.example) has the same list with comments.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | Port to listen on. |
| `HOST` | `127.0.0.1`, `0.0.0.0` in the image | Address to listen on. |
| `PUBLIC_URL` | unset | The address visitors use, such as `https://recipes.example.com`. Set it when a proxy ends TLS in front of the server. |
| `DB_PATH` | `./data/konyha.db`, `/data/konyha.db` in the image | The SQLite file. |
| `ASSETS_DIR` | `dist/client` | The built frontend. |
| `AUTH_MODE` | `none`, `local` in the image | `none`, `local`, `cloudflare-access` or `trusted-header`. |
| `TEAM_DOMAIN` | unset | Your Access team domain, `<team>.cloudflareaccess.com`. Required for `cloudflare-access`. |
| `POLICY_AUD` | unset | The Access application's audience tag. Required for `cloudflare-access`. |
| `TRUSTED_HEADER` | `Remote-User` | `trusted-header` mode: the request header that carries the signed-in email. |
| `TRUSTED_PROXY_HEADER` | unset | The header your reverse proxy sets to the visitor's address: `X-Forwarded-For` for most proxies, `CF-Connecting-IP` behind Cloudflare. Login and guest contribution limits count attempts by address. Without this they use the socket address, which behind a proxy is the proxy's, so every visitor shares one limit. Name only a header the proxy sets itself and overwrites on every request, or visitors can send their own address and skip the limits. See [Reverse proxy and TLS](#reverse-proxy-and-tls). |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | unset | Cloudflare Turnstile keys. Set both to add a captcha to the form guests use to contribute a recipe. Without them the form relies on a honeypot field and a per-address rate limit. |
| `ADMIN_IDENTITY` | unset | The admin's email, the one you sign in with. Required for `local`. Their first sign-in claims the recipes that exist before users do, and only they change the site name. |

The server never reads `DEV_AUTH_BYPASS`, so a stray variable can't make every visitor an editor.

### Auth modes

Whoever can write to the site is decided by this setting and by whatever sits in front of it, so treat it like any login.

- **`none`** (default outside Docker). Nobody can edit. The site is public and read-only.
- **`local`** (default in Docker). Built-in accounts. The admin creates signup and reset links, and each person picks their own password. Passwords are stored as PBKDF2 hashes and sessions last 30 days from the last visit. Konyha sends no email, so the admin passes links on by any channel. Logins are rate limited by email and by address. Run it behind HTTPS (`PUBLIC_URL`), so the session cookie is marked `Secure`.
- **`cloudflare-access`.** The server checks the Access token itself (issuer, audience, expiry and signature), so editing works wherever the token reaches it. Access has to guard `/auth/*`, which means the site's hostname has to go through Cloudflare. For a server at home or on a VPS, the usual way is a [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/). Create a self-hosted Access application for `your.domain/auth/*` with an Allow policy for your email, then set `TEAM_DOMAIN` and `POLICY_AUD`. Reads stay public, and visitors who never sign in never see Access.
- **`trusted-header`.** For Authelia, Authentik, Pocket ID and similar. The proxy signs people in and sets a header (`Remote-User` unless `TRUSTED_HEADER` says otherwise) to their email. Konyha believes that header, so **the proxy must be the only way to reach the server**, and it must remove any copy of the header a visitor sends. Otherwise anyone can sign in as anyone, the admin included. Bind the server to a private address and don't publish its port. The proxy's policy is the allowlist, and a policy that admits anyone is open signup. The proxy guards the sign-in path `/auth/login` and the write API, and reads stay public.

### Reverse proxy and TLS

Put a proxy in front for HTTPS. The server speaks plain HTTP, so tell it its public address with `PUBLIC_URL`. Without it the server sees `http://` while the browser sends an `https://` origin, so every edit is rejected and the link previews carry `http` links. The proxy has to pass the `Host` header through. Caddy does by default.

Set `TRUSTED_PROXY_HEADER` too, so the login and contribution limits count each visitor's address instead of the proxy's. The server reads the first address in the header. That's safe only when the proxy replaces any value a visitor sends, so check how yours treats the header. With nginx, use `proxy_set_header X-Forwarded-For $remote_addr;`, not `$proxy_add_x_forwarded_for`, which appends to the visitor's own value.

A compose file with [Caddy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy), which gets certificates by itself:

```yaml
services:
  konyha:
    build: .
    environment:
      PUBLIC_URL: https://recipes.example.com
      TRUSTED_PROXY_HEADER: X-Forwarded-For
    volumes:
      - konyha-data:/data
    restart: unless-stopped
  caddy:
    image: caddy:2
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy-data:/data
    restart: unless-stopped

volumes:
  konyha-data:
  caddy-data:
```

```
recipes.example.com {
	reverse_proxy konyha:8080
}
```

### Backups

The database is one file. After a clean stop it is complete in `konyha.db`. While the server runs, recent writes can still sit in the `-wal` and `-shm` files next to it, so don't copy `konyha.db` alone from a running container.

```sh
docker compose stop konyha
docker run --rm -v konyha_konyha-data:/data -v "$PWD":/backup alpine cp /data/konyha.db /backup/konyha-backup.db
docker compose start konyha
```

The volume name starts with your compose project name. `docker volume ls` shows it. To back up while the server runs, use [Litestream](https://litestream.io), which replicates a SQLite file continuously. When you are signed in, the export on the settings page is a portable JSON backup too.

### Updating

```sh
git pull
docker compose up -d --build
```

Back up first. New migrations run when the container starts.

### Starter recipes

The Node server has no seed command yet. Once you can sign in, import `db/seed-data.json` from the settings page. Import replaces everything.

## Deploy to Cloudflare (optional)

1. **Database.** Run `npx wrangler login`, then `npx wrangler d1 create konyha`. Put the printed `database_id` into `wrangler.jsonc`. Then run `npm run db:migrate:remote` and, if you want the starter recipes, `npm run db:seed:remote`.
2. **Site.** In the Cloudflare dashboard go to Workers & Pages, Create, Import a repository, and pick this repo. Production branch `main`, build command `npm run build`, deploy command `npx wrangler deploy`. Workers Builds then deploys on every push or merge to `main`.
3. **Domain.** Add a custom domain to the Worker (Settings, Domains & Routes). Access works on it, and you can then turn off the `workers.dev` and preview URLs. The Worker rejects writes without a valid token on every hostname, so the `workers.dev` URL stays read-only either way.
4. **Sign-in.** In Zero Trust, Access, Applications, add a self-hosted application for `your.domain/auth/*`. Add one Allow policy that includes only your email. Copy the application's **Audience tag** and your **team domain** (`<team>.cloudflareaccess.com`) into the `vars` block of `wrangler.jsonc` as `POLICY_AUD` and `TEAM_DOMAIN`, and push.

Until `TEAM_DOMAIN` and `POLICY_AUD` are set, nobody can edit. Also set `ADMIN_IDENTITY` to your email, with `npx wrangler secret put ADMIN_IDENTITY` or in the `vars` block of `wrangler.jsonc`. A variable added only in the dashboard can be removed by the next `wrangler deploy`. Sign in once after the deploy: that first sign-in claims your existing recipes, and until it happens visitors see no recipe list.

If you fork this, replace four values in `wrangler.jsonc`: the custom domain in `routes`, the `database_id`, `TEAM_DOMAIN` and `POLICY_AUD`. They identify your account's resources and are not secrets, so they stay in the committed file that Workers Builds deploys from.

## Develop locally

On the Worker, with Cloudflare's local D1:

```sh
npm install
cp .dev.vars.example .dev.vars   # treats you as the signed-in editor, local only
npm run db:migrate:local
npm run db:seed:local            # optional starter recipes
npm run dev
```

On the Node server, with SQLite:

```sh
npm run build
npm start                        # http://localhost:8080, data in ./data/konyha.db
```

Other scripts: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.
`npm run db:gen-seed` rebuilds `db/seed.sql` from `db/seed-data.json`.

## How sign-in works

In `local` mode the settings page links to `/login`, and the session lives in an `HttpOnly` cookie that holds a random token. The database keeps only its hash. `trusted-header` mode reads the email from the proxy's header on every request. The rest of this section describes Cloudflare Access.

The settings page links to `/auth/login`. Access guards that path, so you sign in there. Access sets a `CF_Authorization` cookie for the whole domain. The app validates that token (issuer, audience, expiry, signature) on every write, on the shopping list and on export, on the Worker and on the Node server alike. `GET /api/session` tells the UI who is signed in. Hiding buttons is only a convenience. The server enforces the rules.

## Users and pages

Everyone you let in has their own recipes, tags, ideas, knowledge entries and shopping list. Behind Cloudflare Access or a trusted-header proxy, the proxy's policy is the allowlist: add an email there and that person gets an account on their first sign-in. A policy that admits anyone is open signup. With `local` accounts, only a signup link from the admin makes an account.

- **Pages.** A user's recipes live at `/u/<handle>`. The handle starts random, and each user can change it under Profile in settings. Recipe links (`/r/<id>`) keep working when a handle changes, but old `/u/` links don't.
- **Visibility.** A recipe is *In development*, *Ready (private)* or *Ready (public)*. Visitors and other users see only public ones. Only the owner sees the rest, the admin included.
- **Names.** A user can set a display name. On a site with one user nothing names the owner, because it's implied. With several, the sidebar entry reads "Cara's recipes" and a recipe page has a byline.
- **Contributions.** A user can let visitors send them a recipe, with the Contributions switch under Features in settings. A guest fills in a form at `/u/<handle>/contribute`. The recipe waits in the user's Contributions inbox, and nothing is public until the user publishes it. Published recipes show "Contributed by" with the guest's name. The user can credit a name by hand when they enter a recipe for someone. The form is off by default, and not available in `none` mode, where nobody can sign in to review it.
- **Admin.** `ADMIN_IDENTITY` names the admin. Their first sign-in claims the recipes that existed before users did. Only they change the site name, and they see the list of users under Users in settings.

## Data

- Export and import (JSON) are on the settings page when you're signed in. Import replaces your own recipes, tags, ideas and shopping list.
- Dates are stored as ISO strings, and ingredients and instructions as JSON text.
- The shopping list is only visible when you're signed in, and it's yours alone.
- The site name lives in the database and belongs to the admin. The language and the optional features are each user's own. How a visitor sorts and lays out the lists is saved in their own browser, so anyone can change it.

## Privacy

The contribute form collects one piece of personal data: the name a guest types. It is shown publicly next to the recipe once the owner publishes it, and the owner can clear it or delete the recipe. No email or other contact detail is collected. The rate limiter keeps the visitor's address in a counter row for the length of its window, then deletes it. With Turnstile enabled, Cloudflare processes the visitor's address and browser signals to run the check. The person running the instance is the data controller, so run a Privacy check before turning the form on for the public. If you have EU visitors, GDPR applies.

## Optional features

Everyone chooses their own features under Features on the settings page, so their menus show only what they use. The shopping list, ideas and the knowledge base, a private place for cooking facts that aren't recipes, start on. The archive and contributions, which let visitors send you recipes, start off.

Switching a feature off hides it from the interface and stops its requests. It doesn't delete data, and switching it back on restores everything. The API doesn't change either, with one exception: a user who switches contributions off stops taking submissions, and the ones already waiting stay until it's back on. Export and import carry the data either way. Adding a feature is described in [CLAUDE.md](CLAUDE.md).

## Project layout

```
src/app/        Entry point, router, providers and the app shell (sidebar, page frame)
src/features/   One folder per feature: recipes, tags, ideas, knowledge, shopping-list, settings
src/components/ Generic UI: shadcn primitives (ui/), layout, inputs, feedback
src/hooks/      Hooks shared by several features
src/lib/        Generic helpers (API client, URLs, view preferences)
shared/         Types and helpers both the app and the server import
worker/         The Hono app: API routes (api.ts), queries (db/), Access check (auth.ts)
server/         Node entry: runs the same app on SQLite, plus its settings, static files and tests
migrations/     Schema migrations
db/             Seed data
test/           Worker suites (run in the Workers runtime and on Node), and the Node test setup in test/node/
```

The rules for where code goes, how files are named and what may import what are in [CLAUDE.md](CLAUDE.md).

## License

See [LICENSE](LICENSE).
