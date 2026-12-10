-- Canonical references are independent of immutable source units.
CREATE TABLE IF NOT EXISTS scriptorium_bible_references (
  id INTEGER PRIMARY KEY,
  owner_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  book TEXT NOT NULL,
  chapter INTEGER NOT NULL CHECK(chapter > 0),
  verse INTEGER NOT NULL CHECK(verse > 0),
  part TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'candidate' CHECK(status IN ('candidate','verified','ambiguous')),
  UNIQUE(owner_id,id),
  UNIQUE(owner_id,edition_id,book,chapter,verse,part),
  FOREIGN KEY(owner_id,edition_id) REFERENCES scriptorium_editions(owner_id,id)
);
CREATE TABLE IF NOT EXISTS scriptorium_bible_spans (
  owner_id TEXT NOT NULL,
  reference_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  sequence INTEGER NOT NULL CHECK(sequence >= 0),
  start_offset INTEGER NOT NULL CHECK(start_offset >= 0),
  end_offset INTEGER NOT NULL CHECK(end_offset > start_offset),
  PRIMARY KEY(reference_id,sequence),
  FOREIGN KEY(owner_id,reference_id) REFERENCES scriptorium_bible_references(owner_id,id),
  FOREIGN KEY(owner_id,unit_id) REFERENCES scriptorium_units(owner_id,id)
);
CREATE INDEX IF NOT EXISTS scriptorium_bible_lookup ON scriptorium_bible_references(owner_id,edition_id,book,chapter,verse);
CREATE INDEX IF NOT EXISTS scriptorium_bible_span_unit ON scriptorium_bible_spans(owner_id,unit_id);
