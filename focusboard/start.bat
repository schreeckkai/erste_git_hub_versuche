@echo off
cd /d "%~dp0"
echo FocusBoard startet auf http://127.0.0.1:8734/ ...
echo Zum Beenden dieses Fenster schliessen.
python -m http.server 8734 --bind 127.0.0.1
pause
