-- Index authoritative publication fields without modifying source records.
CREATE VIRTUAL TABLE IF NOT EXISTS publication_search USING fts5(
  memory_id UNINDEXED,
  title,
  body,
  tags,
  tokenize='unicode61 remove_diacritics 2',
  prefix='2 3 4'
);

CREATE TRIGGER IF NOT EXISTS publication_search_insert AFTER INSERT ON memories BEGIN
  INSERT INTO publication_search(memory_id, title, body, tags)
  VALUES(new.id, new.title, new.body, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS publication_search_update AFTER UPDATE OF id, title, body, tags ON memories BEGIN
  DELETE FROM publication_search WHERE memory_id=old.id;
  INSERT INTO publication_search(memory_id, title, body, tags)
  VALUES(new.id, new.title, new.body, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS publication_search_delete AFTER DELETE ON memories BEGIN
  DELETE FROM publication_search WHERE memory_id=old.id;
END;

INSERT INTO publication_search(memory_id, title, body, tags)
SELECT id, title, body, tags FROM memories
WHERE id NOT IN (SELECT memory_id FROM publication_search);
