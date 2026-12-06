import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from lernvideo.aussprache import ersetze, lade_lexikon


class TestAussprache(unittest.TestCase):
    def test_ersetzung_gross_klein(self):
        lexikon = {"Software": "Softwär"}
        self.assertEqual(ersetze("Die Software läuft.", lexikon), "Die Softwär läuft.")
        self.assertEqual(ersetze("die SOFTWARE ist neu", lexikon), "die Softwär ist neu")

    def test_kein_treffer_in_anderem_wort(self):
        lexikon = {"Tor": "Thoor"}
        self.assertEqual(ersetze("Der Monitor zeigt das Tor.", lexikon),
                         "Der Monitor zeigt das Thoor.")

    def test_laengerer_eintrag_gewinnt(self):
        lexikon = {"New York": "Nju Joark", "York": "Joark"}
        self.assertEqual(ersetze("Nach New York fahren.", lexikon), "Nach Nju Joark fahren.")

    def test_leeres_lexikon(self):
        self.assertEqual(ersetze("Unverändert.", {}), "Unverändert.")

    def test_lade_lexikon_yaml(self):
        import tempfile

        fd, pfad = tempfile.mkstemp(suffix=".yaml")
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write("Meeting: Mieting\n")
        self.addCleanup(os.remove, pfad)
        self.assertEqual(lade_lexikon(pfad), {"Meeting": "Mieting"})
        self.assertEqual(lade_lexikon(None), {})


if __name__ == "__main__":
    unittest.main()
