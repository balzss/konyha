---
title: Cloudflare
description: Run Konyha as a Cloudflare Worker with D1.
---

This runs the same app as a Worker with a D1 database, so there's no server to look after. Sign-in goes through Cloudflare Access.

Fork the repository first, then follow these steps in your fork.

1. **Database.** Run `npx wrangler login`, then `npx wrangler d1 create konyha`. Put the printed `database_id` into `wrangler.jsonc`. Then run `npm run db:migrate:remote` and, if you want the starter recipes, `npm run db:seed:remote`.
2. **Site.** In the Cloudflare dashboard go to Workers & Pages, Create, Import a repository, and pick your fork. Production branch `main`, build command `npm run build`, deploy command `npx wrangler deploy`. Workers Builds then deploys on every push or merge to `main`.
3. **Domain.** Add a custom domain to the Worker (Settings, Domains & Routes). Access works on it, and you can then turn off the `workers.dev` and preview URLs. The Worker rejects writes without a valid token on every hostname, so the `workers.dev` URL stays read-only either way.
4. **Sign-in.** In Zero Trust, Access, Applications, add a self-hosted application for `your.domain/auth/*`. Add one Allow policy that includes only your email. Copy the application's **Audience tag** and your **team domain** (`<team>.cloudflareaccess.com`) into the `vars` block of `wrangler.jsonc` as `POLICY_AUD` and `TEAM_DOMAIN`, and push.

**Adding people.** Konyha has no invite step here, because Access is the allowlist. Add their email (or an email domain) to the Allow policy of the Access application. They open `/auth/login`, sign in through Access, and get an account on their first sign-in. Deleting a user in Konyha doesn't revoke access, so remove them from the policy too, or the next sign-in makes a new empty account.

Until `TEAM_DOMAIN` and `POLICY_AUD` are set, nobody can edit. Also set `ADMIN_IDENTITY` to your email, with `npx wrangler secret put ADMIN_IDENTITY` or in the `vars` block of `wrangler.jsonc`. A variable added only in the dashboard can be removed by the next `wrangler deploy`.

Sign in once after the deploy. That first sign-in claims your existing recipes, and until it happens visitors see no recipe list.

## Values to replace in a fork

Four values in `wrangler.jsonc` identify your account's resources: the custom domain in `routes`, the `database_id`, `TEAM_DOMAIN` and `POLICY_AUD`. They aren't secrets, so they stay in the committed file that Workers Builds deploys from.
