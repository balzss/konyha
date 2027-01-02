---
title: Auth modes
description: How people sign in, and who can edit.
---

`AUTH_MODE` decides who can write to the site, together with whatever sits in front of it. Treat it like any login. Reads are public in every mode, but visitors only see recipes marked public.

## `none`

The default outside Docker. Nobody can edit. The site is public and read-only.

## `builtin`

The default in Docker. Built-in accounts. The admin creates signup and reset links, and each person picks their own password. Passwords are stored as PBKDF2 hashes, and sessions last 30 days from the last visit. Konyha sends no email, so the admin passes links on by any channel. Logins are rate limited by email and by address. Run it behind HTTPS (`PUBLIC_URL`) so the session cookie is marked `Secure`. `ADMIN_IDENTITY` is required.

## `cloudflare-access`

The server checks the Access token itself (issuer, audience, expiry and signature), so editing works wherever the token reaches it. Access has to guard `/auth/*`, which means the site's hostname has to go through Cloudflare. For a server at home or on a VPS, the usual way is a [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/).

Create a self-hosted Access application for `your.domain/auth/*` with an Allow policy for your email, then set `TEAM_DOMAIN` and `POLICY_AUD`. Visitors who never sign in never see Access.

The Access policy is the allowlist. To add someone, allow their email in the policy. Their account is created on their first sign-in. To remove someone, delete them in **Users** and remove them from the policy.

## `trusted-header`

For Authelia, Authentik, Pocket ID and similar. The proxy signs people in and sets a header (`Remote-User` unless `TRUSTED_HEADER` says otherwise) to their email. Konyha believes that header, so **the proxy must be the only way to reach the server**, and it must remove any copy of the header a visitor sends. Otherwise anyone can sign in as anyone, the admin included.

Bind the server to a private address and don't publish its port. The proxy's policy is the allowlist, and a policy that admits anyone is open signup. The proxy guards the sign-in path `/auth/login` and the write API. To add someone, allow them in the proxy. Their account is created on their first sign-in.
