"""Source boundaries and fail-closed review checks."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("didasteia", pathlib.Path(__file__).with_name("import-didasteia.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class DidasteiaTests(unittest.TestCase):
    def test_source_boundaries(self):
        raw = '<article class="texto"><h1>Obra</h1><p class="ficha-licenca">Licença CC BY 4.0: exemplo</p><section class="capitulo" id="cap-1"><h2>Livro I</h2><p>Um texto <strong>em português</strong>.</p></section></article><footer>Do not import</footer>'.encode()
        book = ("fixture", "fixture", "Obra", "Obra", 1, "")
        units, digest = module.parse_source(raw, book, review=True)
        self.assertEqual(units[0]["body"], "Livro I\n\nUm texto em português.")
        self.assertEqual(module.parse_source(raw, (*book[:-1], digest))[0], units)
        with self.assertRaises(ValueError):
            module.parse_source(raw.replace(b"CC BY", b"CC NC"), book, review=True)
        with self.assertRaises(ValueError):
            module.parse_source(raw.replace(b"Um texto", b"Outro texto"), (*book[:-1], digest))

if __name__ == "__main__":
    unittest.main()
