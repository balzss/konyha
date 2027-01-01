---
title: Docker
description: Run Konyha on your own server with Docker Compose.
---

This runs the Node server with a SQLite file on a volume. It suits a home server or a small VPS.

## Start it

```sh
curl -O https://raw.githubusercontent.com/balzss/konyha/main/docker-compose.yml
echo 'ADMIN_IDENTITY=you@example.com' > .env
docker compose up -d
```

The `.env` file keeps `ADMIN_IDENTITY` set for every later `docker compose` command in this directory. Compose refuses to run any of them without it.

This pulls the latest release from `ghcr.io/balzss/konyha`. The image is built for amd64 and arm64. To pin a version, replace `latest` in the compose file with a tag like `0.2.0`.

The site is on http://localhost:8080, or port 8080 of the server's address. The database lives in the `konyha-data` volume (`/data/konyha.db`). The app applies any new migrations when it starts.

## Check that it runs

```sh
docker compose ps
curl -fsS http://localhost:8080/api/session
```

`docker compose ps` shows `healthy` after about 10 seconds. The `curl` call prints a JSON session and exits 0.

## Create the admin account

The image uses built-in accounts, so `ADMIN_IDENTITY` must be your email. On first start the log prints a one-time link that creates your account:

```sh
docker compose logs konyha | grep "Create the admin"
```

Without `PUBLIC_URL` the link starts with `http://0.0.0.0:8080`. Replace `0.0.0.0` with the address you use to reach the server, such as `192.168.1.20`. Open the link in a browser, choose a password, and you're signed in. A short [setup](../../usage/accounts-and-pages/#first-sign-in) follows, where you pick a language, a name and handle, and which features to show. This step needs a person, because the password and those choices are theirs. If you're handing the install to an AI agent, it should stop here and give you the link. The [agent install brief](../agents/) has the full sequence.

To add other people, open Users in settings and create a signup link for each. A link works once and expires after 7 days. If someone forgets their password, create a reset link for them in the same place.

## Settings

Set environment variables in `docker-compose.yml` or a `.env` file. The [environment reference](../../reference/environment/) lists all of them. To sign in some other way, see [auth modes](../../reference/auth-modes/).

## Reverse proxy and TLS

Put a proxy in front for HTTPS. The server speaks plain HTTP, so tell it its public address with `PUBLIC_URL`. Without it the server sees `http://` while the browser sends an `https://` origin, so every edit is rejected and link previews carry `http` links. The proxy has to pass the `Host` header through. Caddy does by default.

Set `TRUSTED_PROXY_HEADER` too, so the login and contribution limits count each visitor's address instead of the proxy's. The server reads the first address in the header. That's safe only when the proxy replaces any value a visitor sends, so check how yours treats the header. With nginx, use `proxy_set_header X-Forwarded-For $remote_addr;`, not `$proxy_add_x_forwarded_for`, which appends to the visitor's own value.

A compose file with [Caddy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy), which gets certificates by itself:

```yaml
services:
  konyha:
    image: ghcr.io/balzss/konyha:latest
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

The Caddyfile:

```
recipes.example.com {
	reverse_proxy konyha:8080
}
```

## Backups

The database is one file. After a clean stop it is complete in `konyha.db`. While the server runs, recent writes can still sit in the `-wal` and `-shm` files next to it, so don't copy `konyha.db` alone from a running container.

```sh
docker compose stop konyha
docker run --rm -v konyha_konyha-data:/data -v "$PWD":/backup alpine cp /data/konyha.db /backup/konyha-backup.db
docker compose start konyha
```

The volume name starts with your compose project name. `docker volume ls` shows it. To back up while the server runs, use [Litestream](https://litestream.io), which replicates a SQLite file continuously. When you're signed in, the export on the settings page is a portable JSON backup too.

## Updating

```sh
docker compose pull
docker compose up -d
```

Back up first. New migrations run when the container starts. The [changelog](https://github.com/balzss/konyha/releases) lists what changed in each release.

## Build from source

To run unreleased changes, build the image yourself:

```sh
git clone https://github.com/balzss/konyha.git
cd konyha
docker build -t konyha .
```

Then set `image: konyha` in the compose file.

## Starter recipes

The Node server has no seed command yet. Once you can sign in, import `db/seed-data.json` from the settings page. Import replaces everything.
