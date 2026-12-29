# Aufklärungsvideos HNO

Web-App für Tablets (iPad, Samsung): Patienten sehen in der Wartezeit Aufklärungsfilme zu ihrer Behandlung. Die Filme ersetzen nicht das persönliche Gespräch.

- **Patientenansicht:** Themenkacheln, Film im Vollbild mit Praxislogo und eingeblendeten Bildern
- **Praxisbereich (PIN):** Themen verwalten, Skripte laden (.docx, .txt), Filme mit Teleprompter aufnehmen, Logo und Bereiche einstellen
- **Übertragung:** alle Filme als ein Paket (`.avpaket`) auf andere Geräte, zugleich Sicherungskopie

Filme, Skripte, Logo und PIN liegen nur im Browserspeicher des jeweiligen Geräts, nicht in diesem Projekt.

## Einrichten

Die Dateien brauchen eine https-Adresse (statisches Hosting, kein Build-Schritt). Adresse auf dem Tablet einmal öffnen und „Zum Home-Bildschirm“ wählen. Danach läuft die App ohne Netz.

## Ändern

- Nach jeder Änderung `VERSION` in `sw.js` erhöhen, sonst behalten die Tablets die alte Fassung.
- Bildersammlung: Bilder in `bilder/` ablegen und in `bilder/liste.json` eintragen, Format `{"datei": "ohr.png", "name": "Ohr", "nachweis": "Urheber, Lizenz"}`.
- Test: `node tests/test.js` (braucht Python 3 und Playwright mit Chromium, einmalig: `npm install --no-save --no-package-lock playwright@1.63.0` und `npx playwright install chromium`). Falsche Ergebnisse, Seitenfehler und Abbrüche beenden ihn mit Fehlercode 1 und stehen am Ende der Ausgabe.
- Neue Prüfungen mit `pruefe('Name', Ergebnis, erwarteter Wert)` ergänzen, für jede weitere Seite `horche(seite, 'Name')` aufrufen.
- GitHub führt den Test bei jedem Pull Request und bei jedem Push auf `main` aus (`.github/workflows/test.yml`). Erst zusammenführen, wenn er grün ist: Die Veröffentlichung wartet nicht auf den Test.

## Stand

Im Chromium-Browser mit simulierter Kamera getestet, noch nicht auf einem echten iPad oder Samsung-Tablet.

## Bildnachweise

- `ohr-querschnitt.png`, `mittelohr-innenohr.png`: [Servier Medical Art](https://smart.servier.com), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), über [Bioicons](https://bioicons.com). Beim zweiten Bild wurde die Beschriftung ins Deutsche übersetzt.
- `hoertest-diagramm.png`, `ablauf-hoergeraet.png`: eigene Darstellungen
