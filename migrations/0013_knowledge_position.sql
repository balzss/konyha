-- Knowledge entries get an order of their own, lowest position first, so the owner can rearrange them.
-- Existing entries keep the order they were listed in: most recently edited first.

ALTER TABLE knowledge_entries ADD COLUMN position INTEGER NOT NULL DEFAULT 0;

UPDATE knowledge_entries SET position = (
  SELECT COUNT(*) FROM knowledge_entries AS ahead
  WHERE ahead.owner_id IS knowledge_entries.owner_id
    AND (ahead.updated_at > knowledge_entries.updated_at
      OR (ahead.updated_at = knowledge_entries.updated_at AND ahead.id < knowledge_entries.id))
);

CREATE INDEX idx_knowledge_entries_owner_position ON knowledge_entries(owner_id, position);
