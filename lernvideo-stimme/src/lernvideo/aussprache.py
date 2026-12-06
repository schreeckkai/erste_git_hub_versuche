"""Wortweise Aussprache-Korrekturen vor der Sprachsynthese anwenden."""

from __future__ import annotations

import re

import yaml


def lade_lexikon(pfad: str | None) -> dict[str, str]:
    if not pfad:
        return {}
    with open(pfad, encoding="utf-8") as f:
        daten = yaml.safe_load(f) or {}
    return {str(k): str(v) for k, v in daten.items()}


def ersetze(text: str, lexikon: dict[str, str]) -> str:
    if not lexikon:
        return text
    sortiert = sorted(lexikon.items(), key=lambda kv: len(kv[0]), reverse=True)
    for original, ersatz in sortiert:
        muster = re.compile(r"(?<![\w])" + re.escape(original) + r"(?![\w])", re.IGNORECASE)
        text = muster.sub(ersatz, text)
    return text
