
const EXPLORE_MODE = true;
const ANSWER_URL = EXPLORE_MODE ? '/erkunden/pruefen' : '/schueler/antwort';
const HINT_BASE_URL = EXPLORE_MODE ? '/erkunden/hinweis' : '/schueler/hinweis';
// Lehrervorschau: Loesung ohne Vermerk (teacher.preview_solution), sonst nur mit Freigabe (student.solution)
const LEHRER_VORSCHAU = false;
const LOESUNG_URL = LEHRER_VORSCHAU ? '/lehrer/vorschau/loesung/' : '/schueler/loesung/';

// --- Schrittweise Kapitel (buch_schritte.py): der Server sagt nach jeder Antwort, ob der Schritt erledigt ist ---
const SCHRITTWEISE = false;
// Konfetti wie in den Heften (ventures_kern/oop-konfetti.js): kleine Wolke bei richtig geloesten Aufgaben,
// Kanonen, wenn das Kapitel abgeschlossen ist - nicht beim Ueberspringen oder blossen Speichern.
let kapitelFertig = false;
const KONFETTI_MERKER = 'buch-konfetti-116';
let letzterKnopf = null;
document.addEventListener('click', event => {
  const knopf = event.target.closest && event.target.closest('button');
  if (knopf) letzterKnopf = knopf;
}, true);
function konfettiKapitel() {
  // abschluss: im Dezember (data-weihnacht am body) statt der Kanonen ein Schneegestoeber
  if (window.OvKonfetti) setTimeout(() => window.OvKonfetti({ abschluss: true }), 400);
}
function schrittMelden(data) {
  const schritt = data && data.schritt;
  const leiste = schritt && document.getElementById(`schritt-${schritt.block_id}`);
  if (!leiste) return;
  if (schritt.fertig && !kapitelFertig) {
    kapitelFertig = true;
    konfettiKapitel();
  }
  const skip = leiste.querySelector('.schritt-skip');
  if (skip) skip.hidden = !schritt.ueberspringen;
  const papier = leiste.querySelector('.schritt-papier');
  const weiter = leiste.querySelector('.schritt-weiter');
  if (weiter && schritt.erledigt) {
    weiter.hidden = false;
    if (skip) skip.remove();
    if (papier) papier.remove();
  }
}
// Kleine Konfetti-Wolke am Pruefknopf, sobald eine Aufgabe richtig geloest ist.
function konfettiAufgabe(blockId, data) {
  if (data.is_correct !== true || !window.OvKonfetti) return;
  const block = document.getElementById(`block-${blockId}`);
  if (!block) return;
  window.OvKonfetti({ von: letzterKnopf && block.contains(letzterKnopf) ? letzterKnopf : block });
}
{
  // Alle Aufgabentypen (auch TM, SQL, Zeichnungen, Graph-Bausteine) pruefen ueber dieselben Adressen -
  // hier einmal mitlesen: Konfetti immer, Schrittstand nur im Schrittmodus.
  const PRUEF_URLS = ['/schueler/antwort', '/erkunden/pruefen', '/lehrer/vorschau/pruefen'];
  const originalFetch = window.fetch.bind(window);
  window.fetch = (url, options) => originalFetch(url, options).then(response => {
    if (PRUEF_URLS.some(u => String(url).endsWith(u))) {
      let blockId = null;
      try { blockId = JSON.parse(options && options.body).block_id; } catch (e) { /* kein JSON */ }
      response.clone().json().then(data => {
        konfettiAufgabe(blockId, data);
        if (SCHRITTWEISE) schrittMelden(data);
        // Fuer den Schrittmodus der Lehrervorschau (vorschau-schritte.js)
        document.dispatchEvent(new CustomEvent('buch-geprueft', {detail: {blockId, data}}));
      }).catch(() => {});
    }
    return response;
  });
}
// Direktlink einer Lehrkraft (?aufgabe=): zur Aufgabe springen bzw. zum aktuellen Schritt, wenn sie noch verdeckt ist
// Seite ohne ?aufgabe, aber mit dem Teil (Kapitel oder ?teil=uebungen)
const SEITE_PFAD = location.pathname + "";
const LINK_ZIEL = null;
if (LINK_ZIEL) {
  history.scrollRestoration = 'manual';
  // Ohne ?aufgabe weiter, damit Neuladen (z. B. "Weiter") nicht wieder springt
  history.replaceState(null, '', SEITE_PFAD + (LINK_ZIEL === 'jetzt' ? '#jetzt' : `#${LINK_ZIEL}`));
  window.addEventListener('load', () => {
    const ziel = document.getElementById(LINK_ZIEL);
    if (!ziel) return;
    ziel.scrollIntoView({block: 'start'});
    const block = ziel.classList.contains('content-block') ? ziel : null;
    if (block) {
      block.classList.add('link-ziel');
      setTimeout(() => block.classList.remove('link-ziel'), 2500);
    }
  });
}
if (SCHRITTWEISE) {
  try {
    if (sessionStorage.getItem(KONFETTI_MERKER)) {
      sessionStorage.removeItem(KONFETTI_MERKER);
      if (kapitelFertig) window.addEventListener('load', konfettiKapitel);
    }
  } catch (e) { /* ohne Speicher eben ohne Konfetti */ }
  if (location.hash === '#jetzt' && !LINK_ZIEL) {
    history.scrollRestoration = 'manual';
    window.addEventListener('load', () => {
      const ziel = document.getElementById('jetzt');
      if (ziel) ziel.scrollIntoView({block: 'start'});
    });
  }
}
function schrittWeiter() {
  history.replaceState(null, '', SEITE_PFAD + '#jetzt');
  location.reload();
}
function schrittAktion(url, blockId, btn) {
  btn.disabled = true;
  fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({block_id: blockId})
  }).then(r => r.json()).then(data => {
    if (data.ok) {
      // Kapitel mit diesem Klick abgeschlossen: die Kanonen kommen nach dem Neuladen
      if (data.schritt && data.schritt.fertig && !kapitelFertig) {
        try { sessionStorage.setItem(KONFETTI_MERKER, '1'); } catch (e) { /* ohne Speicher eben ohne Konfetti */ }
      }
      schrittWeiter();
      return;
    }
    btn.disabled = false;
    Hinweis.zeigen(btn, data.error || 'Das hat leider nicht geklappt.');
  }).catch(() => {
    btn.disabled = false;
    Hinweis.zeigen(btn, 'Das hat leider nicht geklappt. Lade die Seite neu.');
  });
}
// --- Videos (YouTube) erst nach Zustimmung laden: vorher werden keine Daten an Google uebertragen ---
(function () {
  const MERKER = 'videos-erlaubt';
  const laden = box => {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.youtube)}?rel=0` +
      (box.dataset.ende ? `&end=${Number(box.dataset.ende)}` : '');
    frame.title = box.dataset.titel || 'Video';
    frame.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.loading = 'lazy';
    box.querySelector('.video-hinweis').replaceWith(frame);
    box.classList.add('ist-geladen');
  };
  let erlaubt = false;
  try { erlaubt = localStorage.getItem(MERKER) === '1'; } catch (e) { /* ohne Speicher: jedes Mal fragen */ }
  document.querySelectorAll('.video-zustimmung').forEach(box => {
    if (erlaubt) { laden(box); return; }
    box.querySelector('[data-action="video-laden"]').addEventListener('click', () => {
      if (box.querySelector('.video-merken input').checked) {
        try { localStorage.setItem(MERKER, '1'); } catch (e) { /* ohne Speicher */ }
        document.querySelectorAll('.video-zustimmung:not(.ist-geladen)').forEach(laden);
      } else laden(box);
    });
  });
  document.querySelectorAll('[data-action="videos-vergessen"]').forEach(b => b.addEventListener('click', () => {
    try { localStorage.removeItem(MERKER); } catch (e) { /* ohne Speicher */ }
    location.reload();
  }));
}());

// --- Musterloesung (nur mit Freigabe; der Server vermerkt den Blick fuer die Lehrkraft) ---
function showSolution(blockId, btn) {
  const box = document.getElementById(`solution-${blockId}`);
  if (!box.hidden && box.innerHTML) { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); return; }
  // Zufallspark: die Loesung gehoert zum gerade gezeigten Park
  const editor = document.querySelector(`.drawing-editor[data-block="${blockId}"]`);
  const park = editor && editor.drawingEditor && editor.drawingEditor.parkSeed;
  // Zufallsgraph (V und E angeben): die Loesung gehoert zum gerade gezeigten Graphen
  const mengen = document.querySelector(`.graph-mengen[data-block="${blockId}"][data-seed]`);
  const seed = park || (mengen && mengen.dataset.seed);
  fetch(`${LOESUNG_URL}${blockId}` + (seed ? `?seed=${seed}` : '')).then(r => r.json()).then(data => {
    box.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    if (data.html) {
      box.innerHTML = data.html;
      if (!LEHRER_VORSCHAU && !btn.textContent.includes('angesehen')) btn.textContent = '👁 Musterlösung (angesehen)';
      // Im Schrittmodus geht es danach weiter wie nach dem Ueberspringen
      if (data.schritt) schrittMelden(Object.assign({}, data, {is_correct: null}));
    } else {
      box.textContent = data.error || 'Die Musterlösung konnte nicht geladen werden.';
    }
  });
}
// Lehrervorschau: Direktlink zur Aufgabe kopieren (ohne https/localhost gibt es navigator.clipboard nicht)
document.querySelectorAll('.aufgabe-link').forEach(knopf => {
  knopf.addEventListener('click', async () => {
    // Volle Adresse erst im Browser: hinter dem Proxy kennt der Server nur http, die Lehrkraft sieht https
    const link = new URL(knopf.dataset.link, location.href).href;
    let kopiert = false;
    try {
      await navigator.clipboard.writeText(link);
      kopiert = true;
    } catch (e) {
      const feld = document.createElement('textarea');
      feld.value = link;
      feld.setAttribute('readonly', '');
      feld.style.position = 'fixed';
      feld.style.opacity = '0';
      document.body.appendChild(feld);
      feld.select();
      try { kopiert = document.execCommand('copy'); } catch (e2) { kopiert = false; }
      feld.remove();
    }
    if (!kopiert) { window.prompt('Link zu dieser Aufgabe:', link); return; }
    knopf.textContent = '✓ Link kopiert';
    clearTimeout(knopf._zurueck);
    knopf._zurueck = setTimeout(() => { knopf.textContent = '🔗 Link'; }, 2000);
  });
});
function fassungWaehlen(fassung) {
  fetch('/schueler/fassung', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({fassung, topic_id: 7})
  }).then(r => r.json()).then(data => {
    if (data.ok) location.reload();
    else Hinweis.zeigen(null, data.error || 'Das hat leider nicht geklappt.');
  });
}
function ansichtWaehlen(ansicht) {
  fetch('/schueler/ansicht', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ansicht, topic_id: 7})
  }).then(r => r.json()).then(data => {
    if (data.ok) location.reload();
    else Hinweis.zeigen(null, data.error || 'Das hat leider nicht geklappt.');
  });
}

// Rueckfragen und Meldungen stehen auf der Seite (inline-dialog.js): alert()/confirm() beenden den Vollbildmodus
// (iPad) bzw. lassen ihn einfrieren (Desktop).
function schrittGelesen(blockId, btn) { schrittAktion('/schueler/gelesen', blockId, btn); }
function schrittPapier(blockId, btn) {
  Hinweis.fragen(btn, 'Hast du die Zeichnung auf Papier gemacht? Zeige sie deiner Lehrkraft. Am Bildschirm kannst du sie '
    + 'später jederzeit nachholen.', () => schrittAktion('/schueler/papier', blockId, btn), {ja: 'Ja, auf Papier gelöst'});
}
function schrittUeberspringen(blockId, btn) {
  if (btn.dataset.ohneFrage) { schrittAktion('/schueler/ueberspringen', blockId, btn); return; }   // Falle: einfach weiter
  Hinweis.fragen(btn, 'Aufgabe überspringen? Du kannst sie später jederzeit nachholen.',
    () => schrittAktion('/schueler/ueberspringen', blockId, btn), {ja: 'Überspringen'});
}

// --- Multiple Choice ---
function submitMC(blockId) {
  const selected = document.querySelector(`input[name="mc-${blockId}"]:checked`);
  if (!selected) { Hinweis.zeigen(document.getElementById(`check-${blockId}`), 'Bitte eine Antwort auswählen.'); return; }
  submitAnswer(blockId, selected.value);
}

// --- Free Text ---
function submitFreeText(blockId) {
  const feld = document.getElementById(`ft-${blockId}`);
  const val = feld.value.trim();
  if (!val) { Hinweis.zeigen(feld, 'Bitte eine Antwort eingeben.'); return; }
  submitAnswer(blockId, val);
}

// Freitext als Tabelle (_tabelle_eingabe.html): gespeichert wird {"tabelle": [[...], ...]} ohne leere Zeilen am Ende.
function submitTabelle(blockId) {
  const zeilen = [...document.querySelectorAll(`#tab-${blockId} tbody tr.tabelle-eingabe-zeile`)]
    .map(tr => [...tr.querySelectorAll('input')].map(i => i.value.trim()));
  while (zeilen.length && zeilen[zeilen.length - 1].every(w => !w)) zeilen.pop();
  if (!zeilen.length) { Hinweis.zeigen(document.getElementById(`tab-${blockId}`), 'Bitte trage zuerst etwas in die Tabelle ein.'); return; }
  submitAnswer(blockId, JSON.stringify({ tabelle: zeilen }));
}

