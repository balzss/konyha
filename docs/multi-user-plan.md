# Multi-user plan

Goal: one Konyha instance serves a few people you trust (family, flatmates, friends), and each person has their own recipes. This is not multi-tenant hosting, and users can't discover each other. Sharing works the way it does with anyone else: send a link. All three phases are implemented.

Related plans: [self-hosting](self-hosting-plan.md) covers the runtime and the auth modes, and [guest contributions](guest-contributions-plan.md) covers the per-user inbox. This plan starts after the `Db` interface (self-hosting step 1) and client-only mode, and comes before guest contributions. The `client` build supplies a constant implicit user, so every phase here must keep it building.

## Decisions

- **Per-user ownership.** Recipes, tags, ideas and the shopping list belong to one user. There is no shared pool.
- **Visibility comes from status.** `status` has three values: `development`, `ready_private` and `ready_public`. The UI labels them "In development", "Ready (private)" and "Ready (public)". Development recipes are always private. Existing `ready` rows become `ready_public`, so the live site doesn't change. If a recipe ever needs a visibility that status can't express, add a `visibility` column then.
- **Handles.** Every user starts with a random handle and can change it in settings if nobody on the instance has it. URLs use the handle: `/u/<handle>`. Recipe links stay `/r/:id`, so a shared link survives a handle change. Old `/u/<handle>` links break on a change, and there are no redirects.
- **Display name.** A user can set a display name. Others see it in the sidebar's recipes entry ("Cara's recipes"), as a heading on phones and in recipe bylines. It falls back to the handle, except in the sidebar entry, which then stays "Recipes".
- **`/` route.** Signed in: redirect to the user's own page. Signed out: the sign-in page. On an instance with exactly one user, signed-out `/` goes to that user's page, so a single-user site still opens on its recipes.
- **Signed-out context.** A signed-out visitor always views one user's public recipes. The owner comes from the URL (`/u/<handle>`, or the owner of the recipe at `/r/:id`). The sidebar shows only that owner's tags and recipes, and names them in its recipes entry. A phone shows the name as a heading, and a recipe page has a byline linking to the owner's page. On an instance with one user, none of these name the owner, because it's implied. Pages with no owner of their own, such as settings, keep the last owner the visitor viewed in that browser session.
- **Provisioning.** In proxy modes (`cloudflare-access`, `trusted-header`), the proxy's policy is the allowlist, and a user row is created on first sign-in. In `local` mode, the admin creates signup links and the invited person picks their own email and password.
- **Admin.** Defined by the `ADMIN_IDENTITY` env var, not a database role, so nobody can get locked out. The admin is also a normal user. The admin can list users, create signup and reset links, and set instance-wide config. The admin has no extra read access to other users' private recipes.
- **Tags are per user.**
- **Language is a per-user preference**, defaulting to the admin's.
- **No discovery.** No cross-user search or directory.
- **Removing users is deferred.** Revoking proxy access or a `local` session blocks sign-in and leaves the data in place. Decide on delete and cascade later.

## Modes

| Mode                | Users                                                                                |
| ------------------- | ------------------------------------------------------------------------------------ |
| `cloudflare-access` | Access policy is the allowlist. The Access email is the identity.                    |
| `trusted-header`    | The proxy's policy is the allowlist. The identity is the header value.               |
| `local`             | Built-in accounts. The identity is the user's email. The admin creates signup links. |
| `none`              | No sign-in. One implicit user owns everything and is the admin. Public read-only.    |
| `client`            | No backend. One implicit user. See the client-only section of the self-hosting plan. |

In `cloudflare-access` mode, use Access's One-time PIN provider with an email-list policy (or an Access Group). Adding a user means adding their email in the Zero Trust dashboard. Konyha doesn't edit Access policies, because that would need a broad API token in the Worker. Reads stay public, so Access guards a sign-in entry path (for example `/login`) and the write API, and the app sends signed-out visitors there. Cloudflare only sends codes to addresses the policy allows. Zero Trust is free up to 50 users.

Proxy modes can serve several people, because each proxy identity becomes its own user. A broad proxy policy, such as "anyone with a Google login", is open signup. The docs must say so.

## Data model

New migration, `migrations/0006_users.sql`:

- `users`: `id`, `handle` (unique), `display_name` (nullable), `identity` (unique), `language` (nullable), `created_at`.
- `owner_id` on `recipes`, `tags`, `ideas`, `knowledge_entries` and the shopping list items. It's nullable in SQL so existing rows migrate, and code always sets it.
- Tag names become unique per owner instead of globally. Check how the current uniqueness is declared. A table-level constraint means a table rebuild.
- `status` accepts the three new values, and existing `ready` rows become `ready_public`. If the original migration put a `CHECK` on `status`, widening it also means a table rebuild.
- The existing `language` site config value becomes the admin's `users.language` on backfill. Any other site config stays instance-wide.

**Backfill.** When the admin's user row is created (first sign-in, or at startup for `none`), one statement claims every row where `owner_id IS NULL`. Until then, ownerless `ready_public` recipes stay readable through `/r/:id`, and nothing can edit them.

Local accounts (phase 3) get their own migration:

- `password_hash` on `users`.
- `sessions`: token hash, `user_id`, `expires_at`.
- `auth_tokens`: token hash, `kind` (`signup` or `reset`), `user_id` (null for signup), `created_by`, `expires_at`, `used_at`.

## Worker

