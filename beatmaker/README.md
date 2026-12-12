# BeatLab – Beat-Maker im Browser

Step-Sequencer komplett im Browser: Alle Sounds (Kick, Snare, Clap, Hi-Hats, 808-Bass) werden live per **WebAudio API** synthetisiert — keine Samples, keine Abhängigkeiten.

## Starten

- Doppelklick auf `index.html`, oder
- lokal serven: `python -m http.server 8735` → http://127.0.0.1:8735/
- online (GitHub Pages): https://schreeckkai.github.io/erste_git_hub_versuche/beatmaker/

## Funktionen

- **6 Spuren × 16 Steps** (1 Takt, 16tel-Noten), per Klick an/aus
- **Transport**: Play/Stop (auch Leertaste), BPM 40–200, Swing 0–60 %, Lautstärke
- **Presets**: Boom Bap, Trap, House, Techno
- **Zufallsgenerator** und „Leeren"
- **Patterns speichern/laden/löschen** (localStorage, überdauert Neustart)
- **Playhead-Visualisierung** während der Wiedergabe
- Timing über Lookahead-Scheduler (25 ms / 120 ms Vorlauf) — stabil trotz JS-Jitter

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Struktur |
| `styles.css` | Dark/Neon-Theme, responsiv |
| `logic.js` | Reine Logik (Pattern, Presets, Timing, Serialisierung) — UMD, per Node testbar |
| `audio.js` | WebAudio-Engine: Synthese aller Sounds + Scheduler |
| `app.js` | UI, Events, localStorage, Playhead |
| `logic.test.js` | Automatisierte Tests |

## Tests

```bash
node logic.test.js
```

## Hinweis

Der AudioContext startet erst beim ersten Klick auf Play (Browser-Policy: Audio braucht eine Nutzer-Geste).