function tabelleZeile(blockId) {
  const body = document.querySelector(`#tab-${blockId} tbody`);
  const vorlage = [...body.querySelectorAll('tr.tabelle-eingabe-zeile')].pop();
  const neu = vorlage.cloneNode(true);
  neu.classList.remove('tabelle-teilvorgabe');
  // Feste Zellen einer Vorgabezeile werden in der neuen Zeile ebenfalls Eingaben
  const koepfe = [...document.querySelectorAll(`#tab-${blockId} thead th`)].map(th => th.textContent);
  neu.querySelectorAll('td').forEach((td, i) => {
    const feld = document.createElement('input');
    feld.type = 'text';
    feld.setAttribute('aria-label', koepfe[i] || '');
    td.replaceChildren(feld);
  });
  body.appendChild(neu);
  neu.querySelector('input').focus();
}

// --- Fill Blank ---
function submitFillBlank(blockId, count) {
  const values = [];
  for (let i = 0; i < count; i++) {
    // Das Komma trennt die Luecken - ein Dezimalkomma ("16,7") wird zum Punkt, sonst zaehlte es als zwei Luecken
    // Innerhalb von Mengen ({q0,q1}) und Klammern ((q0,a)) bleibt das Komma: Der Server trennt Luecken nur ausserhalb davon.
    let tiefe = 0;
    values.push(Array.from(document.getElementById(`blank-${blockId}-${i}`).value.trim()).map(z => {
      if (z === '{' || z === '(') tiefe++;
      else if (z === '}' || z === ')') tiefe = Math.max(0, tiefe - 1);
      return (z === ',' && tiefe === 0) ? '.' : z;
    }).join(''));
  }
  submitAnswer(blockId, values.join(','));
}

