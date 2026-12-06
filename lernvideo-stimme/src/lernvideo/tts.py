"""Sprachsynthese mit geklonter Stimme über Coqui XTTS-v2 (lokal, kostenlos)."""

from __future__ import annotations

import os

MODELL = "tts_models/multilingual/multi-dataset/xtts_v2"


class StimmenKloner:
    def __init__(self, stimme_wav: str, sprache: str = "de") -> None:
        if not os.path.isfile(stimme_wav):
            raise FileNotFoundError(
                f"Stimmprobe nicht gefunden: {stimme_wav}. "
                "Bitte eine WAV-Datei (6-30 Sekunden) in stimme/ ablegen."
            )
        self.stimme_wav = stimme_wav
        self.sprache = sprache
        self._tts = None

    def _lade_modell(self):
        if self._tts is None:
            from TTS.api import TTS

            self._tts = TTS(model_name=MODELL)
        return self._tts

    def synthesisiere(self, texte: list[str], out_dir: str) -> list[str]:
        tts = self._lade_modell()
        os.makedirs(out_dir, exist_ok=True)
        pfade = []
        for i, text in enumerate(texte, start=1):
            pfad = os.path.join(out_dir, f"folie_{i:03d}.wav")
            tts.tts_to_file(
                text=text,
                speaker_wav=self.stimme_wav,
                language=self.sprache,
                file_path=pfad,
            )
            pfade.append(pfad)
        return pfade
