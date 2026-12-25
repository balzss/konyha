-- Adds a short summary to knowledge entries, shown on the cards in the list.

ALTER TABLE knowledge_entries ADD COLUMN summary TEXT NOT NULL DEFAULT '';