// --- Drag the Words ---
let draggedWord = null;
function dragStart(event, word) {
  draggedWord = word;
  event.dataTransfer.setData('text/plain', word);
}
function dropWord(event) {
  event.preventDefault();
  const slot = event.target;
  if (!slot.classList.contains('drag-slot')) return;
  const prev = slot.dataset.current;
  const blockId = slot.dataset.block;
  if (prev) {
    // Return previous word to bank
    const bank = document.getElementById(`bank-${blockId}`);
    const span = document.createElement('span');
    span.className = 'drag-word';
    span.draggable = true;
    span.dataset.word = prev;
    span.textContent = prev;
    span.setAttribute('ondragstart', `dragStart(event, '${prev}')`);
    bank.appendChild(span);
  }
  slot.textContent = draggedWord;
  slot.dataset.current = draggedWord;
  // Remove from bank
  const bank = document.getElementById(`bank-${slot.dataset.block}`);
  const words = bank.querySelectorAll('.drag-word');
  for (const w of words) {
    if (w.dataset.word === draggedWord) { w.remove(); break; }
  }
}
// Antippen statt Ziehen (Tablets): erst ein Wort antippen, dann die Luecke
let angetipptesWort = null;
document.addEventListener('click', event => {
  const wort = event.target.closest && event.target.closest('.drag-word');
  if (wort) {
    document.querySelectorAll('.drag-word.angetippt').forEach(w => w.classList.remove('angetippt'));
    angetipptesWort = angetipptesWort === wort ? null : wort;
    if (angetipptesWort) wort.classList.add('angetippt');
    return;
  }
  const slot = event.target.closest && event.target.closest('.drag-slot');
  if (!slot || !angetipptesWort || !angetipptesWort.isConnected) return;
  if (angetipptesWort.closest('.drag-words-bank').id !== `bank-${slot.dataset.block}`) return;
  draggedWord = angetipptesWort.dataset.word;
  angetipptesWort = null;
  dropWord({preventDefault() {}, target: slot});
});
function resetDrag(blockId) {
  const slots = document.querySelectorAll(`.drag-slot[data-block="${blockId}"]`);
  const bank = document.getElementById(`bank-${blockId}`);
  slots.forEach(slot => {
    if (slot.dataset.current) {
      const span = document.createElement('span');
      span.className = 'drag-word';
      span.draggable = true;
      span.dataset.word = slot.dataset.current;
      span.textContent = slot.dataset.current;
      span.setAttribute('ondragstart', `dragStart(event, '${slot.dataset.current}')`);
      bank.appendChild(span);
      delete slot.dataset.current;
      slot.textContent = '[___]';
    }
  });
}
function submitDrag(blockId, count) {
  const values = [];
  for (let i = 0; i < count; i++) {
    const slot = document.getElementById(`slot-${blockId}-${i}`);
    values.push(slot.dataset.current || '');
  }
  submitAnswer(blockId, values.join(','));
}

