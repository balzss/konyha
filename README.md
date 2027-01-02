# Konyha Recipe Manager

Konyha (Hungarian for "kitchen") is a minimalist, self-hosted recipe manager web app for developing your own recipes. Writing one, changing it and looking it up while you cook all take a few taps.

It leaves things out on purpose: no ratings, no macros, no images, and no one-click import from the web. It's for recipes you work on, not ones you collect. Sharing, a shopping list, guest contributions, ideas and a knowledge base sit beside it, and you can switch each one off.

Anyone can browse the public recipes. You sign in to add and change them.

You host it yourself: on your own server with Docker, on Cloudflare, or as a static build that keeps its data in the browser.

**[Documentation](https://balzss.github.io/konyha/)** · **[Live demo](https://balzss.github.io/konyha/demo/)**

> **Alpha.** Konyha is alpha software. Breaking changes can land in any release, with no migration path and no support promised. Back up your data before you update.

## Run it

| Version | Data lives in | Guide |
|---|---|---|
| Docker | A SQLite file on your server | [Install with Docker](https://balzss.github.io/konyha/install/docker/) |
| Cloudflare | D1 | [Deploy to Cloudflare](https://balzss.github.io/konyha/install/cloudflare/) |
| Static build | One browser | [Static build](https://balzss.github.io/konyha/install/static/) |

Docker quick start:

```sh
curl -O https://raw.githubusercontent.com/balzss/konyha/main/docker-compose.yml
echo 'ADMIN_IDENTITY=you@example.com' > .env
docker compose up -d
docker compose logs konyha | grep "Create the admin"
```

The site is on http://localhost:8080. Open the link from the log to create your account. Running it with an AI agent? Point it at the [agent install brief](https://balzss.github.io/konyha/install/agents/). Settings, sign-in modes, proxies, backups and usage are in the [documentation](https://balzss.github.io/konyha/).

## How it works

- **Frontend:** Vite, React and React Router, with Tailwind and shadcn/ui. English and Hungarian via `use-intl`. Installable as a PWA, including the in-browser client build.
- **Backend:** one [Hono](https://hono.dev) app in `worker/`. It serves the API under `/api/*` and the built site. It runs as a Cloudflare Worker, or as a Node server (`server/`) that the Docker image starts.
- **Data:** SQLite. Cloudflare D1 on Cloudflare, a database file on Docker. Schema in `migrations/`, starter recipes in `db/seed.sql`.
- **Auth:** built-in accounts, Cloudflare Access, or a reverse proxy that sets a header. The app checks who you are on every write and on the shopping list. Reads are public.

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

In `builtin` mode the settings page links to `/login`, and the session lives in an `HttpOnly` cookie that holds a random token. The database keeps only its hash. `trusted-header` mode reads the email from the proxy's header on every request. The rest of this section describes Cloudflare Access.

The settings page links to `/auth/login`. Access guards that path, so you sign in there. Access sets a `CF_Authorization` cookie for the whole domain. The app validates that token (issuer, audience, expiry, signature) on every write, on the shopping list and on export, on the Worker and on the Node server alike. `GET /api/session` tells the UI who is signed in. Hiding buttons is only a convenience. The server enforces the rules.

## Data

- Dates are stored as ISO strings, and ingredients and instructions as JSON text.
- The shopping list is only visible when you're signed in, and it's yours alone.
- The language and the optional features are each user's own. How a visitor sorts and lays out the lists is saved in their own browser, so anyone can change it.

## Privacy

The contribute form collects a guest's name, which is personal data. See [Privacy](https://balzss.github.io/konyha/reference/privacy/) before you turn it on for the public.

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
