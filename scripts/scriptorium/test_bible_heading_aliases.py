import unittest
from bible_layout_audit import markers

class HeadingAliasTests(unittest.TestCase):
    def test_aliases(self):
        for heading, book in [("EPÍSTOLA A TITO","Tito"),("EPÍSTOLA A FILÊMON","Filêmon"),("EPÍSTOLA DE SÃO TIAGO","Tiago"),("EPÍSTOLA DE SÃO JUDAS","Judas"),("LIVRO DE ESDRAS","Esdras"),("PROFECIA DE NAUM","Naum")]:
            with self.subTest(heading=heading):
                self.assertEqual([m["book"] for m in markers.candidates(heading) if m["kind"]=="book"], [book])

    def test_prose(self):
        self.assertFalse(any(m["kind"]=="book" for m in markers.candidates("A epístola a Tito")))