function submitSectionFeedback(sectionId) {
  const input = document.getElementById('section-feedback');
  const status = document.getElementById('section-feedback-status');
  fetch('/schueler/feedback', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({section_id: sectionId, value: input.value,
                          anonym: document.getElementById('section-feedback-anonym').checked})
  }).then(response => response.json().then(data => ({ok: response.ok, data}))).then(result => {
    if (result.ok && result.data.ok) {
      status.innerHTML = '<div class="feedback saved">Feedback gespeichert.</div>';
    } else {
      status.innerHTML = `<div class="feedback incorrect">${result.data.error || 'Feedback konnte nicht gespeichert werden.'}</div>`;
    }
  }).catch(() => {
    status.innerHTML = '<div class="feedback incorrect">Feedback konnte nicht gespeichert werden.</div>';
  });
}

// --- Wartezeit nach Fehlversuchen (der Server zaehlt die Versuche und gibt sie vor) ---
function lockCheck(blockId, seconds) {
  const btn = document.getElementById(`check-${blockId}`);
  if (!btn || !(seconds > 0)) return;
  const until = Date.now() + seconds * 1000;
  clearInterval(btn._lock);
  const tick = () => {
    const rest = Math.ceil((until - Date.now()) / 1000);
    btn.disabled = rest > 0;
    btn.textContent = rest > 0 ? `Prüfen (${rest} s)` : 'Prüfen';
    if (rest <= 0) clearInterval(btn._lock);
  };
  btn._lock = setInterval(tick, 500);
  tick();
}
document.querySelectorAll('[data-warten]').forEach(btn => lockCheck(btn.id.replace('check-', ''), Number(btn.dataset.warten)));

