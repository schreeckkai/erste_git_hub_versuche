import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from lernvideo.skript import lade_skript


class TestSkript(unittest.TestCase):
    def _schreibe(self, inhalt: str) -> str:
        fd, pfad = tempfile.mkstemp(suffix=".md")
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(inhalt)
        self.addCleanup(os.remove, pfad)
        return pfad

    def test_folien_und_titel(self):
        pfad = self._schreibe(
            "# Mein Video\n\n## Eins\nErster Text.\n\n## Zwei\nZweiter Text.\n"
        )
        skript = lade_skript(pfad)
        self.assertEqual(skript.titel, "Mein Video")
        self.assertEqual(len(skript.folien), 2)
        self.assertEqual(skript.folien[0].titel, "Eins")
        self.assertEqual(skript.folien[0].text, "Erster Text.")
        self.assertEqual(skript.folien[1].nummer, 2)

    def test_ohne_h1_titel(self):
        pfad = self._schreibe("## Eins\nText.\n")
        skript = lade_skript(pfad)
        self.assertEqual(skript.titel, "")
        self.assertEqual(len(skript.folien), 1)

    def test_keine_folien_wirft_fehler(self):
        pfad = self._schreibe("# Nur ein Titel\n\nKein ## Abschnitt.\n")
        with self.assertRaises(ValueError):
            lade_skript(pfad)


if __name__ == "__main__":
    unittest.main()
