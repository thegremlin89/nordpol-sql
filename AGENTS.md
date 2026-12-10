# Nordpol-SQL: Hinweise für Agenten (Codex, Claude Code u. a.)

Lernspiel zu SQL für eine Fachschulklasse Elektrotechnik (Fach Digitale Transformation). Reine Browserseite, veröffentlicht über GitHub Pages aus `main`, Ordner `/`. Dieses Repository ist **öffentlich**: Die Lernenden können alles hier lesen.

## Die wichtigste Regel

**Keine Lösungen und keine Rätseltexte im Klartext in dieses Repository.** Daten, Texte und Lösungen stehen in `bau/geschichte.mjs`. Diese Datei ist in `.gitignore` und liegt im privaten Repository `thegremlin89/nordpol-sql-quelle` (dort auch Lehrerlösung, Entscheidungen und die ausführliche AGENTS.md). Für Änderungen an Geschichte, Daten oder Rätseln dort anfangen.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `index.html`, `css/stil.css` | Seite und Gestaltung |
| `js/spiel.js` | Spielablauf: Abfrage ausführen, Ergebnis prüfen, Rätsel freischalten, Spielstand, Hacker-Ende |
| `js/pruefung.js` | Vergleich der Ergebnisse und Entschlüsselung; läuft im Browser und im Bauskript (muss identisch bleiben) |
| `js/schnee.js` | Schneefall (Canvas), aus bei `prefers-reduced-motion` |
| `js/level.js` | **Erzeugt** von `bau/bauen.mjs`: Rätsel 1 im Klartext, alle weiteren verschlüsselt |
| `daten/nordpol.sqlite` | **Erzeugt**: die SQLite-Datenbank des Spiels (enthält absichtlich die Tabelle `hintertuer`) |
| `vendor/sql.js/` | sql.js 1.13.0 (MIT), lokal, keine CDN |
| `schriften/` | Mountains of Christmas (Apache-2.0), Lora und JetBrains Mono (OFL), mit Lizenztexten |
| `bilder/` | Girlande und Tannenzweig, selbst erzeugte SVG |
| `bau/bauen.mjs` | Bauskript; braucht `bau/geschichte.mjs` aus dem privaten Repository |
| `test/spielen.mjs` | Playwright-Test: spielt alle Rätsel durch, prüft Fehlerfälle, Neuladen, Hacker-Ende, Handyansicht |

## So funktioniert die Prüfung

Das Spiel vergleicht das Ergebnis der Abfrage, nicht den SQL-Text. Werte zählen, Spaltennamen und Spaltenreihenfolge nicht; die Zeilenreihenfolge nur bei Rätseln mit `sortiert: true`. Aus dem normalisierten Ergebnis entsteht per SHA-256 ein Schlüssel; mit ihm wird der Text des nächsten Rätsels (AES-GCM) entschlüsselt. Nach dem Lösen wird der „Fund“ des Rätsels (Notiz und erwartete Ergebnistabelle, ebenfalls verschlüsselt mit dem Schlüssel dieses Rätsels) ins Notizbuch übernommen, damit die nächste Frage nachvollziehbar ist. Die Helferfigur Pia (IT-Wichtelin) nennt über jeder Aufgabe das Ziel (`ziel`) und gibt auf Knopfdruck einen Tipp (`pia` und `tipp` zusammen). Rätsel 13 (`UPDATE`) prüft mit einer Prüfabfrage nach der Anweisung; nach Neuladen spielt das Spiel die gelöste Änderung wieder ein.

## Festlegungen

- Keine externen Abhängigkeiten zur Laufzeit, kein Server, keine Anfragen an fremde Hosts.
- Keine Schülerdaten: nur der Spielstand im `localStorage` (Schlüssel `nordpol-sql-spielstand-v1`).
- Anrede „Sie“, sachlicher Ton, deutsche Anführungszeichen „…“.
- SQL-Stoff wie im Unterricht (MariaDB-Syntax, die auch SQLite versteht): `SELECT`, `WHERE`, `ORDER BY`, `LIMIT`, `JOIN … ON`, `LIKE`, `BETWEEN`, `COUNT` mit `GROUP BY`, `UPDATE`. Kein `LEFT JOIN`, keine Unterabfragen.
- Gestaltung: weihnachtlich und eigenständig (Papierblatt, Geschenkanhänger, Schiefertafel, Holzschild, Girlande), keine farbigen Randstriche oder Standard-Etiketten. Lesbarkeit von Aufgabe und SQL hat Vorrang.
- Keine Figuren oder Texte aus fremden Werken (kein Grinch, kein Rudolph, keine Texte aus SQL Island).

## Arbeiten

```
python3 -m http.server 8123          # im Hauptordner, Spiel unter http://localhost:8123
cd bau && npm install && node bauen.mjs .. ../loesungen.md   # nur mit bau/geschichte.mjs
cd test && npm install && npx playwright install chromium && node spielen.mjs
```

Nach jeder Änderung an Texten oder Daten neu bauen und `js/level.js` sowie `daten/nordpol.sqlite` mit einchecken. Nach Änderungen an `js/` oder `css/` den Test laufen lassen. `loesungen*.md` nie einchecken.
