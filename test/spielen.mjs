// Spielt alle Rätsel im Browser durch (Playwright). Braucht bau/geschichte.mjs (nicht im Repo)
// und einen laufenden Webserver: python3 -m http.server 8123 im Hauptordner.
// Aufruf: node test/spielen.mjs   (Chrome-Pfad über CHROME=/pfad/zu/chrome)
import { chromium } from 'playwright';
import { RAETSEL } from '../bau/geschichte.mjs';
const ORDNER = new URL('./bilder/', import.meta.url).pathname;
import fs from 'node:fs'; fs.mkdirSync(ORDNER, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const fehler = [];
page.on('pageerror', e => fehler.push('pageerror ' + e.message));
page.on('console', m => { if (m.type() === 'error') fehler.push('console ' + m.text()); });
page.on('dialog', d => d.accept());
const ext = [];
page.on('request', r => { if (!r.url().startsWith('http://localhost:8123')) ext.push(r.url()); });
await page.goto('http://localhost:8123/');
await page.waitForSelector('#raetsel:not([hidden])');
await page.screenshot({ path: ORDNER + 's1.png' });
async function run(sql) {
  await page.fill('#eingabe', sql);
  await page.focus('#eingabe');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(150);
}
// falsche Versuche
await run('SELECT kind FROM wunschzettel;');
console.log('falsch1:', await page.textContent('#meldung'));
await run('SELEC * FROM x');
console.log('fehler:', await page.textContent('#meldung'));
for (let i = 0; i < RAETSEL.length; i++) {
  const titel = await page.textContent('#raetsel-titel');
  if (i === 12) { // Update-Level: erst ohne WHERE, dann zurücksetzen
    await run("UPDATE geschenk SET status = 'verpackt';");
    console.log('ohneWhere:', await page.textContent('#meldung'));
    await page.click('#zuruecksetzen');
  }
  if (i === 4) {
    await page.click('#pia-fragen');
    console.log('Pia-Ziel:', (await page.textContent('#raetsel-ziel')).slice(0, 50), '| Tipp sichtbar:', await page.isVisible('#raetsel-tipp'));
    await page.screenshot({ path: ORDNER + 's-pia.png' });
  }
  await run(RAETSEL[i].loesung);
  const ok = await page.isVisible('#geloest');
  const notizen = await page.locator('#notizen > li').count();
  if (notizen !== i + 1) console.log('NOTIZBUCH FALSCH', i + 1, notizen);
  console.log(i + 1, titel, ok ? 'GELÖST' : 'NICHT: ' + await page.textContent('#meldung'));
  if (!ok) break;
  if (i === 6) { await page.click('#notizbuch > summary'); } if (i === 6) await page.screenshot({ path: ORDNER + 's7.png' });
  if (i === 11) { // Neuladen testen
    await page.reload(); await page.waitForSelector('#raetsel:not([hidden])');
    console.log('nach Reload:', await page.textContent('#raetsel-titel'));
    console.log('Notizen nach Reload:', await page.locator('#notizen > li').count());
    continue;
  }
  if (i === 12) { // Reload nach Update, dann Level 14 muss stimmen
    await page.click('#weiter');
    await page.reload(); await page.waitForSelector('#raetsel:not([hidden])');
    console.log('nach Reload 2:', await page.textContent('#raetsel-titel'));
    continue;
  }
  await page.click('#weiter');
}
await page.waitForTimeout(200);
console.log('Epilog sichtbar:', await page.isVisible('#epilog'), await page.textContent('#epilog-titel'));
await page.screenshot({ path: ORDNER + 's-epilog.png' });
await run('SELECT name FROM sqlite_master;');
await run('SELECT * FROM hintertuer;');
console.log('hacker sichtbar:', await page.isVisible('#hacker'));
await page.screenshot({ path: ORDNER + 's-hacker.png' });
// mobil
const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
await m.goto('http://localhost:8123/'); await m.waitForTimeout(800);
await m.fill('#eingabe','SELECT * FROM wunschzettel;'); await m.focus('#eingabe'); await m.keyboard.press('Control+Enter'); await m.waitForTimeout(300);
await m.screenshot({ path: ORDNER + 's-mobil.png', fullPage: true });
const t = await browser.newPage({ viewport: { width: 1024, height: 800 } });
await t.goto('http://localhost:8123/'); await t.waitForTimeout(800);
await t.fill('#eingabe','SELECT * FROM wunschzettel;'); await t.focus('#eingabe'); await t.keyboard.press('Control+Enter'); await t.waitForTimeout(300);
await t.screenshot({ path: ORDNER + 's-1024.png', fullPage: true });
const rm = await browser.newPage({ viewport: { width: 800, height: 600 }, reducedMotion: 'reduce' });
await rm.goto('http://localhost:8123/'); await rm.waitForTimeout(800);
console.log('reduced: canvas leer?', await rm.evaluate(() => { const c=document.getElementById('schnee'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; for (let i=3;i<d.length;i+=4) if (d[i]) return false; return true; }));
console.log('Fehler:', fehler, 'Externe Anfragen:', ext);
await browser.close();
