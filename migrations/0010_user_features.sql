-- Feature switches move from the instance to each user. A user's row keeps a JSON object with the
-- switches they have set, and anything missing falls back to the default, so a new feature needs
-- no migration. Every existing user starts with the instance's current values, so nobody's menus
-- change, and the contributions switch folds in as one more feature. The old rows and column go,
-- so there is one place to read.

ALTER TABLE users ADD COLUMN features TEXT NOT NULL DEFAULT '{}';

UPDATE users SET features = json_set(
  COALESCE(
    (SELECT json_group_object(substr(key, 9), json(value))
     FROM config WHERE key GLOB 'feature_*' AND value IN ('true', 'false')),
    '{}'
  ),
  '$.contributions',
  json(CASE accepts_contributions WHEN 1 THEN 'true' ELSE 'false' END)
);

DELETE FROM config WHERE key GLOB 'feature_*';

ALTER TABLE users DROP COLUMN accepts_contributions;
