# BeatLab – Beat-Maker mit Vocals im Browser

Step-Sequencer komplett im Browser. Alle Drums werden live per **WebAudio API** synthetisiert — plus eine **Vox-Spur** für eigene Aufnahmen oder computergenerierte Stimme. Keine Abhängigkeiten, kein Backend.

## Starten

- Doppelklick auf `index.html`, oder
- lokal serven: `python -m http.server 8735` → http://127.0.0.1:8735/
- online (GitHub Pages): https://schreeckkai.github.io/erste_git_hub_versuche/beatmaker/

## Funktionen

- **9 Spuren × 16 Steps** (1 Takt, 16tel): Kick, Snare, Clap, Hi-Hat, Open Hi-Hat, Tom, Perc, 808-Bass, 🎤 Vox
- **🎤 Vox – zwei Modi:**
  - *Aufnehmen:* Mikrofon (getUserMedia + MediaRecorder) → Aufnahme wird als Sample auf den Vox-Steps abgespielt und bleibt gespeichert (localStorage). Mikrofon braucht HTTPS oder localhost.
  - *Sprechen:* Text eingeben **oder fertiges Vocal-Preset wählen** (z. B. „Yo let's go", „Boom shakalaka", „Skrrt skrrt", „Los geht's") → die Stimme (SpeechSynthesis) liest die Wörter im Takt der aktiven Vox-Steps vor, mit Pitch- und Tempo-Regler.
- **Transport:** Play/Stop (auch Leertaste), BPM 40–200, Swing 0–60 %, Lautstärke
- **Pro Spur stummschalten** (Klick auf den Spur-Namen)
- **FX:** Hall (Convolver-Reverb mit selbst erzeugtem Impuls), Wet-Regler; 808-Stimmung in Halbtönen (−12…+12)
- **Presets:** Boom Bap, Trap, House, Techno; 🎲 Zufallsgenerator; Patterns speichern/laden/löschen (localStorage)
- **⬇ WAV-Export:** rendert 2 Takte offline (OfflineAudioContext) und lädt eine echte `.wav`-Datei herunter (Vox-Aufnahme wird mit exportiert, Sprechmodus nicht)
- Playhead-Visualisierung; Timing über Lookahead-Scheduler (25 ms / 120 ms Vorlauf)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Struktur |
| `styles.css` | Dark/Neon-Theme, responsiv |
| `logic.js` | Reine Logik (Pattern, Presets, Timing, Vox-Helfer, Serialisierung) — UMD, per Node testbar |
| `audio.js` | WebAudio: Sound-Primitives (live + offline), BeatEngine, Reverb, WAV-Encoder |
| `app.js` | UI, Events, Aufnahme, Sprache, localStorage, Playhead, Export |
| `logic.test.js` | Automatisierte Tests |

## Tests

```bash
node logic.test.js
```

## Hinweise

- Audio startet erst beim ersten Klick auf Play (Browser-Policy: Audio braucht eine Nutzer-Geste).
- Mikrofon und SpeechSynthesis brauchen eine sichere Umgebung (HTTPS / localhost).
