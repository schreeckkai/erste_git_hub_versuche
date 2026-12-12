# FocusBoard – Dein Tagesplaner

Kleine Web-App ohne Abhängigkeiten: Aufgaben mit Prioritäten, Pomodoro-Fokus-Timer und 7-Tage-Statistik. Alle Daten bleiben lokal im Browser (localStorage).

## Starten

- Doppelklick auf `index.html` (öffnet sich direkt im Browser), oder
- `start.bat` ausführen → http://127.0.0.1:8734/ (braucht Python 3)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Struktur der App |
| `styles.css` | Dark-Theme, Animationen, responsiv |
| `logic.js` | Reine Logik (UMD-Modul, per Node testbar) |
| `app.js` | UI, Timer, Balkendiagramm, Confetti |
| `logic.test.js` | Automatisierte Tests (Node) |

## Funktionen

- **Heute**: Aufgaben anlegen (Priorität Hoch/Mittel/Niedrig), abhaken, löschen, filtern; Fortschritts-Ring; Confetti
- **Fokus-Timer**: Pomodoro (25 min Fokus, 5/15 min Pause, nach jeder 4. Session lange Pause), Ton am Ende, Tageszähler
- **Statistik**: Erledigte Aufgaben der letzten 7 Tage als Balkendiagramm, aktuelle und beste Serie (Streak)

## Tests

```bash
node logic.test.js
```

Prüft Logik (Streak, Statistik, Sortierung, Timer-Modus) und die Konsistenz zwischen HTML und JS.
