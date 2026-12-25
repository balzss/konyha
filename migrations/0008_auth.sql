-- Local accounts and rate limiting.
-- password_hash is null for users who sign in through a proxy. Sessions and auth tokens store only
-- hashes, so a copy of the database can't be used to sign in. Times are ISO strings, which sort
-- the same way as the moments they name.

ALTER TABLE users ADD COLUMN password_hash TEXT;

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- A signup token has no user yet, and its identity, when set, is the email it must sign up with.
-- A reset token names the user whose password it changes. created_by is null for the link the
-- server prints on first start, before any admin exists.
CREATE TABLE auth_tokens (
  token_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('signup', 'reset')),
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  identity TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);

-- One counter per key. A window starts with the first hit after the last one expired.
CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX idx_rate_limits_expires ON rate_limits(expires_at);
