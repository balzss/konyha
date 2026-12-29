-- Guest contributions. A guest's recipe waits in its own table until the owner publishes it, so no
-- public read has to remember to skip pending rows. guest_name credits the person on the recipe
-- the owner publishes, or one the owner enters on someone's behalf. Each user opts in to receiving
-- contributions, and the default is off.

ALTER TABLE recipes ADD COLUMN guest_name TEXT;
ALTER TABLE users ADD COLUMN accepts_contributions INTEGER NOT NULL DEFAULT 0;

CREATE TABLE contributions (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  guest_name TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_contributions_owner ON contributions(owner_id, created_at);
