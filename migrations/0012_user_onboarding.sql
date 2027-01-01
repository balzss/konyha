-- A new user sees the first-run setup once. onboarded_at is when they finished or skipped it, and
-- null means they haven't yet. Everyone who exists now is done, so an upgrade changes nothing for them.

ALTER TABLE users ADD COLUMN onboarded_at TEXT;

UPDATE users SET onboarded_at = created_at;
