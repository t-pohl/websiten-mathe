
/* Offline-Fassung eines Kapitels (offline_html.py): beantwortet /erkunden/pruefen und /erkunden/hinweis/... im Browser.
 *
 * Die Widgets bleiben unveraendert - sie schicken ihre Anfragen wie beim Erkunden, diese Huelle antwortet mit
 * OfflinePruefungCore. Gemerkt wird nur auf dem Geraet (localStorage, Schluessel je Kapitel und Fassung); jeder Zugriff
 * ist abgesichert, ohne Speicher laeuft die Seite trotzdem. wiederherstellen() schreibt den gemerkten Stand dorthin,
 * wo der Server sonst die gespeicherte Antwort rendert (vor den Widget-Skripten).
 *
 * Neutralfassung (app/neutral/): Ist vor diesem Skript window.OfflineSpeicher gesetzt ({lesen(), merken(blockId, wert,
 * richtig, typ)}), wird darueber gespeichert (Moodle/Lernstand) statt im localStorage dieser Datei.
 */
(function () {
  'use strict';
  const daten = JSON.parse(document.getElementById('offline-daten').textContent);
  const SCHLUESSEL = (window.OFFLINE_BUCH && window.OFFLINE_BUCH.schluessel) || 'buch-offline';
  const original = window.fetch ? window.fetch.bind(window) : null;

  const speicher = window.OfflineSpeicher || null;

  function lesen() {
    if (speicher) return speicher.lesen() || {};
    try { return JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}') || {}; } catch (e) { return {}; }
  }
  function schreiben(stand) {
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(stand)); } catch (e) { /* ohne Speicher: nur nicht gemerkt */ }
  }
  function merken(blockId, wert, richtig) {
    if (speicher) {
      speicher.merken(blockId, wert, richtig, daten[blockId] && daten[blockId].typ);
      markieren(blockId, lesen()[blockId]);
      return;
    }
    const stand = lesen();
    const alt = stand[blockId] || {};
    // Einmal geloest bleibt geloest (wie im Buch), der letzte Stand wird trotzdem gemerkt
    stand[blockId] = {wert: typeof wert === 'string' ? wert : JSON.stringify(wert), richtig: richtig === true || alt.richtig === true};
    schreiben(stand);
    markieren(blockId, stand[blockId]);
  }

  function antwort(status, body) {
    return Promise.resolve(new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}}));
  }

  window.fetch = function (url, options) {
    const pfad = String(url && url.url ? url.url : url);
    if (/\/erkunden\/pruefen$/.test(pfad)) {
      let anfrage = {};
      try { anfrage = JSON.parse(options && options.body); } catch (e) { return antwort(400, {error: 'Ungültige Anfrage.'}); }
      const eintrag = daten[String(anfrage.block_id)];
      if (!eintrag) return antwort(404, {error: 'Diese Aufgabe gibt es in dieser Datei nicht.'});
      let ergebnis;
      try {
        ergebnis = window.OfflinePruefungCore.pruefe(eintrag.typ, eintrag.pruef, anfrage.value);
      } catch (e) {
        return antwort(500, {error: 'Prüfen hat nicht geklappt.'});
      }
      if (ergebnis.status === 200) merken(String(anfrage.block_id), anfrage.value, ergebnis.body.is_correct);
      return antwort(ergebnis.status, ergebnis.body);
    }
    const hinweis = pfad.match(/\/erkunden\/hinweis\/(\d+)\/(\d+)$/);
    if (hinweis) return antwort(200, window.OfflinePruefungCore.hinweis(daten[hinweis[1]], Number(hinweis[2])));
    if (original && !/^\//.test(pfad)) return original(url, options);
    return antwort(404, {error: 'Offline nicht verfügbar.'});
  };

  // ------------------------------------------------------------ Stand wiederherstellen

  function markieren(blockId, eintrag) {
    const block = document.getElementById(`block-${blockId}`);
    if (!block || !eintrag || eintrag.richtig !== true || block.querySelector('.offline-geloest')) return;
    const marke = document.createElement('span');
    marke.className = 'status-badge correct offline-geloest';
    marke.textContent = '✓ gelöst';
    marke.title = 'Auf diesem Gerät richtig gelöst';
    const kopf = block.querySelector('.exercise-header, .drawing-heading');
    if (kopf) kopf.appendChild(marke); else block.insertBefore(marke, block.firstChild);
  }

  function setzeJson(el, wert) { if (el) el.textContent = JSON.stringify(wert); }

  // Sofort (vor den Widget-Skripten): die Stellen, aus denen die Widgets ihren gespeicherten Stand lesen
  function widgetsVorbereiten(stand) {
    Object.keys(stand).forEach(id => {
      const wert = stand[id].wert;
      document.querySelectorAll(`[data-block="${id}"]`).forEach(root => {
        setzeJson(root.querySelector(':scope > .graph-task-saved'), wert);
        setzeJson(root.querySelector(':scope > .zuordnung-saved'), wert);
        setzeJson(root.querySelector(':scope > .path-saved'), wert);
        const konfig = root.querySelector(':scope > .drawing-config');
        if (konfig) {
          try {
            const k = JSON.parse(konfig.textContent);
            k.saved = wert;
            konfig.textContent = JSON.stringify(k);
          } catch (e) { /* Zeichnung bleibt leer */ }
        }
      });
    });
  }

  // Nach dem Laden: einfache Felder aus section.html (Multiple Choice, Luecken, Woerter, Freitext, Tabelle)
  function felderFuellen(stand) {
    Object.keys(stand).forEach(id => {
      const eintrag = daten[id], wert = stand[id].wert;
      if (!eintrag) return;
      if (eintrag.typ === 'multiple_choice') {
        const radio = document.querySelector(`input[name="mc-${id}"][value="${CSS.escape(wert)}"]`);
        if (radio) radio.checked = true;
      } else if (eintrag.typ === 'fill_blank') {
        String(wert).split(',').forEach((teil, i) => {
          const feld = document.getElementById(`blank-${id}-${i}`);
          if (feld) feld.value = teil;
        });
      } else if (eintrag.typ === 'drag_words') {
        const bank = document.getElementById(`bank-${id}`);
        String(wert).split(',').forEach((wort, i) => {
          const slot = document.getElementById(`slot-${id}-${i}`);
          if (!slot || !wort || !bank) return;
          const karte = [...bank.querySelectorAll('.drag-word')].find(w => w.dataset.word === wort);
          if (!karte) return;
          karte.remove();
          slot.textContent = wort;
          slot.dataset.current = wort;
        });
      } else if (eintrag.typ === 'free_text') {
        const feld = document.getElementById(`ft-${id}`);
        if (feld) { feld.value = wert; return; }
        let tabelle = null;
        try { tabelle = JSON.parse(wert).tabelle; } catch (e) { return; }
        if (!Array.isArray(tabelle)) return;
        const zeilen = () => [...document.querySelectorAll(`#tab-${id} tbody tr.tabelle-eingabe-zeile`)];
        while (zeilen().length < tabelle.length && typeof window.tabelleZeile === 'function') window.tabelleZeile(Number(id));
        tabelle.forEach((zeile, i) => {
          const tr = zeilen()[i];
          if (!tr) return;
          tr.querySelectorAll('td').forEach((td, j) => {
            const feld = td.querySelector('input');
            if (feld && j < zeile.length) feld.value = zeile[j];
          });
        });
      }
    });
    Object.keys(stand).forEach(id => markieren(id, stand[id]));
  }

  window.OfflineBuch = {
    wiederherstellen() {
      const stand = lesen();
      widgetsVorbereiten(stand);
      document.addEventListener('DOMContentLoaded', () => felderFuellen(stand));
    },
    zuruecksetzen() {
      if (speicher && speicher.zuruecksetzen) { speicher.zuruecksetzen(); return; }
      window.Hinweis.fragen(null, 'Alle Eingaben in diesem Kapitel auf diesem Gerät löschen?', () => {
        try { localStorage.removeItem(SCHLUESSEL); } catch (e) { /* nichts gemerkt */ }
        location.reload();
      }, {ja: 'Löschen'});
    }
  };
}());

