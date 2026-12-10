/*
 * Nordpol-SQL: Spielablauf.
 * Hallo, neugierige Entwicklerin, neugieriger Entwickler! Die Lösungen stehen
 * nicht in diesen Dateien. Aber in der Datenbank steckt eine Tabelle, die in
 * keinem Rätsel vorkommt …
 */
(function () {
  'use strict';

  var L = window.NORDPOL_LEVEL;
  var P = window.NordpolPruefung;
  var SPEICHER = 'nordpol-sql-spielstand-v1';
  var ANZAHL = L.raetsel.length;

  var SQL = null;        // sql.js
  var dbOriginal = null; // Bytes der Datei, für das Zurücksetzen
  var db = null;
  var schluessel = [];   // Schlüssel der gelösten Rätsel (Spielstand)
  var aktuell = 0;       // Index des aktuellen Rätsels
  var inhalt = null;     // entschlüsselter Inhalt des aktuellen Rätsels
  var geloest = false;
  var funde = [];        // entschlüsselte Funde der gelösten Rätsel (Notizbuch)

  var $ = function (id) { return document.getElementById(id); };

  // ---------- Darstellung ----------

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // Einfache Auszeichnung: `Code` und **fett**.
  function format(t) {
    return esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }

  function absaetze(liste) {
    return liste.map(function (a) { return '<p>' + format(a) + '</p>'; }).join('');
  }

  function meldung(text, art) {
    var m = $('meldung');
    m.className = 'meldung ' + (art || '');
    m.innerHTML = text;
    m.hidden = false;
  }

  function zeigeErgebnis(res) {
    var ziel = $('ergebnis');
    if (!res) { ziel.innerHTML = ''; return; }
    var h = '<div class="tabelle-rahmen"><table><thead><tr>';
    res.columns.forEach(function (c) { h += '<th>' + esc(c) + '</th>'; });
    h += '</tr></thead><tbody>';
    res.values.forEach(function (zeile) {
      h += '<tr>';
      zeile.forEach(function (w) {
        h += w === null ? '<td class="null">NULL</td>' : '<td>' + esc(w) + '</td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div><p class="klein">' + res.values.length +
      (res.values.length === 1 ? ' Zeile' : ' Zeilen') + '</p>';
    ziel.innerHTML = h;
  }

  function tabelleHtml(columns, values) {
    var h = '<div class="tabelle-rahmen klein-tabelle"><table><thead><tr>';
    columns.forEach(function (c) { h += '<th>' + esc(c) + '</th>'; });
    h += '</tr></thead><tbody>';
    values.forEach(function (zeile) {
      h += '<tr>';
      zeile.forEach(function (w) { h += w === null ? '<td class="null">NULL</td>' : '<td>' + esc(w) + '</td>'; });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  function zeigeNotizbuch() {
    var liste = $('notizen');
    if (!funde.length) { $('notizbuch').hidden = true; liste.innerHTML = ''; return; }
    var h = '';
    for (var i = funde.length - 1; i >= 0; i--) {
      var f = funde[i];
      var offen = i === funde.length - 1 ? ' open' : '';
      h += '<li><details' + offen + '><summary><span class="notiz-nr">Rätsel ' + (i + 1) + '</span> ' + format(f.notiz) + '</summary>' +
        (f.columns ? tabelleHtml(f.columns, f.values) : '') + '</details></li>';
    }
    liste.innerHTML = h;
    $('notizbuch').hidden = false;
  }

  async function ladeFund(i) {
    funde[i] = await P.entschluessle(schluessel[i], L.raetsel[i].fund);
    funde.length = i + 1;
  }

  function zeigeFortschritt() {
    var fertig = aktuell >= ANZAHL;
    $('fortschritt-text').textContent = fertig ? 'Fall gelöst' : 'Rätsel ' + (aktuell + 1) + ' von ' + ANZAHL;
    var h = '';
    for (var i = 0; i < ANZAHL; i++) h += '<span class="' + (i < schluessel.length ? 'an' : '') + '">★</span>';
    $('sterne').innerHTML = h;
  }

  function zeigeRaetsel() {
    $('raetsel').hidden = false;
    $('epilog').hidden = true;
    $('raetsel-nr').textContent = 'Rätsel ' + (aktuell + 1) + ' von ' + ANZAHL;
    $('raetsel-titel').textContent = inhalt.titel;
    $('raetsel-geschichte').innerHTML = absaetze(inhalt.geschichte);
    $('raetsel-aufgabe').innerHTML = format(inhalt.aufgabe);
    $('raetsel-pia').innerHTML = format(inhalt.pia || 'Schauen Sie sich die Aufgabe noch einmal genau an.');
    $('raetsel-tipp').innerHTML = format(inhalt.tipp);
    $('pia-rat').hidden = true;
    $('raetsel-tipp').hidden = true;
    $('pia-genauer').hidden = false;
    $('pia-fragen').hidden = false;
    $('geloest').hidden = true;
    geloest = false;
    zeigeFortschritt();
  }

  function zeigeEpilog(ep) {
    $('raetsel').hidden = true;
    $('epilog').hidden = false;
    $('epilog-titel').textContent = ep.titel;
    $('epilog-geschichte').innerHTML = absaetze(ep.geschichte);
    zeigeFortschritt();
  }

  function zeigeTabellen() {
    var h = '';
    L.sichtbareTabellen.forEach(function (t) {
      var info = db.exec('PRAGMA table_info(' + t + ')');
      var spalten = info.length ? info[0].values : [];
      h += '<div class="tab"><button type="button" class="tab-name" data-tabelle="' + esc(t) + '">' + esc(t) + '</button><ul>';
      spalten.forEach(function (s) {
        // s: cid, name, type, notnull, dflt, pk
        h += '<li' + (s[5] ? ' class="pk" title="Primärschlüssel"' : '') + '>' + esc(s[1]) +
          ' <span class="typ">' + esc(s[2]) + '</span></li>';
      });
      h += '</ul></div>';
    });
    $('tabellen-liste').innerHTML = h;
  }

  // ---------- Spielstand ----------

  function speichern() {
    try { localStorage.setItem(SPEICHER, JSON.stringify(schluessel)); } catch (e) { /* privat: egal */ }
  }

  function ladeSpielstand() {
    try {
      var s = JSON.parse(localStorage.getItem(SPEICHER) || '[]');
      return Array.isArray(s) ? s : [];
    } catch (e) { return []; }
  }

  // Öffnet Rätsel i. Für i > 0 wird mit dem Schlüssel von Rätsel i-1 entschlüsselt.
  async function oeffne(i) {
    aktuell = i;
    if (i >= ANZAHL) {
      zeigeEpilog(await P.entschluessle(schluessel[ANZAHL - 1], L.epilog));
      return;
    }
    inhalt = i === 0 ? L.raetsel[0].inhalt : await P.entschluessle(schluessel[i - 1], L.raetsel[i].inhalt);
    zeigeRaetsel();
  }

  // Gelöste Änderungen (UPDATE) nach dem Laden oder Zurücksetzen wieder einspielen.
  async function spieleAenderungenEin(bisIndex) {
    for (var i = 0; i < Math.min(bisIndex, schluessel.length); i++) {
      if (L.raetsel[i].wiederherstellen) {
        var w = await P.entschluessle(schluessel[i], L.raetsel[i].wiederherstellen);
        db.exec(w.sql);
      }
    }
  }

  async function stelleSpielstandHer() {
    var gespeichert = ladeSpielstand();
    schluessel = [];
    for (var i = 0; i < gespeichert.length && i < ANZAHL; i++) {
      if (await P.pruefwert(gespeichert[i]) !== L.raetsel[i].pruef) break;
      schluessel.push(gespeichert[i]);
    }
    funde = [];
    for (var k = 0; k < schluessel.length; k++) await ladeFund(k);
    zeigeNotizbuch();
    await spieleAenderungenEin(schluessel.length);
    await oeffne(schluessel.length);
  }

  // ---------- Ausführen und Prüfen ----------

  function datenbankNeu() {
    if (db) db.close();
    db = new SQL.Database(dbOriginal);
  }

  function istHintertuer(sql) {
    return /hintertuer/i.test(sql);
  }

  async function ausfuehren() {
    var sql = $('eingabe').value.trim();
    if (!sql) { meldung('Das Eingabefeld ist leer.', 'warnung'); return; }

    var res;
    try {
      res = db.exec(sql);
    } catch (e) {
      zeigeErgebnis(null);
      meldung('<strong>Fehlermeldung der Datenbank:</strong> <code>' + esc(e.message) + '</code>' +
        '<br><span class="klein">Prüfen Sie Schreibweise, Anführungszeichen, Kommas und die Reihenfolge der Klauseln.</span>', 'fehler');
      return;
    }
    var geaendert = db.getRowsModified();
    var letztes = res.length ? res[res.length - 1] : null;
    zeigeErgebnis(letztes);

    if (istHintertuer(sql)) {
      $('hacker').hidden = false;
      $('hacker-zu').focus();
    }

    if (aktuell >= ANZAHL || geloest) {
      meldung(letztes ? 'Abfrage ausgeführt.' : 'Anweisung ausgeführt. Geänderte Zeilen: ' + geaendert + '.', 'info');
      return;
    }
    await pruefe(sql, letztes, geaendert);
  }

  async function pruefe(sql, letztes, geaendert) {
    var r = L.raetsel[aktuell];
    var vergleich;

    if (inhalt.typ === 'aenderung') {
      if (letztes) {
        meldung('Die Abfrage hat ein Ergebnis geliefert. Gesucht ist hier eine Anweisung, die Daten ändert.', 'info');
        return;
      }
      var pr = db.exec(inhalt.pruefabfrage);
      vergleich = pr.length ? pr[0].values : [];
      if (geaendert > 1) {
        meldung('Anweisung ausgeführt. Geänderte Zeilen: <strong>' + geaendert + '</strong>. Das sind zu viele, gesucht war genau eine Zeile. ' +
          'Setzen Sie die Datenbank zurück und versuchen Sie es noch einmal.', 'fehler');
        return;
      }
    } else {
      if (!letztes) {
        meldung('Die Anweisung hat kein Ergebnis geliefert' + (geaendert ? ' und ' + geaendert + ' Zeile(n) geändert' : '') +
          '. Gesucht ist eine Abfrage mit <code>SELECT</code>.', 'warnung');
        return;
      }
      vergleich = letztes.values;
    }

    var norm = P.normalisiere(vergleich, !!inhalt.sortiert);
    var key = await P.schluessel(aktuell + 1, norm);
    if (await P.pruefwert(key) === r.pruef) {
      schluessel[aktuell] = key;
      schluessel.length = aktuell + 1;
      speichern();
      await ladeFund(aktuell);
      zeigeNotizbuch();
      $('pia-fragen').hidden = true;
      $('pia-rat').hidden = true;
      geloest = true;
      $('meldung').hidden = true;
      $('geloest-text').textContent = inhalt.typ === 'aenderung'
        ? 'Die Datenbank ist jetzt auf dem richtigen Stand.'
        : 'Das Ergebnis passt zur Aufgabe.';
      $('geloest').hidden = false;
      $('weiter').textContent = aktuell + 1 >= ANZAHL ? 'Zum Ende der Geschichte' : 'Weiter zum nächsten Rätsel';
      $('weiter').focus();
      zeigeFortschritt();
      return;
    }

    if (inhalt.typ === 'aenderung') {
      meldung('Anweisung ausgeführt. Geänderte Zeilen: ' + geaendert + '. Die Daten haben aber noch nicht den gesuchten Stand.' +
        (geaendert === 0 ? ' Trifft Ihr <code>WHERE</code> die richtige Zeile?' : ' Wenn etwas Falsches geändert wurde: Datenbank zurücksetzen.'), 'warnung');
      return;
    }
    var z = letztes.values.length, s = letztes.columns.length;
    var text = 'Das Ergebnis passt noch nicht zur Aufgabe. ';
    if (z !== r.zeilen || s !== r.spalten) {
      text += 'Gesucht: <strong>' + r.zeilen + (r.zeilen === 1 ? ' Zeile' : ' Zeilen') + '</strong> mit <strong>' + r.spalten +
        (r.spalten === 1 ? ' Spalte' : ' Spalten') + '</strong>. Ihr Ergebnis: ' + z + (z === 1 ? ' Zeile' : ' Zeilen') + ' mit ' + s +
        (s === 1 ? ' Spalte' : ' Spalten') + '.';
    } else if (inhalt.sortiert) {
      text += 'Zeilen und Spalten stimmen in der Anzahl. Prüfen Sie die Werte und die Sortierung.';
    } else {
      text += 'Zeilen und Spalten stimmen in der Anzahl. Prüfen Sie, ob Sie die richtigen Werte ausgewählt haben.';
    }
    meldung(text, 'warnung');
  }

  // ---------- Start ----------

  async function start() {
    try {
      SQL = await initSqlJs({ locateFile: function (f) { return 'vendor/sql.js/' + f; } });
      var antwort = await fetch('daten/nordpol.sqlite');
      if (!antwort.ok) throw new Error('HTTP ' + antwort.status);
      dbOriginal = new Uint8Array(await antwort.arrayBuffer());
    } catch (e) {
      $('laden').innerHTML = '<strong>Die Datenbank konnte nicht geladen werden.</strong> Das Spiel muss über einen Webserver geöffnet werden ' +
        '(zum Beispiel GitHub Pages oder <code>python3 -m http.server</code> im Ordner des Spiels), nicht per Doppelklick auf die Datei.' +
        '<br><span class="klein">' + esc(e.message) + '</span>';
      return;
    }
    if (!window.crypto || !window.crypto.subtle) {
      $('laden').innerHTML = '<strong>Dieser Browser kann die Rätsel nicht freischalten.</strong> Öffnen Sie das Spiel über <code>https://</code> oder <code>http://localhost</code>.';
      return;
    }
    datenbankNeu();
    zeigeTabellen();
    $('laden').hidden = true;
    await stelleSpielstandHer();
    $('ausfuehren').disabled = false;
    $('zuruecksetzen').disabled = false;
    $('eingabe').focus();
  }

  $('ausfuehren').addEventListener('click', ausfuehren);
  $('eingabe').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ausfuehren(); }
  });
  $('weiter').addEventListener('click', async function () {
    $('eingabe').value = '';
    zeigeErgebnis(null);
    $('meldung').hidden = true;
    await oeffne(aktuell + 1);
    $('eingabe').focus();
  });
  $('zuruecksetzen').addEventListener('click', async function () {
    datenbankNeu();
    await spieleAenderungenEin(aktuell);
    zeigeErgebnis(null);
    meldung('Die Datenbank ist zurückgesetzt. Alle Daten haben wieder den Stand vor diesem Rätsel.', 'info');
  });
  $('neu-beginnen').addEventListener('click', async function () {
    if (!window.confirm('Den Spielstand löschen und den Fall von vorn beginnen?')) return;
    try { localStorage.removeItem(SPEICHER); } catch (e) { /* egal */ }
    schluessel = [];
    funde = [];
    zeigeNotizbuch();
    datenbankNeu();
    $('eingabe').value = '';
    zeigeErgebnis(null);
    $('meldung').hidden = true;
    await oeffne(0);
  });
  $('tabellen-liste').addEventListener('click', function (e) {
    var t = e.target.closest('[data-tabelle]');
    if (!t) return;
    $('eingabe').value = 'SELECT * FROM ' + t.getAttribute('data-tabelle') + ';';
    $('eingabe').focus();
  });
  $('pia-fragen').addEventListener('click', function () {
    $('pia-rat').hidden = false;
    $('pia-fragen').hidden = true;
  });
  $('pia-genauer').addEventListener('click', function () {
    $('raetsel-tipp').hidden = false;
    $('pia-genauer').hidden = true;
  });
  $('hacker-zu').addEventListener('click', function () { $('hacker').hidden = true; $('eingabe').focus(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('hacker').hidden) { $('hacker').hidden = true; }
  });

  start();
})();
