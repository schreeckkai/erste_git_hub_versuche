"""Kommandozeilenschnittstelle: Skript -> Lernvideo in eigener Stimme."""

from __future__ import annotations

import argparse
import os
import tempfile

from .aussprache import ersetze, lade_lexikon
from .skript import lade_skript


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="lernvideo",
        description="Erstellt Lernvideos in deiner eigenen Stimme (lokal, Open Source).",
    )
    parser.add_argument("skript", help="Markdown-Skript mit ## Folien")
    parser.add_argument("--stimme", default=os.path.join("stimme", "stimme.wav"),
                        help="WAV-Stimmprobe (6-30 s), Standard: stimme/stimme.wav")
    parser.add_argument("--sprache", default="de", help="Sprachcode, Standard: de")
    parser.add_argument("--aussprache", default="aussprache.yaml",
                        help="YAML-Lexikon mit wortweisen Aussprache-Korrekturen")
    parser.add_argument("--out", default="out/video.mp4", help="Zieldatei des Videos")
    parser.add_argument("--nur-audio", action="store_true",
                        help="Nur WAV-Dateien erzeugen, kein Video rendern")
    args = parser.parse_args(argv)

    skript = lade_skript(args.skript)
    lexikon = lade_lexikon(args.aussprache)
    sprechtexte = [ersetze(f.text, lexikon) for f in skript.folien]

    from .tts import StimmenKloner

    kloner = StimmenKloner(args.stimme, sprache=args.sprache)
    with tempfile.TemporaryDirectory(prefix="lernvideo_") as arbeit:
        audio_dir = os.path.join(arbeit, "audio")
        audios = kloner.synthesisiere(sprechtexte, audio_dir)
        print(f"Audio erzeugt: {len(audios)} Datei(en)")

        if args.nur_audio:
            ziel_dir = os.path.join("out", "audio")
            os.makedirs(ziel_dir, exist_ok=True)
            import shutil

            for i, pfad in enumerate(audios, start=1):
                shutil.copy(pfad, os.path.join(ziel_dir, f"folie_{i:03d}.wav"))
            print(f"WAV-Dateien gespeichert in {ziel_dir}/")
            return 0

        from .folien import rendere_folie
        from .video import baue_video

        folien = [
            rendere_folie(f.titel, f.text, os.path.join(arbeit, "folien", f"folie_{i:03d}.png"))
            for i, f in enumerate(skript.folien, start=1)
        ]
        baue_video(folien, audios, args.out, os.path.join(arbeit, "segmente"))
        print(f"Video gespeichert: {args.out}")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
