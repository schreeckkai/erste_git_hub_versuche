"""Markdown-Skript in Folien mit Sprechtext zerlegen."""

from __future__ import annotations

import re
from dataclasses import dataclass, field


@dataclass
class Folie:
    titel: str
    text: str
    nummer: int = 0


@dataclass
class Skript:
    titel: str = ""
    folien: list[Folie] = field(default_factory=list)


def lade_skript(pfad: str) -> Skript:
    with open(pfad, encoding="utf-8") as f:
        zeilen = f.read().splitlines()

    skript = Skript()
    aktuelle: Folie | None = None
    titel_zeilen: list[str] = []
    text_zeilen: list[str] = []

    def abschliessen() -> None:
        nonlocal aktuelle, text_zeilen
        if aktuelle is None:
            return
        aktuelle.text = "\n".join(text_zeilen).strip()
        skript.folien.append(aktuelle)
        aktuelle = None
        text_zeilen = []

    for zeile in zeilen:
        if zeile.startswith("## "):
            abschliessen()
            aktuelle = Folie(titel=zeile[3:].strip(), text="")
        elif zeile.startswith("# ") and skript.titel == "" and not skript.folien:
            skript.titel = zeile[2:].strip()
        elif aktuelle is not None:
            text_zeilen.append(zeile)
        elif zeile.strip():
            titel_zeilen.append(zeile.strip())

    abschliessen()

    if not skript.titel and titel_zeilen:
        skript.titel = " ".join(titel_zeilen)

    for i, folie in enumerate(skript.folien, start=1):
        folie.nummer = i

    if not skript.folien:
        raise ValueError(f"Keine Folien (## Überschriften) in {pfad} gefunden.")

    return skript
