-- Transcript segments retain original text and playback offsets.
CREATE TABLE IF NOT EXISTS audio_transcripts (
  media_id TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL CHECK(length(sha256)=64),
  engine TEXT NOT NULL,
  language TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS audio_transcript_segments (
  id INTEGER PRIMARY KEY,
  media_id TEXT NOT NULL REFERENCES audio_transcripts(media_id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL CHECK(ordinal>=0),
  start_ms INTEGER NOT NULL CHECK(start_ms>=0),
  end_ms INTEGER NOT NULL CHECK(end_ms>start_ms),
  body TEXT NOT NULL,
  UNIQUE(media_id,ordinal)
);
CREATE VIRTUAL TABLE IF NOT EXISTS audio_transcript_search USING fts5(
  body, content='audio_transcript_segments', content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER IF NOT EXISTS audio_transcript_ai AFTER INSERT ON audio_transcript_segments BEGIN
  INSERT INTO audio_transcript_search(rowid,body) VALUES(new.id,new.body);
END;
CREATE TRIGGER IF NOT EXISTS audio_transcript_ad AFTER DELETE ON audio_transcript_segments BEGIN
  INSERT INTO audio_transcript_search(audio_transcript_search,rowid,body) VALUES('delete',old.id,old.body);
END;
CREATE TRIGGER IF NOT EXISTS audio_transcript_au AFTER UPDATE ON audio_transcript_segments BEGIN
  INSERT INTO audio_transcript_search(audio_transcript_search,rowid,body) VALUES('delete',old.id,old.body);
  INSERT INTO audio_transcript_search(rowid,body) VALUES(new.id,new.body);
END;
