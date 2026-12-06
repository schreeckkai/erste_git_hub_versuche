# lernvideo-stimme

Erstellt Lernvideos in **deiner eigenen Stimme** – komplett lokal, kostenlos und Open Source.
Du schreibst ein Markdown-Skript, nimmst eine kurze Stimmprobe auf, und das Tool erzeugt daraus ein MP4-Video: Textfolien plus vorgelesener Sprache.

## Komponenten

- **Stimme klonen / Sprachsynthese:** [Coqui XTTS-v2](https://github.com/coqui-ai/TTS) (MPL-2.0), läuft lokal; beim ersten Start werden die Modellgewichte (~2 GB) automatisch heruntergeladen. GPU beschleunigt, CPU funktioniert auch (langsamer).
- **Folien:** Pillow rendert die Texte als PNG (1920x1080).
- **Video:** ffmpeg fügt Folien und Audio zusammen.
- **Aussprache:** eigenes Lexikon (`aussprache.yaml`) für wortweise Korrekturen.

## Voraussetzungen

- Python 3.10+
- ffmpeg im PATH (z. B. `apt install ffmpeg` oder `brew install ffmpeg`)
- ~4 GB freier Speicher für das Modell

## Schnellstart

```bash
cd lernvideo-stimme
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 1. Stimmprobe aufnehmen

Nimm 6–30 Sekunden sauber gesprochene Sprache auf (ruhiger Raum, konstante Lautstärke), z. B. ein kurzer Absatz aus einem Buch. Exportiere als WAV (mono, 22050 oder 24000 Hz) und lege sie ab als:

```
stimme/stimme.wav
```

Die Datei wird nicht ins Repository übernommen (siehe `.gitignore`).

### 2. Skript schreiben

Siehe [beispiele/bruchrechnung.md](beispiele/bruchrechnung.md). Aufbau: optionale `# Überschrift` fürs Video, jede `## Überschrift` ist eine Folie; der Text darunter wird auf der Folie angezeigt **und** vorgelesen.

### 3. Video erzeugen

```bash
PYTHONPATH=src python3 -m lernvideo beispiele/bruchrechnung.md --out out/bruchrechnung.mp4
```

Nur Audio ohne Video:

```bash
PYTHONPATH=src python3 -m lernvideo beispiele/bruchrechnung.md --nur-audio
```

## Aussprache verbessern (wortweise)

In `aussprache.yaml` trägst du pro Zeile ein:

```yaml
"Software": "Softwär"
"Meeting": "Mieting"
```

Das linke Wort wird nur in der **gesprochenen** Version ersetzt, die Folie zeigt weiterhin den Originaltext. Groß-/Kleinschreibung ist egal; bei mehreren Treffern gewinnt der längere Eintrag. Nach dem Anpassen einfach denselben Befehl erneut ausführen.

## Tests

```bash
cd lernvideo-stimme
python3 -m unittest discover -s tests -v
```

## Lizenz

Code: MIT. Das XTTS-v2-Modell steht unter Coqui CPML (nicht-kommerzielle Nutzung); für kommerzielle Projekte bitte die Lizenzbedingungen von Coqui prüfen.
