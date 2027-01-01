---
title: Install brief for AI agents
description: The shortest complete path to a running Konyha on a Linux host with Docker, written for an AI agent.
---

This page is a checklist for an AI agent installing Konyha on a server with Docker. A person can follow it too. The [Docker page](../docker/) explains each step in more depth.

## Before you start

- A Linux host (amd64 or arm64) with Docker Engine and Docker Compose v2. Check with `docker compose version`.
- Port 8080 free on the host, or pick another port in the compose file.
- The admin's email address. Ask the person for it. Don't invent one.
- A shell on the host, or SSH access to it.

If the host is a Proxmox LXC container, Docker needs nesting enabled on the container (`nesting=1`, and `keyctl=1` if the container is unprivileged). A VM needs nothing special.

## Install

Run these in an empty directory. Replace the email.

```sh
curl -O https://raw.githubusercontent.com/balzss/konyha/main/docker-compose.yml
ADMIN_IDENTITY=admin-email@example.com docker compose up -d
```

`docker compose up` fails at once if `ADMIN_IDENTITY` is missing. The first start pulls the image, which takes a minute on a slow link.

Write the email into a `.env` file next to the compose file (`ADMIN_IDENTITY=...`) so later `docker compose` commands in that directory keep working without it.

## Check that it runs

```sh
docker compose ps
curl -fsS http://localhost:8080/api/session
```

The container should show `healthy` within about 30 seconds, and `curl` should exit 0. If not, read `docker compose logs konyha` and fix what it names. A common cause is a port already in use.

## Hand off to the person

Get the one-time admin link:

```sh
docker compose logs konyha | grep "Create the admin"
```

The link starts with `http://0.0.0.0:8080` unless `PUBLIC_URL` is set. Replace `0.0.0.0` with the address the person uses to reach the host, for example its LAN IP. Give them the link. They open it and choose a password, which takes a person. Don't try to do this step yourself, and don't choose the password for them.

The link works once. If it was used or lost, run `docker compose restart konyha` and read the log again, which prints a new link as long as the admin has no password yet.

## Behind a reverse proxy

Skip this if the person reaches the site by address and port.

If a proxy ends TLS in front of Konyha, set `PUBLIC_URL` (for example `https://recipes.example.com`) and `TRUSTED_PROXY_HEADER` (usually `X-Forwarded-For`) in the compose file's `environment` block, then run `docker compose up -d` again. Without `PUBLIC_URL`, every edit is rejected. Read [Reverse proxy and TLS](../docker/#reverse-proxy-and-tls) before setting `TRUSTED_PROXY_HEADER`, because it is only safe when the proxy overwrites the header.

## Afterwards

- Data lives in the `konyha-data` Docker volume. [Back it up](../docker/#backups) before updating.
- Update with `docker compose pull && docker compose up -d`.
- All settings are in the [environment reference](../../reference/environment/).
