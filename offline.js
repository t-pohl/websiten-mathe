/* Offline-Modus, Teil der Seite: meldet den Service Worker (sw.js) an und zeigt, was offline bereit ist.
 * Gemeinsame Datei aller Websiten (websiten-info, websiten-mathe). Quelle: Repo schule, websiten/gemeinsam/.
 * `websiten bauen` kopiert sie unveraendert in jede Site; nie im Site-Repo aendern (`websiten pruefen` meldet das).
 *
 * Jede Seite (per werkzeug/seite.py bauen eingesetzt):
 *   - Hinweis "Neue Version · Neu laden", wenn der Abgleich eine neuere Fassung dieser Seite gespeichert hat
 *   - nur in der Home-Bildschirm-App und nur in Tafelbildern (Kopfzeile mit Folienreitern): Knopf zurueck zur
 *     Uebersicht (die App hat keine Zurueck-Taste), ganz links vor den Reitern, wirkt erst nach 3 s Gedrueckthalten.
 *     Reine Simulationen fuer SuS bekommen keinen Knopf.
 *   - nur in der Home-Bildschirm-App: unsichtbarer Streifen ganz oben gegen den Unschaerfe-Streifen von iOS 26 (s. u.)
 * Uebersichtsseiten (<body data-uebersicht>):
 *   - "✓ offline" an jeder Kachel, deren Seiten vollstaendig gespeichert sind
 *   - Statuszeile mit Fortschritt und Knopf "Jetzt aktualisieren"
 *   - Knopf "Notizen löschen" an jeder Kachel eines Tafelbilds, zu dem das Geraet Stiftschrift oder tmp-Folien
 *     gespeichert hat (folien.js, TafelSpeicher); zweimal tippen setzt das Tafelbild auf den gebauten Stand zurueck
 */
