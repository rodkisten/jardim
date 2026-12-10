import sqlite3
import unittest
from pathlib import Path
from bible_index_sql import reference_batch

class IndexSQLTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript("""
        PRAGMA foreign_keys=ON;
        CREATE TABLE scriptorium_editions(owner_id TEXT,id TEXT,PRIMARY KEY(owner_id,id));
        CREATE TABLE scriptorium_units(owner_id TEXT,id INTEGER,edition_id TEXT,PRIMARY KEY(owner_id,id));
        INSERT INTO scriptorium_editions VALUES('personal','edition');
        INSERT INTO scriptorium_units VALUES('personal',1,'edition');
        """)
        root = Path(__file__).resolve().parents[2]
        self.db.executescript((root / "infra/cloudflare/migrations/0104_scriptorium_bible_index.sql").read_text())
        self.ref = dict(book="Gênesis",chapter=1,verse=1,part="",spans=[dict(unit_id=1,start_offset=0,end_offset=10)])

    def write(self):
        with self.db:
            for statement in reference_batch("personal","edition",self.ref):
                self.db.execute(statement["sql"],statement["params"])

    def test_idempotent(self):
        self.write()
        self.write()
        self.assertEqual(self.db.execute("SELECT count(*) FROM scriptorium_bible_references").fetchone()[0],1)
        self.assertEqual(self.db.execute("SELECT count(*) FROM scriptorium_bible_spans").fetchone()[0],1)

    def test_verified_preserved(self):
        self.write()
        self.db.execute("UPDATE scriptorium_bible_references SET status='verified'")
        self.ref["spans"][0]["end_offset"]=20
        self.write()
        self.assertEqual(self.db.execute("SELECT end_offset FROM scriptorium_bible_spans").fetchone()[0],10)

    def test_candidate_updated(self):
        self.write()
        self.ref["spans"][0]["end_offset"]=20
        self.write()
        self.assertEqual(self.db.execute("SELECT end_offset FROM scriptorium_bible_spans").fetchone()[0],20)
