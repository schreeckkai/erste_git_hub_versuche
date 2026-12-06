"""Folien und Audios mit ffmpeg zu einem MP4 zusammenfügen."""

from __future__ import annotations

import os
import subprocess


def _dauer(datei: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", datei],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def baue_video(folien: list[str], audios: list[str], out_path: str, arbeit_dir: str) -> str:
    if len(folien) != len(audios):
        raise ValueError("Anzahl Folien und Audios muss übereinstimmen.")
    os.makedirs(arbeit_dir, exist_ok=True)
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)

    segmente = []
    for i, (folie, audio) in enumerate(zip(folien, audios), start=1):
        dauer = _dauer(audio) + 0.3
        segment = os.path.join(arbeit_dir, f"segment_{i:03d}.mp4")
        subprocess.run(
            ["ffmpeg", "-y", "-loop", "1", "-t", f"{dauer:.3f}", "-i", folie,
             "-i", audio, "-c:v", "libx264", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-shortest", segment],
            check=True, capture_output=True, text=True,
        )
        segmente.append(segment)

    liste = os.path.join(arbeit_dir, "concat.txt")
    with open(liste, "w", encoding="utf-8") as f:
        for segment in segmente:
            f.write(f"file '{os.path.abspath(segment)}'\n")

    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", liste,
         "-c", "copy", out_path],
        check=True, capture_output=True, text=True,
    )
    return out_path
