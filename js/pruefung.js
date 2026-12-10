/*
 * Nordpol-SQL: Vergleich von Abfrageergebnissen und Freischalten der Texte.
 *
 * Die Texte der Rätsel liegen nur verschlüsselt in js/level.js. Den Schlüssel
 * für das nächste Rätsel erzeugt das Spiel aus dem richtigen Ergebnis des
 * aktuellen Rätsels. Wer die Dateien liest, findet deshalb keine Lösungen.
 *
 * Diese Datei läuft im Browser und im Bauskript (Node), damit beide genau
 * gleich vergleichen.
 */
(function (global) {
  'use strict';

  var subtle = (global.crypto && global.crypto.subtle) ? global.crypto.subtle : null;

  // Ein einzelner Wert wird zu Text. Zahlen auf zwei Nachkommastellen gerundet.
  function wertAlsText(w) {
    if (w === null || w === undefined) return 'NULL';
    if (typeof w === 'number') {
      if (Number.isInteger(w)) return String(w);
      return String(Math.round(w * 100) / 100);
    }
    if (w instanceof Uint8Array) return '[BLOB]';
    return String(w).trim();
  }

  // Ergebnis in eine vergleichbare Form bringen.
  // Spaltennamen zählen nicht (Aliasnamen sind frei), die Reihenfolge der
  // Spalten auch nicht. Die Reihenfolge der Zeilen nur, wenn sortiert verlangt ist.
  function normalisiere(zeilen, sortiert) {
    var z = zeilen.map(function (zeile) {
      return zeile.map(wertAlsText).sort();
    });
    if (!sortiert) {
      z = z.map(function (r) { return JSON.stringify(r); }).sort().map(function (s) { return JSON.parse(s); });
    }
    return JSON.stringify(z);
  }

  function textZuBytes(t) { return new TextEncoder().encode(t); }

  function bytesZuHex(b) {
    return Array.prototype.map.call(new Uint8Array(b), function (x) {
      return ('0' + x.toString(16)).slice(-2);
    }).join('');
  }

  function hexZuBytes(h) {
    var a = new Uint8Array(h.length / 2);
    for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16);
    return a;
  }

  function base64ZuBytes(s) {
    var bin = global.atob(s);
    var a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  async function sha256(bytes) {
    return new Uint8Array(await subtle.digest('SHA-256', bytes));
  }

  // Schlüssel eines Rätsels aus dem normalisierten Ergebnis.
  async function schluessel(nr, norm) {
    return bytesZuHex(await sha256(textZuBytes('nordpol-sql|' + nr + '|' + norm)));
  }

  // Prüfwert, um ohne Entschlüsselungsversuch zu erkennen, ob ein Schlüssel stimmt.
  async function pruefwert(schluesselHex) {
    return bytesZuHex(await sha256(textZuBytes('pruef|' + schluesselHex)));
  }

  // Entschlüsselt einen Block (Base64: 12 Byte IV, danach Daten mit Prüfsumme).
  async function entschluessle(schluesselHex, block) {
    var roh = base64ZuBytes(block);
    var iv = roh.slice(0, 12);
    var daten = roh.slice(12);
    var key = await subtle.importKey('raw', hexZuBytes(schluesselHex), 'AES-GCM', false, ['decrypt']);
    var klar = await subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, daten);
    return JSON.parse(new TextDecoder().decode(klar));
  }

  global.NordpolPruefung = {
    normalisiere: normalisiere,
    schluessel: schluessel,
    pruefwert: pruefwert,
    entschluessle: entschluessle
  };
})(typeof window !== 'undefined' ? window : globalThis);
