-- Private, owner-scoped library. Editions are immutable after import.
CREATE TABLE IF NOT EXISTS scriptorium_works (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bible','catechism','book','document')),
  UNIQUE(owner_id,id)
);
CREATE TABLE IF NOT EXISTS scriptorium_editions (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  work_id TEXT NOT NULL,
  label TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'pt-BR',
  source_sha256 TEXT NOT NULL,
  source_key TEXT NOT NULL,
  UNIQUE(owner_id,id),
  UNIQUE(owner_id,source_sha256),
  FOREIGN KEY(owner_id,work_id) REFERENCES scriptorium_works(owner_id,id)
);
CREATE TABLE IF NOT EXISTS scriptorium_units (
  id INTEGER PRIMARY KEY,
  owner_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  reference TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  body TEXT NOT NULL,
  source_page INTEGER,
  UNIQUE(owner_id,id),
  UNIQUE(edition_id,ordinal),
  FOREIGN KEY(owner_id,edition_id) REFERENCES scriptorium_editions(owner_id,id)
);
CREATE INDEX IF NOT EXISTS scriptorium_reference ON scriptorium_units(owner_id,edition_id,reference);
CREATE VIRTUAL TABLE IF NOT EXISTS scriptorium_search USING fts5(
  reference, body, content='scriptorium_units', content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER IF NOT EXISTS scriptorium_units_ai AFTER INSERT ON scriptorium_units BEGIN
  INSERT INTO scriptorium_search(rowid,reference,body) VALUES(new.id,new.reference,new.body);
END;
CREATE TRIGGER IF NOT EXISTS scriptorium_units_ad AFTER DELETE ON scriptorium_units BEGIN
  INSERT INTO scriptorium_search(scriptorium_search,rowid,reference,body) VALUES('delete',old.id,old.reference,old.body);
END;
CREATE TRIGGER IF NOT EXISTS scriptorium_units_au AFTER UPDATE ON scriptorium_units BEGIN
  INSERT INTO scriptorium_search(scriptorium_search,rowid,reference,body) VALUES('delete',old.id,old.reference,old.body);
  INSERT INTO scriptorium_search(rowid,reference,body) VALUES(new.id,new.reference,new.body);
END;
CREATE TABLE IF NOT EXISTS scriptorium_annotations (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  unit_id INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('highlight','bookmark','note')),
  color TEXT,
  note TEXT,
  start_offset INTEGER,
  end_offset INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((start_offset IS NULL AND end_offset IS NULL) OR
    (start_offset IS NOT NULL AND end_offset IS NOT NULL AND start_offset >= 0 AND end_offset > start_offset)),
  FOREIGN KEY(owner_id,unit_id) REFERENCES scriptorium_units(owner_id,id)
);
CREATE INDEX IF NOT EXISTS scriptorium_annotations_owner ON scriptorium_annotations(owner_id,unit_id);