function showGuessHint(blockId, text) {
  const box = document.getElementById(`raten-${blockId}`);
  if (!box) return;
  box.innerHTML = '';
  if (!text) return;
  const div = document.createElement('div');
  div.className = 'feedback raten';
  div.textContent = text;
  box.appendChild(div);
}

// --- Generic Submit ---
function submitAnswer(blockId, value) {
  fetch(ANSWER_URL, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({block_id: blockId, value: value})
  }).then(r => r.json()).then(data => {
    const fb = document.getElementById(`feedback-${blockId}`);
    if ('warten' in data) lockCheck(blockId, data.warten);
    if ('raten' in data) showGuessHint(blockId, data.raten);
    if (data.error) {
      fb.innerHTML = '';
      const div = document.createElement('div');
      div.className = 'feedback incorrect';
      div.textContent = data.error;
      fb.appendChild(div);
    } else if (data.is_correct === true) {
      fb.innerHTML = '<div class="feedback correct">✅ Richtig!</div>';
    } else if (data.is_correct === false) {
      fb.innerHTML = '<div class="feedback incorrect">❌ Leider falsch. Versuch es nochmal oder schaue dir den Hinweis an.</div>';
    } else {
      fb.innerHTML = window.OFFLINE_BUCH
        ? '<div class="feedback saved">💾 Auf diesem Gerät gemerkt – Freitext wird nicht automatisch geprüft.</div>'
        : '<div class="feedback saved">💾 Antwort gespeichert.</div>';
    }
    // Nicht neu laden: Andere Zeichenaufgaben koennen noch ungespeicherte Aenderungen enthalten.
  });
}

// --- Hints ---
const hintCounters = {};
function showHint(blockId, btn) {
  if (!hintCounters[blockId]) hintCounters[blockId] = 0;
  const idx = hintCounters[blockId];
  fetch(`${HINT_BASE_URL}/${blockId}/${idx}`)
    .then(r => r.json())
    .then(data => {
      if (data.hint) {
        const box = document.getElementById(`hint-${blockId}`);
        box.style.display = 'block';
        const p = document.createElement('p');
        p.className = 'hint-item';
        p.textContent = `💡 Hinweis ${idx + 1}: ${data.hint}`;
        box.appendChild(p);
        if (window.merkeVerweiseEinsetzen) window.merkeVerweiseEinsetzen(p);   // [[merke:…|…]] -> Knopf (merke.py)
        hintCounters[blockId]++;
        if (!data.has_more) {
          btn.disabled = true;
          btn.textContent = 'Keine weiteren Hinweise';
        }
      }
    });
}