(function () {
  'use strict';
  const skript = document.currentScript;
  if (!skript) return;
  const BASIS = new URL('./', skript.src).href;
  // Speicher je Site: alle Sites liegen auf derselben Domain (t-pohl.github.io) und teilen sich den Cache-Speicher;
  // der Abgleich loescht, was nicht in der eigenen offline.json steht - mit gemeinsamem Namen loeschte jede Site die andere.
  const SPEICHER = 'offline-' + (new URL(BASIS).pathname.split('/').filter(Boolean).join('-') || 'wurzel') + '-v1';
  const LISTE = BASIS + 'offline.json';
  const STAND = BASIS + '__offline-stand';
  const uebersicht = document.body.hasAttribute('data-uebersicht');
  const app = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const statusZeile = document.querySelector('.offline-status');
  // Notizen der Tafelbilder (siehe unten): vor dem ersten Aufruf deklariert
  const NOTIZEN = 'tafelbild-notizen', NOTIZEN_VERSION = 1, HALTBAR = 14 * 864e5;
  const pfad = href => decodeURIComponent(new URL(href, location.href).pathname).replace(/index\.html$/, '');
  if (app) oberkante();
  if (uebersicht) {
    notizenKnoepfe();
    addEventListener('pageshow', e => { if (e.persisted) notizenKnoepfe(); });
  }
  let stilDa = false;
  let pilleGezeigt = false;

  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    zeigeStatus('Offline-Modus: Dieser Browser unterstützt das nicht (oder die Seite ist nicht über HTTPS geöffnet).');
    return;
  }

  function schluessel(url) {
    const u = new URL(url, location.href);
    u.search = '';
    u.hash = '';
    if (u.pathname.endsWith('/index.html')) u.pathname = u.pathname.slice(0, -'index.html'.length);
    return u.href;
  }
  const meinSchluessel = schluessel(location.href);

  async function gespeicherterHash(key) {
    const r = await caches.match(key, {cacheName: SPEICHER});
    return r ? r.headers.get('x-offline-hash') : null;
  }

  // Fassung, mit der diese Seite geoeffnet wurde (null: kam nicht aus dem Speicher)
  let startHash = null;
  gespeicherterHash(meinSchluessel).then(h => { startHash = h; }).catch(() => {});

  navigator.serviceWorker.register(BASIS + 'sw.js', {scope: BASIS}).catch(() => {
    zeigeStatus('Offline-Modus konnte nicht eingerichtet werden.');
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  function anWorker(nachricht) {
    navigator.serviceWorker.ready.then(reg => { if (reg.active) reg.active.postMessage(nachricht); });
  }

  navigator.serviceWorker.addEventListener('message', event => {
    const d = event.data || {};
    if (d.typ === 'neue-version' && d.url === meinSchluessel) {
      neueVersion();
    } else if (d.typ === 'status') {
      if (uebersicht) statusAnzeigen(d);
      if (d.phase === 'fertig' || d.phase === 'unvollstaendig') {
        gespeicherterHash(meinSchluessel).then(h => { if (startHash && h && h !== startHash) neueVersion(); });
      }
    }
  });
  navigator.serviceWorker.startMessages();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') anWorker({typ: 'abgleichen'});
  });

  /* ------------------------------------------------------------ Neue Version */

  function neueVersion() {
    if (uebersicht) { location.reload(); return; }
    if (pilleGezeigt) return;
    pilleGezeigt = true;
    stilEinsetzen();
    const pille = document.createElement('div');
    pille.className = 'offline-pille';
    pille.setAttribute('role', 'status');
    pille.innerHTML = '<span>Neue Version</span><button type="button" class="offline-pille-laden">Neu laden</button>' +
      '<button type="button" class="offline-pille-zu" aria-label="Hinweis schließen">✕</button>';
    pille.querySelector('.offline-pille-laden').addEventListener('click', () => location.reload());
    pille.querySelector('.offline-pille-zu').addEventListener('click', () => pille.remove());
    document.body.appendChild(pille);
  }

  /* ------------------------------------------------------------ Knopf zur Uebersicht (nur App, nur Tafelbild) */

  // Nur Tafelbilder (Kopfzeile mit Folienreitern) bekommen den Knopf; reine Simulationen fuer SuS nicht, damit
  // niemand versehentlich die Seite verlaesst. Er sitzt ganz links vor dem ersten Reiter und fuehrt erst nach
  // HALTEN_MS Gedrueckthalten zur Uebersicht; ein Ring um das Haus schliesst sich dabei.
  const HALTEN_MS = 3000;
  const kopf = document.querySelector('.folien-kopf');
  const reiter = kopf && kopf.querySelector('.folien-reiter');
  if (app && !uebersicht && reiter) {
    stilEinsetzen();
    const ziel = new URL('../', location.href).href;
    const umfang = (2 * Math.PI * 21).toFixed(2);
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'folien-heim';
    knopf.title = 'Zur Übersicht (3 Sekunden gedrückt halten)';
    knopf.setAttribute('aria-label', 'Zur Übersicht (3 Sekunden gedrückt halten)');
    knopf.style.setProperty('--umfang', umfang);
    knopf.innerHTML = '<svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true">' +
      '<circle class="folien-heim-spur" cx="24" cy="24" r="21"/>' +
      `<circle class="folien-heim-ring" cx="24" cy="24" r="21" stroke-dasharray="${umfang}"/>` +
      // Haus 1.25-fach: bei 32 px Symbol so gross und so kraeftig wie frueher bei 40 px (20 px, Strich 1.5 px)
      '<g transform="translate(9 9) scale(1.25)" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" ' +
      'stroke-linecap="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></g></svg>' +
      '<span class="folien-heim-hinweis" role="status"></span>';
    const hinweis = knopf.querySelector('.folien-heim-hinweis');
    let uhr = null, hinweisUhr = null;

    function starten() {
      if (uhr) return;
      hinweis.classList.remove('sichtbar');
      knopf.classList.add('halten');
      uhr = setTimeout(() => { uhr = null; location.href = ziel; }, HALTEN_MS);
    }
    function abbrechen() {
      if (!uhr) return;
      clearTimeout(uhr);
      uhr = null;
      knopf.classList.remove('halten');
      hinweis.textContent = 'Zum Verlassen 3 s gedrückt halten';
      hinweis.classList.add('sichtbar');
      clearTimeout(hinweisUhr);
      hinweisUhr = setTimeout(() => hinweis.classList.remove('sichtbar'), 2000);
    }
    knopf.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { knopf.setPointerCapture(e.pointerId); } catch (_) { /* Zeiger schon weg */ }
      starten();
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) knopf.addEventListener(t, abbrechen);
    knopf.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();             // folien.js blaettert sonst mit der Leertaste
      if (!e.repeat) starten();
    });
    knopf.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') abbrechen(); });
    knopf.addEventListener('blur', abbrechen);
    knopf.addEventListener('contextmenu', e => e.preventDefault());
    kopf.insertBefore(knopf, kopf.firstChild);
  }

  /* ------------------------------------------------------------ Uebersichten */

  if (uebersicht) {
    statusAnzeigen(null);
    anWorker({typ: 'abgleichen'});
    anWorker({typ: 'status?'});
  }

  function zeigeStatus(text, knopf) {
    if (!statusZeile) return;
    statusZeile.hidden = false;
    statusZeile.textContent = text;
    if (knopf) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'offline-aktualisieren';
      b.textContent = 'Jetzt aktualisieren';
      b.addEventListener('click', () => {
        zeigeStatus('Offline-Speicher wird abgeglichen …');
        anWorker({typ: 'abgleichen', sofort: true});
      });
      statusZeile.append(' ', b);
    }
  }

  async function lesen(key) {
    const r = await caches.match(key, {cacheName: SPEICHER});
    return r ? r.json() : null;
  }

  function uhrzeit(ms) {
    const d = new Date(ms);
    const zwei = n => String(n).padStart(2, '0');
    return `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}., ${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
  }

  async function statusAnzeigen(meldung) {
    if (meldung && meldung.phase === 'laedt') {
      zeigeStatus(`Offline-Speicher wird geladen … ${meldung.fertig}/${meldung.gesamt} Dateien`);
      return;
    }
    let liste, stand;
    try {
      [liste, stand] = await Promise.all([lesen(LISTE), lesen(STAND)]);
    } catch (e) {
      return;
    }
    if (!liste) {
      zeigeStatus(navigator.serviceWorker.controller || navigator.onLine === false
        ? 'Noch nicht offline gespeichert.' : 'Offline-Speicher wird eingerichtet …', true);
      return;
    }
    const cache = await caches.open(SPEICHER);
    const ok = new Map();
    await Promise.all(liste.dateien.map(async e => {
      const key = schluessel(BASIS + e.url);
      const r = await cache.match(key);
      ok.set(key, Boolean(r && r.headers.get('x-offline-hash') === e.hash));
    }));
    kachelnMarkieren(liste, ok);
    const seiten = liste.dateien.filter(e => e.art === 'seite');
    const bereit = seiten.filter(e => ok.get(schluessel(BASIS + e.url))).length;
    const mb = liste.dateien.reduce((s, e) => s + e.bytes, 0) / 1e6;
    const alles = [...ok.values()].every(Boolean);
    let text = alles
      ? `✓ Offline bereit: ${bereit}/${seiten.length} Seiten · ${mb.toLocaleString('de-DE', {maximumFractionDigits: 1})} MB`
      : `⚠ Offline erst ${bereit}/${seiten.length} Seiten gespeichert`;
    if (stand) text += ` · Stand ${uhrzeit(stand.zeit)}`;
    if (meldung && meldung.phase === 'ohne-netz') text += ' · gerade kein Internet';
    zeigeStatus(text, true);
  }

  function kachelnMarkieren(liste, ok) {
    for (const a of document.querySelectorAll('a.stufen-kachel, a.feld-kachel')) {
      const praefix = schluessel(a.href);
      const teile = liste.dateien.filter(e => e.art !== 'datei' && schluessel(BASIS + e.url).startsWith(praefix));
      const fertig = teile.length > 0 && teile.every(e => ok.get(schluessel(BASIS + e.url)));
      let marke = a.querySelector('.offline-marke');
      if (fertig && !marke) {
        marke = document.createElement('span');
        marke.className = 'offline-marke';
        marke.textContent = '✓ offline';
        a.appendChild(marke);
      } else if (!fertig && marke) {
        marke.remove();
      }
    }
  }

  /* ------------------------------------------------------------ Notizen der Tafelbilder */

  // Tafelbilder merken sich Stiftschrift, tmp-Folien und die zuletzt gezeigte Folie auf dem Geraet (IndexedDB, siehe
  // TafelSpeicher in tafelbild_via_claude/skill/folien/folien.js). Aufbau hier genauso - nur gemeinsam aendern.
  // Alle Sites liegen auf derselben Domain und teilen sich die Datenbank; Schluessel ist der Pfad der Seite
  // (eingefuegte Bilder: [Pfad, id] in voll, gehen mit ihrem Tafelbild).
  // Der Knopf sitzt neben dem Link (nicht darin: ein Knopf in einem Link waere ungueltig) in einer Huelle um die Kachel.
  // Erster Tipp: "Wirklich löschen?" (rot), zweiter Tipp innerhalb von 3 s loescht; sonst zurueck.
  function notizenDb() {
    return new Promise((ok, fehler) => {
      const r = indexedDB.open(NOTIZEN, NOTIZEN_VERSION);
      r.onupgradeneeded = () => ['kurz', 'voll'].forEach(n => {
        if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n);
      });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fehler(r.error);
    });
  }

  async function notizenKnoepfe() {
    if (!window.indexedDB || !document.querySelector('a.feld-kachel')) return;
    let db;
    try { db = await notizenDb(); } catch (e) { return; }
    const tx = db.transaction(['kurz', 'voll'], 'readwrite'), grenze = Date.now() - HALTBAR, da = new Map();
    tx.objectStore('kurz').openCursor().onsuccess = e => {
      const c = e.target.result;
      if (!c) return;
      if (!(c.value && c.value.zeit > grenze)) {                          // abgelaufen, samt Bildern
        c.delete(); tx.objectStore('voll').delete(c.key); tx.objectStore('voll').delete(IDBKeyRange.bound([c.key], [c.key, []]));
      }
      else if (c.value.striche || c.value.tmp) da.set(c.key, c.value);
      c.continue();
    };
    await new Promise(ok => { tx.oncomplete = tx.onerror = tx.onabort = ok; });
    for (const a of document.querySelectorAll('a.feld-kachel')) {
      const eintrag = da.get(pfad(a.href)), alt = a.parentElement.querySelector(':scope > .notizen-loeschen');
      if (alt) alt.remove();
      if (eintrag) notizenKnopf(db, a, eintrag);
    }
  }

  function notizenKnopf(db, a, eintrag) {
    let huelle = a.parentElement;
    if (!huelle.classList.contains('kachel-huelle')) {
      huelle = document.createElement('div');
      huelle.className = 'kachel-huelle';
      a.replaceWith(huelle);
      huelle.appendChild(a);
    }
    const teile = [];
    if (eintrag.striche) teile.push(eintrag.striche === 1 ? '1 Strich' : `${eintrag.striche} Striche`);
    if (eintrag.tmp) teile.push(eintrag.tmp === 1 ? '1 tmp-Folie' : `${eintrag.tmp} tmp-Folien`);
    const titel = a.querySelector('.feld-kachel-titel');
    const name = titel ? titel.textContent : 'dieses Tafelbild';
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'notizen-loeschen';
    k.textContent = '✎ Notizen löschen';
    k.title = `Gespeicherte Notizen (${teile.join(', ')}, zuletzt ${uhrzeit(eintrag.zeit)}) löschen – ` +
      'das Tafelbild beginnt dann wieder leer auf Folie 1';
    k.setAttribute('aria-label', `Notizen zu ${name} löschen (${teile.join(', ')})`);
    let uhr = null;
    k.addEventListener('click', async () => {
      if (!k.classList.contains('sicher')) {
        k.classList.add('sicher');
        k.textContent = 'Wirklich löschen?';
        uhr = setTimeout(() => { k.classList.remove('sicher'); k.textContent = '✎ Notizen löschen'; }, 3000);
        return;
      }
      clearTimeout(uhr);
      k.disabled = true;
      const tx = db.transaction(['kurz', 'voll'], 'readwrite');
      tx.objectStore('kurz').delete(pfad(a.href));
      tx.objectStore('voll').delete(pfad(a.href));
      tx.objectStore('voll').delete(IDBKeyRange.bound([pfad(a.href)], [pfad(a.href), []]));   // seine Bilder
      tx.oncomplete = () => k.remove();
      tx.onerror = tx.onabort = () => { k.disabled = false; k.textContent = 'Löschen fehlgeschlagen'; };
    });
    huelle.appendChild(k);
  }

  /* ------------------------------------------------------------ Oberkante der App (iOS/iPadOS 26+) */

  // Web-Apps vom Home-Bildschirm bekommen oben einen hellen Unschaerfe-Streifen (im Vollbild von Safari nicht).
  // WebKit laesst ihn weg und faerbt die Statusleiste einfarbig, wenn oben in der Mitte ein Element mit position
  // fixed/sticky liegt: fast volle Breite (>= 90 %), hoeher als 10 px, deckende Hintergrundfarbe (Alpha >= .75).
  // theme-color, Manifest und Anzeigemodus spielen keine Rolle. Unsere Kopfzeilen sind deckend, aber nicht fixed
  // (sticky ginge nicht: eigener Stapelkontext, der Stift-Knopf laege bei Laser an unter der Laser-Flaeche).
  // Darum dieser Streifen: fixed, 11 px, Farbe von dem, was oben liegt, aber unsichtbar (background-clip: text ohne
  // Text) und nicht anklickbar. Quelle: github.com/rexdotsh/ios-pwa-top-blur (dort nur auf dem iPhone geprueft).
  // Auf dem iPad (iPadOS 26, App vom Home-Bildschirm) am 3.12.2026 bestaetigt: Unschaerfe weg, Statusleiste einfarbig.
  function oberkante() {
    const deckend = el => {
      for (; el && el.nodeType === 1; el = el.parentElement) {
        const c = getComputedStyle(el).backgroundColor, m = c.match(/^rgba?\((.*)\)$/);
        const t = m ? m[1].split(/[\s,/]+/).filter(Boolean).map(Number) : null;
        if (t ? t.length < 4 || t[3] >= .75 : c !== 'transparent') return c;
      }
      return null;
    };
    const farbe = deckend(document.elementFromPoint(innerWidth / 2, 2)) || deckend(document.body)
      || deckend(document.documentElement) || '#f7f8fa';
    const streifen = document.createElement('div');
    streifen.className = 'app-oberkante';
    streifen.setAttribute('aria-hidden', 'true');
    streifen.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; height: 11px; z-index: 2147483001; ' +
      `pointer-events: none; background-color: ${farbe}; background-clip: text; -webkit-background-clip: text; color: transparent;`;
    document.body.prepend(streifen);
  }

  /* ------------------------------------------------------------ Stil (auch fuer Seiten ohne stil.css) */

  function stilEinsetzen() {
    if (stilDa) return;
    stilDa = true;
    const s = document.createElement('style');
    s.textContent = `
.offline-pille { position: fixed; left: 50%; bottom: max(1rem, env(safe-area-inset-bottom)); transform: translateX(-50%);
  z-index: 2147483000; display: flex; align-items: center; gap: .6rem; padding: .45rem .5rem .45rem 1rem;
  background: #1b1f24; color: #fff; border-radius: 999px; box-shadow: 0 6px 20px rgba(0,0,0,.3);
  font: 600 .95rem/1.2 'Segoe UI', system-ui, sans-serif; }
.offline-pille button { border: 0; cursor: pointer; font: inherit; border-radius: 999px; }
.offline-pille-laden { background: #4fe0dc; color: #1b1f24; padding: .4rem .9rem; }
.offline-pille-zu { background: transparent; color: #c3ccd4; padding: .4rem .6rem; }
/* Passt in die feste Hoehe der Kopfzeile (2.4rem ohne padding, siehe folien.css): 32 px + .4rem = 2.4rem */
.folien-heim { position: relative; flex: none; align-self: center; margin-bottom: .4rem; padding: 0; border: 0;
  background: transparent; color: #d7e6ea; cursor: pointer; border-radius: 50%; display: inline-flex;
  touch-action: none; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none;
  -webkit-tap-highlight-color: transparent; }
.folien-heim:hover, .folien-heim.halten { color: #fff; background: rgba(255,255,255,.12); }
.folien-heim:focus-visible { outline: 3px solid #4fe0dc; outline-offset: -3px; }
.folien-heim svg { display: block; }
.folien-heim circle { fill: none; stroke-width: 3; }
.folien-heim-spur { stroke: transparent; }
.folien-heim.halten .folien-heim-spur { stroke: rgba(255,255,255,.18); }
.folien-heim-ring { stroke: #4fe0dc; stroke-linecap: round; stroke-dashoffset: var(--umfang); transform: rotate(-90deg);
  transform-origin: 50% 50%; transition: none; }
.folien-heim.halten .folien-heim-ring { stroke-dashoffset: 0; transition: stroke-dashoffset 3s linear; }
.folien-heim-hinweis { position: absolute; left: 0; top: calc(100% + .45rem); z-index: 3100; white-space: nowrap;
  padding: .35rem .7rem; border-radius: 8px; background: #1b1f24; color: #fff; box-shadow: 0 4px 14px rgba(0,0,0,.3);
  font: 600 .9rem/1.2 'Segoe UI', system-ui, sans-serif; opacity: 0; visibility: hidden; pointer-events: none;
  transition: opacity .2s, visibility .2s; }
.folien-heim-hinweis.sichtbar { opacity: 1; visibility: visible; }
.folien-kopf.stift-an .folien-heim { display: none; }`;
    document.head.appendChild(s);
  }
}());
