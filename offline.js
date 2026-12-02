/* Offline-Modus, Teil der Seite: meldet den Service Worker (sw.js) an und zeigt, was offline bereit ist.
 * Gemeinsame Datei aller Websiten (websiten-info, websiten-mathe). Quelle: Repo schule, websiten/gemeinsam/.
 * `websiten bauen` kopiert sie unveraendert in jede Site; nie im Site-Repo aendern (`websiten pruefen` meldet das).
 *
 * Jede Seite (per werkzeug/seite.py bauen eingesetzt):
 *   - Hinweis "Neue Version · Neu laden", wenn der Abgleich eine neuere Fassung dieser Seite gespeichert hat
 *   - nur in der Home-Bildschirm-App: Knopf zurueck zur Uebersicht (die App hat keine Zurueck-Taste)
 * Uebersichtsseiten (<body data-uebersicht>):
 *   - "✓ offline" an jeder Kachel, deren Seiten vollstaendig gespeichert sind
 *   - Statuszeile mit Fortschritt und Knopf "Jetzt aktualisieren"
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

  /* ------------------------------------------------------------ Knopf zur Uebersicht (nur App) */

  if (app && !uebersicht) {
    stilEinsetzen();
    const ziel = new URL('../', location.href).href;
    const svg = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>' +
      '<path d="M10 20v-6h4v6"/></g></svg>';
    const werkzeuge = document.querySelector('.folien-werkzeuge');
    if (werkzeuge) {
      const knopf = document.createElement('button');
      knopf.type = 'button';
      knopf.className = 'folien-heim';
      knopf.title = 'Zur Übersicht';
      knopf.setAttribute('aria-label', 'Zur Übersicht');
      knopf.innerHTML = svg;
      knopf.addEventListener('click', () => { location.href = ziel; });
      werkzeuge.appendChild(knopf);
    } else {
      const link = document.createElement('a');
      link.className = 'offline-heim';
      link.href = ziel;
      link.title = 'Zur Übersicht';
      link.setAttribute('aria-label', 'Zur Übersicht');
      link.innerHTML = svg;
      document.body.appendChild(link);
    }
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
.offline-heim { position: fixed; left: max(.6rem, env(safe-area-inset-left)); bottom: max(.6rem, env(safe-area-inset-bottom));
  z-index: 2147482000; display: flex; align-items: center; justify-content: center; width: 44px; height: 44px;
  border-radius: 50%; background: rgba(27,31,36,.85); color: #fff; box-shadow: 0 3px 10px rgba(0,0,0,.25); }`;
    document.head.appendChild(s);
  }
}());
