# Aufklärungsvideos HNO

Zuerst README.md lesen (Zweck, Einrichtung, Test, Stand). Antworten und Texte auf Deutsch.

## Festgelegt

- Statische Web-App ohne Build-Schritt und ohne Abhängigkeiten. Veröffentlicht über GitHub Pages aus `main` (`/`): jeder Push auf `main` geht live.
- Das Projekt ist öffentlich: keine Filme, Skripte, Logos, Patienten- oder Personendaten einchecken.
- Nach jeder Änderung an der App `VERSION` in `sw.js` erhöhen und `node tests/test.js` ausführen.
- Bestehende Daten auf den Tablets (IndexedDB `aufklaerung`) müssen nach Änderungen weiter funktionieren.
- Der Arzt spricht die Filme selbst vor der Kamera, nach eigenen Skripten. Keine Skripte vorschlagen.
- Bilder nur mit freier Lizenz, Urheber und Lizenz als `nachweis` in `bilder/liste.json`.
- Der Film bereitet das persönliche Gespräch vor und ersetzt es nicht. Dieser Hinweis bleibt am Ende jedes Films.

## Themen

- Erkrankung & Behandlung: Hörgeräteversorgung (zuerst), Schlafapnoe (OSAS), Allergiebehandlung
- Operationen: Adenotonsillotomie (ATO) bei Kindern (richtet sich an die Eltern), Nasenscheidewand, Nasenmuscheln, Nasennebenhöhlen
- Später: andere Praxen und Dermatologie, mit anpassbaren Skripten

## Offen

- Probeaufnahme auf iPhone oder iPad, danach Abspieltest auf einem Android-Tablet (Lenovo Idea Tab)
- Hörgeräte-Film: 4 Grafiken liegen in `bilder/` und warten auf fachliche Prüfung durch den Arzt; Fotos von Hörgeräten fehlen noch
- „Film als Video sichern“ enthält Logo, Bilder mit Nachweis und Schlusshinweis (Aufzeichnung in Echtzeit, `exportFilm()` in `app.js`). Noch auf echtem iPad und Android-Tablet prüfen: Teilen, MP4, Ton synchron
