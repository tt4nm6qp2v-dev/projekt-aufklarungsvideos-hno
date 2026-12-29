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

- Probeaufnahme auf einem echten iPad, danach auf Samsung
- Bilder zum Hörgeräte-Film heraussuchen
- Exportierte Einzelvideos enthalten Logo und Bilder noch nicht
