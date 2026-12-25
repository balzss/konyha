-- Adds users and per-user ownership.
-- owner_id is nullable so existing rows migrate; the admin's first sign-in claims the ownerless rows.
-- tags, recipes and recipe_tags are rebuilt: tag names become unique per owner, and status gains a
-- second ready value. recipe_tags is dropped first so no cascade removes its rows.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  display_name TEXT,
  identity TEXT NOT NULL UNIQUE,
  language TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE tags_new (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL COLLATE NOCASE,
  owner_id TEXT REFERENCES users(id)
);

INSERT INTO tags_new (id, display_name) SELECT id, display_name FROM tags;

CREATE TABLE recipes_new (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  ingredients TEXT NOT NULL,
  instructions TEXT NOT NULL,
  total_time TEXT,
  yield TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'development'
    CHECK (status IN ('development', 'ready_private', 'ready_public')),
  notes TEXT NOT NULL DEFAULT '[]',
  owner_id TEXT REFERENCES users(id)
);

INSERT INTO recipes_new
  (id, title, ingredients, instructions, total_time, yield, archived, created_at, updated_at, status, notes)
SELECT id, title, ingredients, instructions, total_time, yield, archived, created_at, updated_at,
  CASE status WHEN 'ready' THEN 'ready_public' ELSE status END, notes
FROM recipes;

CREATE TABLE recipe_tags_new (
  recipe_id TEXT NOT NULL REFERENCES recipes_new(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags_new(id) ON DELETE CASCADE,
  PRIMARY KEY (recipe_id, tag_id)
);

INSERT INTO recipe_tags_new (recipe_id, tag_id) SELECT recipe_id, tag_id FROM recipe_tags;

DROP TABLE recipe_tags;
DROP TABLE recipes;
DROP TABLE tags;

ALTER TABLE tags_new RENAME TO tags;
ALTER TABLE recipes_new RENAME TO recipes;
ALTER TABLE recipe_tags_new RENAME TO recipe_tags;

CREATE UNIQUE INDEX idx_tags_owner_name ON tags(owner_id, display_name);
CREATE INDEX idx_tags_owner ON tags(owner_id);
CREATE INDEX idx_recipes_owner ON recipes(owner_id);
CREATE INDEX idx_recipe_tags_tag ON recipe_tags(tag_id);

-- position was the primary key, which allows one list. Each owner gets their own positions.
CREATE TABLE shopping_list_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id TEXT REFERENCES users(id),
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  checked INTEGER NOT NULL DEFAULT 0
);

INSERT INTO shopping_list_new (position, text, checked) SELECT position, text, checked FROM shopping_list;

DROP TABLE shopping_list;
ALTER TABLE shopping_list_new RENAME TO shopping_list;

CREATE UNIQUE INDEX idx_shopping_list_owner_position ON shopping_list(owner_id, position);

ALTER TABLE ideas ADD COLUMN owner_id TEXT REFERENCES users(id);
ALTER TABLE knowledge_entries ADD COLUMN owner_id TEXT REFERENCES users(id);

CREATE INDEX idx_ideas_owner ON ideas(owner_id);
CREATE INDEX idx_knowledge_entries_owner ON knowledge_entries(owner_id);
