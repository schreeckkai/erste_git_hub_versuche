"""Textfolien als PNG rendern (Pillow)."""

from __future__ import annotations

import os
import textwrap

BREITE, HOEHE = 1920, 1080
HINTERGRUND = (24, 26, 32)
TITEL_FARBE = (240, 200, 80)
TEXT_FARBE = (235, 235, 235)


def _schrift(groesse: int, fett: bool = False):
    from PIL import ImageFont

    kandidaten = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if fett else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "DejaVuSans.ttf",
    ]
    for pfad in kandidaten:
        try:
            return ImageFont.truetype(pfad, groesse)
        except OSError:
            continue
    return ImageFont.load_default()


def _umbruch(text: str, schrift, max_breite: int) -> list[str]:
    from PIL import ImageDraw, Image

    dummy = Image.new("RGB", (1, 1))
    draw = ImageDraw.Draw(dummy)
    zeilen = []
    for absatz in text.splitlines():
        if not absatz.strip():
            zeilen.append("")
            continue
        wörter = absatz.split()
        aktuell = ""
        for wort in wörter:
            probe = (aktuell + " " + wort).strip()
            if draw.textlength(probe, font=schrift) <= max_breite or not aktuell:
                aktuell = probe
            else:
                zeilen.append(aktuell)
                aktuell = wort
        if aktuell:
            zeilen.append(aktuell)
    return zeilen


def rendere_folie(titel: str, text: str, out_path: str) -> str:
    from PIL import Image, ImageDraw

    bild = Image.new("RGB", (BREITE, HOEHE), HINTERGRUND)
    draw = ImageDraw.Draw(bild)

    titel_schrift = _schrift(72, fett=True)
    text_schrift = _schrift(48)

    draw.text((100, 80), titel, font=titel_schrift, fill=TITEL_FARBE)
    draw.line([(100, 190), (BREITE - 100, 190)], fill=(90, 90, 100), width=3)

    y = 230
    zeilenhoehe = 66
    for zeile in _umbruch(text, text_schrift, BREITE - 200):
        draw.text((100, y), zeile, font=text_schrift, fill=TEXT_FARBE)
        y += zeilenhoehe
        if y > HOEHE - 80:
            break

    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    bild.save(out_path)
    return out_path