- **`getUser(req, env)`** replaces the boolean `isEditor`. It returns the user or `null` and switches on `AUTH_MODE` (self-hosting step 5). A proxy-mode user is created on first sign-in.
- **Ownership by construction.** Every query that reads or writes user data takes the owner id in its `WHERE` clause (`WHERE id = ? AND owner_id = ?`). Another user's row is simply not found, and the API returns 404, not 403. A missing owner check is the main risk in this plan, so it has its own tests.
- **Read visibility.** A viewer sees every `ready_public` recipe, plus all of their own. `development` and `ready_private` are visible only to the owner, including for the admin.
- **Scoped reads.** The list, tag and search endpoints take the page owner's handle and apply that rule. Tag names and counts for visitors cover public recipes only, otherwise private tag names leak.
- **New routes**
  - `GET /api/me` returns the current user or `null`.
  - `PATCH /api/me` changes handle, display name and language. The handle must be unused.
  - `GET /api/users/:handle` is public and returns handle, display name and, later, whether the user accepts contributions.
  - `GET /api/admin/users` is admin only.
  - `local` mode adds `POST /api/auth/signup`, `login`, `logout` and `password`, plus the admin routes `POST /api/admin/signup-links` and `POST /api/admin/users/:id/reset-link`.
- **Handle rules.** Lowercase letters, digits and hyphens, 3 to 30 characters. Reject reserved words that collide with routes (`api`, `u`, `r`, `login`, `signup`, `settings`, `admin`). The random starting handle is a short unguessable string.
- **Export and import** act on the signed-in user's own data. Import assigns the importer as owner and maps old `ready` to `ready_public`.

### Local accounts

- Passwords are hashed with PBKDF2 through WebCrypto, so one code path runs on Workers and Node. Check the Workers iteration limit before picking the count.
- Sessions use a random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Only a hash is stored, so a session can be revoked by deleting its row. A password change or reset ends the user's other sessions. There is no admin route for revoking one. Default expiry is 30 days, sliding. Confirm the default.
- Signup and reset links are random tokens, stored as hashes, single use, and expire after 7 days by default. Confirm the default. The admin copies the link and sends it over any channel.
- Email is only a login identifier. It isn't verified, and Konyha sends no email.
- Login (limited by email and by IP), signup and password routes go through the shared `rateLimit` function (self-hosting step 5).
- Bootstrap: on first start, if no admin exists, print a one-time signup link for `ADMIN_IDENTITY` to the log. Don't use an open "first visitor becomes admin" page.
- `sameOriginWrites` stays on for all cookie-based modes.

## Frontend

- **Routes.** `/` (redirect or sign-in), `/u/:handle`, `/r/:id`, `/login`, `/signup/:token`, and a users dialog in settings. Tag filters stay in `?tag=` on the user's page, so there is no per-tag route.
- **Edit mode.** `useSession()` returns the current user. Edit UI follows ownership at three levels: signed in (own-only pages and queries), the page owner's own list (`usePageOwner().isOwn`), and one recipe (`user.id === recipe.ownerId`). `EditorOnly` is the signed-in guard, and `/r/:id/edit` checks the owner. UI hiding is never the protection, and the worker checks ownership regardless.
- **Page owner.** `usePageOwner()` resolves it from the URL, the owner `PageShell` was given, the visitor's last viewed owner, or the signed-in user. The sidebar scopes its counts and tags to it, and shows "Back to my recipes" when a signed-in user views someone else's page.
- **Own-only pages.** The shopping list, ideas, settings and export belong to the signed-in user.
- **Settings.** A profile button opens a dialog with handle (with availability check), display name and language, and in `local` mode a password change. It notes that changing the handle breaks old `/u/` links and that recipe links keep working.
- **Users dialog.** In settings, for the admin identity only. It lists users, and in `local` mode it creates signup and reset links.
- Strings in `messages/en.json` and `messages/hu.json`. Page titles use `usePageTitle`. Spacing follows the 4 px grid.
- `CLAUDE.md` describes the ownership model and the edit gates.

## Tests

- Isolation: user A can't read, edit or delete user B's private recipes, tags, ideas or shopping items. The admin can't read them either. Public recipes are readable by anyone.
- Visibility: `development` and `ready_private` never appear in another user's lists, tag counts, search, export or link previews.
- Tags: the same tag name can exist for two users, and per-user counts don't mix.
- Handles: uniqueness, validation, reserved words, and a change that leaves `/r/:id` working.
- Backfill: the admin's first sign-in claims ownerless rows once. A second user doesn't.
- Per auth mode: provisioning on first sign-in, and the admin match.
- `local` mode: signup tokens are single use and expire, login failures hit the rate limit, a revoked session stops working, and password change and reset work.
- Migration: existing `ready` rows become `ready_public`.
- The `client` build still compiles and passes the shared suites with its constant user.

## Phases

1. Done. Migration, `getUser`, ownership in queries, the status split, per-user tags, language backfill and worker tests. It works in `cloudflare-access` mode, so your live site can adopt it first.
2. Done. Frontend: `/u/:handle` routing, page owner, the `/` redirect and sign-in page, profile settings, the users dialog.
3. Done. `local` mode: accounts, sessions, signup and reset links, login and signup pages. It shipped with `trusted-header` and `rateLimit` from the self-hosting plan.

## Data and privacy

New personal data: email addresses, display names, handles and (in `local` mode) password hashes and session records. These are PII and credentials, so GDPR applies if there are EU users, and the person running the instance is the data controller. Store only hashes of passwords and tokens. Run a Security review on the `local` auth code before release, and a quick Privacy check before inviting people.

## Later

- Removing users, with delete and cascade rules.
- A `visibility` column, if status stops being enough.
- Redirects for old handles.
- Email delivery for signup and reset links.
- Sharing a single private recipe by secret link.

## Not planned

- Discovery, directories or cross-user search.
- Roles beyond admin and user.
- Multi-tenant hosting.
- Social features such as follows, comments or likes.
