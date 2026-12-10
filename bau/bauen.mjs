// Baut daten/nordpol.sqlite und js/level.js für Nordpol-SQL und schreibt die Lehrerlösung.
// Braucht bau/geschichte.mjs (Daten, Texte, Lösungen). Diese Datei ist absichtlich NICHT im
// öffentlichen Repository (.gitignore), sonst wären die Lösungen lesbar. Siehe AGENTS.md.
// Aufruf im Ordner bau/: node bauen.mjs [<Ordner des Spiels, Standard ..>] [<Lehrerlösung .md>]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import initSqlJs from 'sql.js';
let G;
try { G = await import('./geschichte.mjs'); }
catch (e) {
  console.error('bau/geschichte.mjs fehlt. Sie liegt nicht im öffentlichen Repository (siehe AGENTS.md).');
  process.exit(1);
}
const { JAHR, DATEN_SQL, SICHTBARE_TABELLEN, RAETSEL, EPILOG } = G;

const spielOrdner = path.resolve(process.argv[2] || '..');
const loesungDatei = process.argv[3] ? path.resolve(process.argv[3]) : null;

await import(pathToFileURL(path.join(spielOrdner, 'js', 'pruefung.js')).href);
const P = globalThis.NordpolPruefung;

function verschluessle(schluesselHex, objekt) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', Buffer.from(schluesselHex, 'hex'), iv);
  const daten = Buffer.concat([c.update(JSON.stringify(objekt), 'utf8'), c.final(), c.getAuthTag()]);
  return Buffer.concat([iv, daten]).toString('base64');
}

const SQL = await initSqlJs();
const db = new SQL.Database();
db.exec(DATEN_SQL);
const dbBytes = db.export();
fs.mkdirSync(path.join(spielOrdner, 'daten'), { recursive: true });
fs.writeFileSync(path.join(spielOrdner, 'daten', 'nordpol.sqlite'), dbBytes);

// Lösungen der Reihe nach auf derselben Datenbank ausführen (Rätsel 13 ändert Daten).
const spiel = new SQL.Database(dbBytes);
const ergebnisse = [];
for (let i = 0; i < RAETSEL.length; i++) {
  const r = RAETSEL[i];
  let res;
  if (r.typ === 'aenderung') {
    spiel.exec(r.loesung);
    const geaendert = spiel.getRowsModified();
    if (geaendert !== 1) throw new Error(`Rätsel ${i + 1}: ${geaendert} Zeilen geändert`);
    res = spiel.exec(r.pruefabfrage);
  } else {
    res = spiel.exec(r.loesung);
  }
  const letztes = res[res.length - 1];
  if (!letztes) throw new Error(`Rätsel ${i + 1}: kein Ergebnis`);
  const norm = P.normalisiere(letztes.values, !!r.sortiert);
  const schluessel = await P.schluessel(i + 1, norm);
  ergebnisse.push({ letztes, norm, schluessel, pruef: await P.pruefwert(schluessel) });
}

function inhalt(r) {
  return { titel: r.titel, geschichte: r.geschichte, aufgabe: r.aufgabe, ziel: r.ziel || null, pia: r.pia || null, tipp: r.tipp,
           sortiert: !!r.sortiert, typ: r.typ || 'abfrage', pruefabfrage: r.pruefabfrage || null };
}

const raetsel = RAETSEL.map((r, i) => {
  const e = ergebnisse[i];
  const eintrag = {
    pruef: e.pruef,
    zeilen: r.typ === 'aenderung' ? null : e.letztes.values.length,
    spalten: r.typ === 'aenderung' ? null : e.letztes.columns.length,
    inhalt: i === 0 ? inhalt(r) : verschluessle(ergebnisse[i - 1].schluessel, inhalt(r))
  };
  // Fund für das Notizbuch: erst mit dem Schlüssel dieses Rätsels lesbar, also nach dem Lösen.
  eintrag.fund = verschluessle(e.schluessel, {
    notiz: r.fund || '',
    columns: r.typ === 'aenderung' ? null : e.letztes.columns,
    values: r.typ === 'aenderung' ? null : e.letztes.values
  });
  // Nach dem Neuladen muss eine gelöste Änderung wieder eingespielt werden.
  if (r.typ === 'aenderung') eintrag.wiederherstellen = verschluessle(e.schluessel, { sql: r.loesung });
  return eintrag;
});

const ausgabe = {
  jahr: JAHR,
  sichtbareTabellen: SICHTBARE_TABELLEN,
  raetsel,
  epilog: verschluessle(ergebnisse[ergebnisse.length - 1].schluessel, EPILOG)
};
fs.writeFileSync(path.join(spielOrdner, 'js', 'level.js'),
  '// Erzeugt vom Bauskript. Nicht von Hand ändern.\n' +
  '// Die Texte ab Rätsel 2 sind verschlüsselt. Den Schlüssel liefert erst das richtige Ergebnis.\n' +
  'window.NORDPOL_LEVEL = ' + JSON.stringify(ausgabe) + ';\n');

if (loesungDatei) {
  const z = [];
  z.push('---', 'title: Nordpol-SQL | Lehrerlösung', `date: ${new Date().toLocaleDateString('de-DE')}`, '---', '',
    '# Nordpol-SQL: Lösungen (Lehrerfassung)', '',
    'Nicht ins öffentliche Repository legen. Erzeugt von `bauen.mjs`, alle Ergebnisse mit sql.js (SQLite) berechnet.', '',
    'Das Spiel vergleicht nur die Werte, nicht die Spaltennamen und nicht die Reihenfolge der Spalten. Die Reihenfolge der Zeilen zählt nur bei den Rätseln mit „sortiert“. Andere korrekte Abfragen mit demselben Ergebnis werden also ebenfalls angenommen.', '');
  RAETSEL.forEach((r, i) => {
    const e = ergebnisse[i];
    z.push(`## ${i + 1}. ${r.titel}`, '', `**Aufgabe:** ${r.aufgabe}`, '', '```sql', r.loesung, '```', '');
    if (r.typ === 'aenderung') z.push(`Geprüft wird danach mit \`${r.pruefabfrage}\`, genau eine Zeile darf sich ändern.`, '');
    else {
      z.push(`Erwartetes Ergebnis${r.sortiert ? ' (sortiert)' : ''}:`, '');
      z.push('| ' + e.letztes.columns.join(' | ') + ' |', '|' + e.letztes.columns.map(() => ' --- |').join(''));
      e.letztes.values.forEach(v => z.push('| ' + v.map(x => x === null ? 'NULL' : String(x)).join(' | ') + ' |'));
      z.push('');
    }
  });
  z.push('## Hacker-Ende', '', 'Wer die nicht genannte Tabelle `hintertuer` abfragt (etwa nach `SELECT name FROM sqlite_master;` oder nach dem Herunterladen von `daten/nordpol.sqlite` über die Entwicklerwerkzeuge), sieht das versteckte Hacker-Ende mit der Lektion „Alles, was im Browser läuft, kann der Nutzer sehen“. Danach geht das Spiel normal weiter.', '');
  fs.writeFileSync(loesungDatei, z.join('\n'));
}
console.log('Gebaut:', RAETSEL.length, 'Rätsel, Jahr', JAHR, '->', spielOrdner);
