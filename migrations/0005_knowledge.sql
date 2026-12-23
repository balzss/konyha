-- Adds the knowledge base: cooking facts that aren't recipes, listed by last edit.
-- Keywords are free text that only search reads.

CREATE TABLE knowledge_entries (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  keywords TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_knowledge_entries_updated_at ON knowledge_entries(updated_at);
