# Nordpol-SQL: Das verschwundene Geschenk

Ein Lernspiel zu SQL, das vollständig im Browser läuft. Am Nordpol ist über Nacht ein Geschenk verschwunden: ein Drehknopf für Opas altes Radio, den der Betrieb VoltForm im 3D-Druck nachgebaut hat. Mit 14 Abfragen finden die Spielerinnen und Spieler heraus, was passiert ist, und bringen die Datenbank wieder in Ordnung.

**Spielen:** über GitHub Pages dieses Repositorys.

## Inhalt

Die Rätsel bauen aufeinander auf und brauchen:

- `SELECT`, `SELECT *`, Spaltenauswahl
- `WHERE` mit `=`, `<>`, `<=`, `AND`, `BETWEEN`, Wahrheitswerten und `LIKE`
- `ORDER BY` und `LIMIT`
- `JOIN … ON` über Fremdschlüssel
- `COUNT(*)` mit `GROUP BY`
- `UPDATE … SET … WHERE`

Die Datenbank ist SQLite. Alle Abfragen sind so gewählt, dass sie auch in MariaDB gleich geschrieben würden.

## Technik

- Reine statische Seite: `index.html`, `css/`, `js/`, `daten/nordpol.sqlite`.
- SQLite im Browser mit [sql.js](https://github.com/sql-js/sql.js) 1.13.0 (MIT-Lizenz, liegt in `vendor/sql.js/`). Zur Laufzeit wird nichts von fremden Servern geladen.
- Schriften lokal in `schriften/`: Mountains of Christmas (Apache-2.0), Lora und JetBrains Mono (SIL Open Font License 1.1), jeweils mit Lizenztext. Girlande und Tannenzweig in `bilder/` sind selbst erzeugte SVG-Grafiken.
- Kein Server, keine Anmeldung, keine Übertragung von Eingaben. Im Browser gespeichert wird nur der Spielstand (`localStorage`, Schlüssel `nordpol-sql-spielstand-v1`), damit ein Neuladen der Seite nicht alles löscht. „Neu beginnen“ löscht ihn.
- Die Texte ab Rätsel 2 und das Ende stehen nur verschlüsselt (AES-GCM) in `js/level.js`. Den Schlüssel berechnet das Spiel aus dem richtigen Ergebnis des vorherigen Rätsels. Lösungen stehen deshalb in keiner Datei dieses Repositorys.
- Wer hinter die Kulissen schaut, findet ein verstecktes Ende.

## Lokal starten

Per Doppelklick auf `index.html` funktioniert es nicht, weil der Browser Dateien dann nicht nachladen darf. Stattdessen im Ordner des Spiels:

```
python3 -m http.server 8000
```

und im Browser `http://localhost:8000` öffnen. Das geht auch auf einem Raspberry Pi.

## GitHub Pages einschalten

Im Repository unter **Settings → Pages** bei „Build and deployment“ die Quelle **Deploy from a branch**, den Branch `main` und den Ordner `/ (root)` wählen. Nach ein bis zwei Minuten ist das Spiel unter `https://<konto>.github.io/nordpol-sql/` erreichbar.

## Hinweise für Lehrkräfte

`daten/nordpol.sqlite` und `js/level.js` werden von einem Bauskript erzeugt, das zusammen mit den Lösungen nicht in diesem Repository liegt. Die Geschichte spielt in der Nacht vom 22. auf den 23. Dezember; das Jahr steht in den Daten und wird vor einem neuen Einsatz im Bauskript angepasst.
