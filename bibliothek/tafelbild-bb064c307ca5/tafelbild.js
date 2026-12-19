/* --- Reiterleiste (TafelReiter): Titel nie gekuerzt; passen nicht alle Reiter hinein, scrollt die Leiste waagrecht
       (Wischen, Mausrad, Trackpad). Keine Pfeil-Knoepfe (sie kosteten Platz in der Kopfzeile): Solange auf einer Seite
       Reiter verdeckt sind, liegt dort ueber dem Rand der Leiste ein Hinweis (Verlauf und Plakette mit der Zahl der
       ganz oder teilweise verdeckten Reiter, "3 ›" rechts, "‹ 3" links). Er haengt am Scrollstand, nicht daran, was
       man sieht: Schliesst der letzte sichtbare Reiter genau buendig mit dem Rand ab und es gibt rechts noch Reiter,
       ist er trotzdem da - nie sind Reiter versteckt, ohne dass es angezeigt wird. Ein Tipp auf den Hinweis schiebt
       die Leiste um gut eine Breite weiter (wechselt nicht den Reiter).
       Wie die Leiste einem Wechsel folgt (art):
         'schritt' (Wischen, Pfeiltasten): um einen Reiter weiter, an Reiterkanten ausgerichtet;
         'mitte'   (Reiter antippen, Ziffern, Pos1/Ende, Plus, beim Oeffnen): der Reiter in die Mitte, so weit Anfang
                   und Ende der Leiste es erlauben.
       In beiden Faellen bleibt der aktive Reiter ganz sichtbar, auch nicht unter einem Hinweis.
       TafelReiter(leiste, {reiter, aktuell}):
         reiter()     die Reiter-Elemente in ihrer Reihenfolge (gemessen wird ihr Rechteck)
         aktuell()    Nummer des aktiven Reiters
       (blaettern und titel aelterer Wirte werden ignoriert.)
       -> {folgen(alt, art, sanft), ueberlauf(), messen()}; ueberlauf() nach Aenderungen an den Reitern, messen()
       nach Aenderungen am Platz (Schrift geladen ...). --- */
window.TafelReiter = function (leiste, optionen) {
  'use strict';
  const {reiter, aktuell} = optionen;
  const kopf = leiste.closest('.folien-kopf');
  const PFEIL = d => `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  function hinweis(r) {
    const h = document.createElement('div');
    h.className = 'reiter-mehr aus ' + (r < 0 ? 'reiter-mehr-links' : 'reiter-mehr-rechts');
    h.innerHTML = '<span class="reiter-mehr-zahl">' + (r < 0 ? PFEIL('M15 5l-7 7 7 7') + '<b></b>' : '<b></b>' + PFEIL('M9 5l7 7-7 7')) + '</span>';
    // Tipp: um die Breite der Leiste ohne die Hinweise weiter
    h.addEventListener('click', () => {
      const weit = Math.max(40, leiste.clientWidth - breite(links) - breite(rechts));
      leiste.scrollBy({left: r * weit, behavior: 'smooth'});
    });
    return h;
  }
  const breite = h => h.offsetWidth || 0;
  const links = hinweis(-1), rechts = hinweis(1);
  leiste.before(links); leiste.after(rechts);

  // Hinweise nach dem Scrollstand; Zahl: Reiter, die ganz oder teilweise jenseits des Rands oder unter dem Hinweis liegen
  function hinweiseSetzen() {
    if (!kopf) return;
    const max = leiste.scrollWidth - leiste.clientWidth, s = leiste.scrollLeft, lb = leiste.getBoundingClientRect();
    const alle = reiter();
    for (const [h, an, verdeckt] of [
      [links, s > 1, r => r.left < lb.left + breite(links) - 1],
      [rechts, s < max - 1, r => r.right > lb.right - breite(rechts) + 1]]) {
      const n = an ? Math.max(1, alle.filter(x => verdeckt(x.getBoundingClientRect())).length) : 0;
      h.classList.toggle('aus', !an);
      h.querySelector('b').textContent = n ? String(n) : '';
      h.title = n ? `${n} ${n === 1 ? 'weiterer Reiter' : 'weitere Reiter'} ${h === links ? 'links' : 'rechts'}` : '';
    }
  }
  const ueberlauf = () => hinweiseSetzen();
  // Ziel einer laufenden sanften Bewegung: schnell hintereinander gewechselt, zaehlt jeder Schritt
  let leisteZiel = null, leisteZeit = 0;
  function folgen(alt, art, sanft) {
    const alle = reiter(), n = aktuell();
    if (!alle[n] || leiste.clientWidth === 0) return;
    const lb = leiste.getBoundingClientRect(), cw = leiste.clientWidth;
    const basis = leisteZiel !== null && performance.now() - leisteZeit < 600 ? leisteZiel : leiste.scrollLeft;
    const kante = r => r.getBoundingClientRect().left - lb.left + leiste.scrollLeft;   // in Leisten-Koordinaten
    const max = leiste.scrollWidth - cw, r = alle[n], a = kante(r), w = r.offsetWidth;
    const zl = breite(links), zr = breite(rechts);
    let ziel;
    if (art === 'schritt' && alt !== n) {
      const kanten = alle.map(kante);
      ziel = n > alt ? Math.min(max, ...kanten.filter(k => k > basis + 1))
                     : Math.max(0, ...kanten.filter(k => k < basis - 1));
      if (!isFinite(ziel)) ziel = basis;
    } else ziel = art === 'schritt' ? basis : a + w / 2 - cw / 2;
    if (a < ziel) ziel = a;                                // aktiver Reiter ganz sichtbar ...
    if (a + w > ziel + cw) ziel = a + w - cw;
    if (ziel < max - 1 && a + w > ziel + cw - zr) ziel = a + w - cw + zr;   // ... und nicht unter einem Hinweis
    if (ziel > 1 && a < ziel + zl) ziel = a - zl;
    ziel = Math.round(Math.max(0, Math.min(max, ziel)));
    leisteZiel = ziel; leisteZeit = performance.now();
    if (Math.abs(ziel - leiste.scrollLeft) < 1) { hinweiseSetzen(); return; }
    leiste.scrollTo({left: ziel, behavior: sanft ? 'smooth' : 'auto'});
  }
  leiste.addEventListener('scroll', () => requestAnimationFrame(hinweiseSetzen), {passive: true});
  const messen = () => { ueberlauf(); folgen(aktuell(), 'schritt', false); };
  addEventListener('resize', messen);
  // erst im naechsten Frame (WebKit meldet sonst "ResizeObserver loop"); Reiter dazu oder weg: neu zaehlen
  let rahmen = 0;
  const spaeter = () => { cancelAnimationFrame(rahmen); rahmen = requestAnimationFrame(ueberlauf); };
  if (window.ResizeObserver) new ResizeObserver(spaeter).observe(leiste);
  if (window.MutationObserver) new MutationObserver(spaeter).observe(leiste, {childList: true});
  return {folgen, ueberlauf, messen};
};

/* ===== Interaktives Tafelbild: Folien, Vollbild, Laserpointer, Schritt fuer Schritt (tafelbild.py) =====
   Laeuft vor den Widget-Skripten des Lehrbuchs; die Simulationen selbst baut optimierung.js aus der Vorlage. */

/* --- Folien und Reiter. Der Plus-Knopf (zwischen Laser und Export) fuegt nach der aktuellen Folie eine leere
       karierte Folie "tmp 1", "tmp 2" ... ein (ein Zaehler fuers ganze Tafelbild), zeigt sie und schaltet den Stift
       an. Sie entsteht nur im Browser; wie die Stiftschrift merkt sie sich das Geraet (TafelSpeicher, unten), die
       Datei des Tafelbilds bleibt unveraendert. Darum haengt nichts an der Foliennummer: Stiftschrift gehoert zum
       Folien-Element, die Adresse (#folie-N) nennt immer eine echte Folie (auf einer tmp-Folie die echte davor). --- */
(function () {
  'use strict';
  const reiter = [...document.querySelectorAll('.folien-reiter [role=tab]')];
  const folien = [...document.querySelectorAll('.folie')];
  let aktuell = 0, tmpZahl = 0;

  // Textfolien: Schrift verkleinern, bis der Text ganz auf die Folie passt (nie groesser als die Grundgroesse)
  function einpassen(folie) {
    if (!folie || !folie.classList.contains('folie-text')) return;
    const block = folie.querySelector(':scope > .content-block');
    if (!block) return;
    let s = 1;
    block.style.setProperty('--skala', s);
    while (s > 0.4 && (block.scrollHeight > block.clientHeight + 1 || block.scrollWidth > block.clientWidth + 1)) {
      s -= 0.04;
      block.style.setProperty('--skala', s.toFixed(2));
    }
  }

  // Simulationen ohne Graph (Rucksack, Damen, Affen) auf die freie Flaeche vergroessern; sonst nur die Bedienteile
  const ENTWURF = {rucksack: 820, damen: 440, affen: 700};
  function zoomen(folie) {
    // Layoutbreite statt innerWidth: Safari (iPad) meldet beim Pinch-Zoom als innerWidth nur den sichtbaren Ausschnitt
    const breite = document.documentElement.clientWidth || innerWidth;
    document.documentElement.style.setProperty('--ui-zoom', Math.min(2, Math.max(1, breite / 1200)).toFixed(2));
    const root = folie && folie.querySelector('.optimierung.ohne-graph');
    if (!root) return;
    const feld = root.querySelector('.opt-feld');
    let inhalt = feld.querySelector(':scope > .zoom-inhalt');
    if (!inhalt) {
      if (!feld.childNodes.length) return;            // Widget noch nicht aufgebaut
      inhalt = document.createElement('div');
      inhalt.className = 'zoom-inhalt';
      inhalt.append(...feld.childNodes);
      feld.appendChild(inhalt);
    }
    inhalt.style.width = (ENTWURF[root.dataset.art] || 800) + 'px';
    inhalt.style.zoom = 1;
    const z = Math.min(feld.clientWidth / inhalt.offsetWidth, feld.clientHeight / inhalt.offsetHeight, 4);
    inhalt.style.zoom = Math.max(0.5, z * 0.96).toFixed(3);
  }

  /* Reiterleiste (tinte/reiter.js, TafelReiter): scrollt bei Ueberlauf, ein Hinweis am Rand zeigt verdeckte Reiter.
     Wie die Leiste dem Wechsel folgt, sagt art von zeige ('schritt' oder 'mitte'). */
  const leiste = document.querySelector('.folien-reiter');
  const reiterLeiste = leiste ? window.TafelReiter(leiste, {reiter: () => reiter, aktuell: () => aktuell})
    : {folgen() {}, ueberlauf() {}, messen() {}};
  const ueberlauf = reiterLeiste.ueberlauf;
  let geoeffnet = false;

  function zeige(n, art = 'mitte') {
    const alt = aktuell;
    aktuell = Math.max(0, Math.min(folien.length - 1, n));
    folien.forEach((f, i) => f.classList.toggle('aktiv', i === aktuell));
    // Video und Ton auf anderen Folien anhalten (an der Stelle, kein Zuruecksetzen), egal wie gewechselt wurde:
    // Wischen, Reiter, Tasten, Plus. Beim Zurueckkehren laeuft nichts von selbst weiter.
    folien.forEach((f, i) => { if (i !== aktuell) f.querySelectorAll('video, audio').forEach(v => { if (!v.paused) v.pause(); }); });
    reiter.forEach((r, i) => {
      r.setAttribute('aria-selected', String(i === aktuell));
      r.tabIndex = i === aktuell ? 0 : -1;
    });
    reiterLeiste.folgen(alt, art, geoeffnet);
    const echt = folien.slice(0, aktuell + 1).reverse().find(f => !f.classList.contains('folie-tmp'));
    if (echt) history.replaceState(null, '', '#' + echt.id);
    einpassen(folien[aktuell]);
    zoomen(folien[aktuell]);
    document.dispatchEvent(new CustomEvent('tafel-folie', {detail: aktuell}));
  }
  // Plus-Menue (tinte/plus.js): {format: 'quer' | 'hoch'} nach der aktuellen Folie, zeigen, Stift an. TafelSpeicher
  // stellt gemerkte tmp-Folien mit {nach: Folien-Element, nummer, zeigen: false, format} wieder her.
  // quer: Seiten (PDF-Export, Marken) so hoch wie der Folienbereich; hoch: A4 hoch ueber seine Breite (seitenHoehe).
  function einfuegen({nach: nachFolie, nummer, zeigen: zeigen_ = true, format = 'quer'} = {}) {
    const nach = nachFolie ? folien.indexOf(nachFolie) : aktuell;
    const n = nummer || tmpZahl + 1, name = 'tmp ' + n;
    tmpZahl = Math.max(tmpZahl, n);
    const f = document.createElement('section');
    f.className = 'folie folie-blatt folie-tmp' + (format === 'hoch' ? ' blatt-hoch' : ''); f.id = 'folie-tmp-' + n;
    f.setAttribute('role', 'tabpanel');
    f.innerHTML = '<div class="content-block blatt blatt-kariert" aria-label="Blatt zum Beschreiben mit dem Stift"></div>';
    const r = document.createElement('button');
    r.type = 'button'; r.setAttribute('role', 'tab'); r.setAttribute('aria-controls', f.id); r.title = name; r.textContent = name;
    r.addEventListener('click', () => zeige(reiter.indexOf(r)));
    folien[nach].after(f); reiter[nach].after(r);
    folien.splice(nach + 1, 0, f); reiter.splice(nach + 1, 0, r);
    reiter.forEach((x, i) => { x.dataset.folie = i; });
    if (nach < aktuell) aktuell++;                        // dieselbe Folie bleibt aktiv
    ueberlauf();
    if (!zeigen_) return f;
    zeige(nach + 1);
    if (window.TafelStift && !window.TafelStift.an()) window.TafelStift.schalten(true);   // Laser an: wechselt zum Stift
    return f;
  }
  /* Wirt-Vertrag fuer tinte/ (Stift, Laser, Blatt, Wischen, Handschrift; siehe tinte/README.md):
     basis(f): Rahmen der Striche der Folie f in Client-px {links, oben, breite, hoehe}; ein Punkt ist
       [(clientX - links) / breite, (clientY - oben) / hoehe], eine Strichbreite ist relativ zu breite. Hier der
       Folienbereich; auf Blaettern um den Scrollversatz nach oben verschoben, damit die Schrift mit dem Papier wandert
       (dieselben Koordinaten wie vor dem Vertrag: gemerkte Notizen bleiben gueltig). Blaetter im Hochformat: hoehe
       ist eine A4-Seite ueber die Breite (seitenHoehe), y zaehlt also in Seiten.
     cmBreite(f): so viele cm am Lineal ist der Rahmen breit: ein Kaestchen der Blatt-Folien = 1 cm, das Blatt ist quer
       36 Kaestchen breit, im Hochformat 26 (folien.css, wie myNotes); der Rahmen ist etwas breiter als das Blatt.
       Folien ohne Blatt: 36 ueber den Folienbereich.
     scroller(): die aktive Folie, wenn sie scrollt (Blatt), sonst null. */
  const bereich = document.querySelector('main.folien');
  // Hoehe einer Seite (PDF-Export, Marken der Seitenenden) in px: Blatt im Hochformat A4 hoch ueber die Breite des
  // Folienbereichs, sonst der Folienbereich. CSS bekommt sie als --seite-hoch (Hoehe der Hochformat-Blaetter).
  const HOCH = 297 / 210;
  const seitenHoehe = f => (f && f.classList.contains('blatt-hoch') ? bereich.clientWidth * HOCH : bereich.clientHeight);
  const seiteSetzen = () => bereich.style.setProperty('--seite-hoch', bereich.clientWidth * HOCH + 'px');
  seiteSetzen();
  // Rahmenhoehe = eine Seite: im Hochformat waechst sie mit der Breite wie Papier und Karos - die Schrift bleibt auf
  // ihrer Stelle, wenn sich nur die Hoehe des Fensters aendert (Vollbild); sonst der Folienbereich wie bisher.
  function basis(f) {
    const r = bereich.getBoundingClientRect(), blatt = f && f.classList.contains('folie-blatt');
    return {links: r.left, oben: r.top - (blatt ? f.scrollTop : 0), breite: bereich.clientWidth || 1, hoehe: seitenHoehe(f) || 1};
  }
  function cmBreite(f) {
    const n = f && f.classList.contains('blatt-hoch') ? 26 : 36;
    const bl = f && f.querySelector(':scope > .blatt'), b = bl ? bl.getBoundingClientRect().width : 0;
    return b > 0 ? n * (bereich.clientWidth || 1) / b : n;
  }
  const scroller = () => (folien[aktuell] && folien[aktuell].classList.contains('folie-blatt') ? folien[aktuell] : null);
  window.TafelFolien = {zeige, einfuegen, aktuell: () => aktuell, folie: () => folien[aktuell], anzahl: () => folien.length,
    folien: () => folien.slice(), titel: f => (reiter[folien.indexOf(f)] || {}).textContent,
    basis, cmBreite, scroller, seitenHoehe,
    // so viele Seitenhoehen ist die Folie hoch (Blatt: scrollt ueber mehrere; TafelStift.bildEinfuegen)
    laenge: f => (f && f.classList.contains('folie-blatt') ? Math.max(1, f.scrollHeight / (seitenHoehe(f) || 1)) : 1)};

  reiter.forEach(r => r.addEventListener('click', () => zeige(reiter.indexOf(r))));
  addEventListener('resize', () => { seiteSetzen(); einpassen(folien[aktuell]); zoomen(folien[aktuell]); });
  // Reiterleiste neu messen, wenn sich ihr Platz aendert (Home-Knopf der Web-App, Stift an/aus, Schrift geladen)
  const neuMessen = reiterLeiste.messen;
  addEventListener('load', () => { zoomen(folien[aktuell]); neuMessen(); });   // erst dann haben die Widgets ihr Spielfeld gebaut
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { einpassen(folien[aktuell]); neuMessen(); });

  function vollbild() {
    const el = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const f = el.requestFullscreen || el.webkitRequestFullscreen;
      if (f) f.call(el);
    }
  }
  const vollbildKnopf = document.querySelector('.folien-vollbild');
  vollbildKnopf.addEventListener('click', vollbild);
  // Vom Home-Bildschirm des iPads gestartet: schon randlos, der Vollbild-Knopf wird nicht gebraucht.
  // (Safari beendet das echte Vollbild bei schnellem Wischen selbst - das kann keine Seite verhindern.)
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) vollbildKnopf.hidden = true;

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); zeige(aktuell + 1, 'schritt'); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); zeige(aktuell - 1, 'schritt'); }
    else if (e.key === 'Home') { e.preventDefault(); zeige(0); }
    else if (e.key === 'End') { e.preventDefault(); zeige(folien.length - 1); }
    else if (e.key === 'f' || e.key === 'F') { vollbild(); }
    else if (/^[1-9]$/.test(e.key)) { zeige(Number(e.key) - 1); }
  });

  const m = location.hash.match(/folie-(\d+)/);
  window.TafelFolien.adresse = m ? 'folie-' + m[1] : null;   // Folie aus der Adresse beim Oeffnen (fuer TafelSpeicher)
  ueberlauf();
  zeige(m ? Number(m[1]) - 1 : 0);
  geoeffnet = true;                                     // ab jetzt folgt die Reiterleiste sanft
}());

/* --- Beschreibung neben der Simulation ein- und ausblenden --- */
document.querySelectorAll('[data-action="beschreibung"]').forEach(knopf => {
  'use strict';
  const text = document.getElementById(knopf.getAttribute('aria-controls'));
  const setzen = sichtbar => {
    text.hidden = !sichtbar;
    knopf.setAttribute('aria-expanded', String(sichtbar));
    knopf.textContent = sichtbar ? 'Beschreibung ausblenden' : 'Beschreibung einblenden';
  };
  setzen(!text.hidden);
  knopf.addEventListener('click', () => setzen(text.hidden));
});

/* --- Algorithmus Schritt fuer Schritt. Nimmt Kanten ueber dieselben Klicks auf wie die Klasse, damit Anzeige
       ("Gesamtlaenge") und Pruefen stimmen. Bisher: Kruskal (Spannbaum). --- */
(function () {
  'use strict';
  const ALGORITHMEN = {
    kruskal(graph) {
      // Kanten nach Laenge, bei gleicher Laenge in der Reihenfolge der Liste (wie optimierung.musterloesung)
      const reihe = graph.kanten.map((k, i) => ({a: k[0], b: k[1], w: k[2], i}))
        .sort((x, y) => x.w - y.w || x.i - y.i);
      const eltern = {};
      graph.knoten.forEach(k => { eltern[k.id] = k.id; });
      const wurzel = x => { while (eltern[x] !== x) x = eltern[x]; return x; };
      let n = 0, genommen = 0, summe = 0;
      return () => {
        const k = reihe[n++];
        const name = `${k.a}–${k.b} (${k.w})`;
        const ra = wurzel(k.a), rb = wurzel(k.b);
        if (ra === rb) {
          return {kante: k.i, nehmen: false, text: `Schritt ${n}: ${name} würde einen Kreis schließen → weglassen.`};
        }
        eltern[ra] = rb; genommen++; summe += k.w;
        const fertig = genommen === graph.knoten.length - 1;
        return {kante: k.i, nehmen: true, fertig, text: `Schritt ${n}: ${name} schließt keinen Kreis → nehmen.`
          + (fertig ? ` Alle Knoten sind verbunden – fertig! Gesamtlänge ${summe}.` : '')};
      };
    },
  };

  document.querySelectorAll('[data-action="schritt"]').forEach(knopf => {
    const root = knopf.closest('.optimierung');
    const svg = root.querySelector('.opt-figur svg');
    const meldung = root.querySelector('.schritt-meldung');
    const graph = JSON.parse(root.querySelector('.opt-konfig').textContent).graph;
    const algo = ALGORITHMEN[knopf.dataset.algorithmus];
    const beschriftung = knopf.textContent;
    let naechster = null;

    const els = i => svg.querySelectorAll(`.gsvg-kante[data-kante="${i}"], .gsvg-gewicht[data-kante="${i}"]`);

    function anfang() {
      naechster = null;
      svg.querySelectorAll('.schritt-aktuell, .schritt-verworfen')
        .forEach(e => e.classList.remove('schritt-aktuell', 'schritt-verworfen'));
      meldung.textContent = ''; meldung.className = 'schritt-meldung';
      knopf.disabled = false; knopf.textContent = beschriftung;
    }

    knopf.addEventListener('click', () => {
      if (!naechster) {                                   // erster Schritt: leeres Netz
        root.querySelector('[data-action="neu"]').click();
        naechster = algo(graph);
      }
      svg.querySelectorAll('.schritt-aktuell').forEach(e => e.classList.remove('schritt-aktuell'));
      const s = naechster();
      els(s.kante).forEach(e => e.classList.add('schritt-aktuell'));
      if (s.nehmen) {
        const kante = svg.querySelector(`.gsvg-kante[data-kante="${s.kante}"]`);
        if (!kante.classList.contains('opt-gewaehlt')) {
          svg.querySelector(`.gsvg-treffer[data-kante="${s.kante}"]`).dispatchEvent(new MouseEvent('click', {bubbles: true}));
        }
      } else {
        els(s.kante).forEach(e => e.classList.add('schritt-verworfen'));
      }
      meldung.textContent = s.text;
      meldung.className = 'schritt-meldung ' + (s.fertig ? 'fertig' : s.nehmen ? 'ja' : 'nein');
      if (s.fertig) { knopf.disabled = true; knopf.textContent = '✓ fertig'; }
    });

    // "Neu beginnen" von Hand setzt auch den Ablauf zurueck (der Klick aus dem ersten Schritt nicht)
    root.querySelector('[data-action="neu"]').addEventListener('click', e => { if (e.isTrusted) anfang(); });
    anfang();
  });
}());

/* --- Laserpointer wie in Goodnotes: roter Punkt folgt Maus/Stift, beim Ziehen eine leuchtende Spur. Mehrere
       Striche kurz nacheinander bleiben zusammen stehen und verblassen erst gemeinsam. Eine durchsichtige Flaeche
       liegt ueber der ganzen Seite samt Kopfzeile (nur Laser-, Stift-, Plus- und Export-Knopf liegen darueber); ein
       kurzer Tipp auf etwas Anklickbares darunter (Reiter, Knopf, Link, ...) klickt es trotzdem an (link.js). --- */
(function () {
  'use strict';
  const knopf = document.querySelector('.folien-laser');
  const flaeche = document.querySelector('.laser-flaeche');
  const ctx = flaeche.getContext('2d');
  const HALTEN = 500, VERBLASSEN = 700;          // ms nach dem letzten Absetzen: erst stehen lassen, dann ausblenden
  let an = false, punkt = null, striche = [], strich = null, laeuft = false, letztesEnde = 0;

  // Pinch-Zoom (iPad): Spur und Punkt behalten auf dem Bildschirm ihre Groesse (k = 1 / Zoom), die Flaeche wird
  // schaerfer gezeichnet (hoechstens ~12 Mio. Pixel).
  const vv = window.visualViewport;
  const zoom = () => (vv && vv.scale > 1 ? vv.scale : 1);
  // Zeichenkoordinaten = CSS-Groesse der Flaeche (W x H), nie innerWidth/innerHeight: Safari auf dem iPad meldet
  // beim Pinch-Zoom dort nur den sichtbaren Ausschnitt - die Flaeche war dann gestreckt, die Spur versetzt und zu dick.
  let k = 1, W = 1, H = 1;
  function groesse() {
    W = flaeche.clientWidth || document.documentElement.clientWidth || 1;
    H = flaeche.clientHeight || document.documentElement.clientHeight || 1;
    const r = Math.min((window.devicePixelRatio || 1) * zoom(), Math.max(1, Math.sqrt(12e6 / (W * H))));
    flaeche.width = Math.round(W * r); flaeche.height = Math.round(H * r);
    ctx.setTransform(r, 0, 0, r, 0, 0);
    k = 1 / zoom();
  }
  if (vv) vv.addEventListener('resize', () => { if (an) { groesse(); starten(); } });

  // iPad (iPadOS meldet sich als Mac, verraet sich aber durch den Touchscreen): Safari beendet das Vollbild bei
  // schnellen Wischgesten selbst. Darum den Vollbildmodus beim Einschalten des Lasers vorher verlassen und beim
  // Ausschalten wiederherstellen - der Knopfdruck ist die Nutzergeste, die requestFullscreen braucht.
  const IPAD = /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let vollbildVorher = false;

  // Direkt zwischen Laser und Stift umschalten: Der Stift-Knopf liegt (wie der Laser-Knopf) ueber der Laser-Flaeche.
  // Beim Wechsel gibt das eine Werkzeug sein "Vollbild vorher" ans andere weiter, statt es zwischendurch
  // wiederherzustellen (iPad).
  function schalten(neu, uebergabe) {
    if (neu === an) return false;
    const erbe = neu && window.TafelStift && window.TafelStift.an() ? window.TafelStift.schalten(false, true) : false;
    let vorher = false;
    if (IPAD) {
      if (neu) {
        const voll = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        vollbildVorher = voll || erbe;
        if (voll) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else if (uebergabe) { vorher = vollbildVorher; vollbildVorher = false; }
      else if (vollbildVorher) {
        vollbildVorher = false;
        const el = document.documentElement, rf = el.requestFullscreen || el.webkitRequestFullscreen;
        if (rf) { const p = rf.call(el); if (p && p.catch) p.catch(() => {}); }
      }
    }
    an = neu;                                 // Laser und Stift nie gleichzeitig (siehe oben)
    flaeche.hidden = !an;
    knopf.setAttribute('aria-pressed', String(an));
    document.body.classList.toggle('laser-an', an);
    punkt = null; striche = []; strich = null; klick = null;
    if (an) { groesse(); starten(); }
    return vorher;
  }
  window.TafelLaser = {schalten, an: () => an, striche: () => striche.length, zeichnen: () => malen(performance.now())};

  function starten() { if (!laeuft) { laeuft = true; requestAnimationFrame(malen); } }

  function linie(pkte, alpha) {
    if (pkte.length < 2 || alpha <= 0) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pkte[0].x, pkte[0].y);
    for (let i = 1; i < pkte.length - 1; i++) {
      const mx = (pkte[i].x + pkte[i + 1].x) / 2, my = (pkte[i].y + pkte[i + 1].y) / 2;
      ctx.quadraticCurveTo(pkte[i].x, pkte[i].y, mx, my);
    }
    const l = pkte[pkte.length - 1]; ctx.lineTo(l.x, l.y);
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(255, 40, 40, .9)'; ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(255, 60, 60, .55)'; ctx.lineWidth = 12 * k; ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffe4e4'; ctx.lineWidth = 3.5 * k; ctx.stroke();
    ctx.restore();
  }

  function malen(jetzt) {
    ctx.clearRect(0, 0, W, H);
    const alpha = strich ? 1 : Math.min(1, 1 - (jetzt - letztesEnde - HALTEN) / VERBLASSEN);
    if (alpha <= 0) striche = [];
    striche.forEach(s => {
      if (!s.blatt) { linie(s.pkte, alpha); return; }
      // Spur auf einem Blatt: liegt in Inhaltskoordinaten, wandert beim Scrollen mit und wird auf die Folie
      // beschnitten (nach oben herausgescrollt verschwindet sie unter der Kopfzeile, statt darueber zu liegen)
      const st = s.blatt.scrollTop, r = flaeche.getBoundingClientRect(), b = s.blatt.getBoundingClientRect();
      const fx = W / (r.width || 1), fy = H / (r.height || 1);
      ctx.save();
      ctx.beginPath(); ctx.rect((b.left - r.left) * fx, (b.top - r.top) * fy, b.width * fx, b.height * fy); ctx.clip();
      linie(s.pkte.map(p => ({x: p.x, y: p.y - st * fy})), alpha);
      ctx.restore();
    });
    if (punkt) {
      ctx.save();
      ctx.shadowColor = 'rgba(255, 30, 30, 1)'; ctx.shadowBlur = 22;
      ctx.fillStyle = 'rgba(255, 50, 50, .85)';
      ctx.beginPath(); ctx.arc(punkt.x, punkt.y, 9 * k, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff5f5';
      ctx.beginPath(); ctx.arc(punkt.x, punkt.y, 3.5 * k, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (an && (punkt || striche.length)) requestAnimationFrame(malen); else laeuft = false;
  }

  const pos = e => {                         // relativ zur Flaeche, umgerechnet auf ihre Zeichenkoordinaten
    const r = flaeche.getBoundingClientRect();
    return {x: (e.clientX - r.left) * W / (r.width || 1), y: (e.clientY - r.top) * H / (r.height || 1)};
  };
  // Beginnt die Spur auf einem scrollbaren Blatt, gehoert sie zum Inhalt: Punkte mit Scrollversatz speichern
  const blattUnter = e => {
    const f = window.TafelBlatt && window.TafelBlatt.aktiv();
    if (!f) return null;
    const b = f.getBoundingClientRect();
    return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom ? f : null;
  };
  const inhalt = (p, blatt) => (blatt ? {x: p.x, y: p.y + blatt.scrollTop * H / (flaeche.getBoundingClientRect().height || H)} : p);
  // Wie in Goodnotes: Nur Apple Pencil (pointerType "pen") und Maus zeigen. Finger zeigen nie, sie navigieren:
  // ein oder zwei Finger verschieben, zwei Finger zoomen (touch-action: pan-x pan-y pinch-zoom, siehe CSS).
  const zeigt = e => e.pointerType !== 'touch';
  let stiftUnten = false;                                  // Pencil liegt auf (fuer Browser ohne Touch.touchType)
  // Aufgesetzt auf etwas Anklickbarem (link.js; Finger erledigt link.js selbst): bleibt es ein Tipp, klickt das
  // Abheben es an, statt eine Spur zu hinterlassen
  let klick = null;                                        // pointerdown auf Anklickbarem, bis der Zeiger sich bewegt
  flaeche.addEventListener('pointerdown', e => {
    if (!zeigt(e)) return;                                 // Finger: Browser verschiebt/zoomt
    e.preventDefault();
    if (e.pointerType === 'pen') stiftUnten = true;
    flaeche.setPointerCapture(e.pointerId);
    klick = e.button === 0 && window.TafelLink && TafelLink.unter(e.clientX, e.clientY, false) ? e : null;
    punkt = pos(e); const blatt = blattUnter(e);
    strich = {pkte: [inhalt(punkt, blatt)], blatt}; striche.push(strich); starten();
  });
  flaeche.addEventListener('pointermove', e => {
    if (!zeigt(e)) return;
    if (klick && klick.pointerId === e.pointerId && !TafelLink.getippt(klick, e)) klick = null;
    const liste = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (strich) (liste.length ? liste : [e]).forEach(c => strich.pkte.push(inhalt(pos(c), strich.blatt)));
    punkt = pos(e); starten();
  });
  function absetzen(e) {
    if (!zeigt(e)) return;
    if (e.pointerType === 'pen') stiftUnten = false;
    const k = klick && klick.pointerId === e.pointerId && e.type === 'pointerup' && TafelLink.getippt(klick, e)
      && TafelLink.unter(e.clientX, e.clientY, false);
    klick = null;
    if (k) { striche = striche.filter(s => s !== strich); TafelLink.klicken(k, e.clientX, e.clientY); }
    if (strich) { letztesEnde = performance.now(); strich = null; }
    if (e.pointerType !== 'mouse') punkt = null;   // Pencil: Punkt verschwindet beim Absetzen
    starten();
  }
  flaeche.addEventListener('pointerup', absetzen);
  flaeche.addEventListener('pointercancel', absetzen);
  flaeche.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !strich) punkt = null; });
  flaeche.addEventListener('contextmenu', e => e.preventDefault());
  // Der Pencil loest nie eine Geste aus (Safari meldet ihn als Touch mit touchType "stylus"); Finger schon.
  const mitStift = e => stiftUnten || [...e.changedTouches].some(t => t.touchType === 'stylus');
  flaeche.addEventListener('touchstart', e => { if (e.cancelable && mitStift(e)) e.preventDefault(); }, {passive: false});
  flaeche.addEventListener('touchmove', e => { if (e.cancelable && mitStift(e)) e.preventDefault(); }, {passive: false});

  knopf.addEventListener('click', () => schalten(!an));
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;   // Tippen in Feldern (SQL!)
    if (e.key === 'l' || e.key === 'L') schalten(!an);
    else if (e.key === 'Escape' && an) schalten(false);
  });
  addEventListener('resize', () => { if (an) groesse(); });
}());

/* --- Stift wie in Goodnotes: auf die Folien schreiben. Eine Eingabeflaeche liegt ueber dem Folienbereich (Reiter
       und Werkzeuge bleiben bedienbar), gemalt wird auf eigenen Flaechen im Streifen (siehe streifenSetzen: auf
       scrollenden Seiten scrollen sie mit); solange der Stift an ist, faengt sie alles ab, nur ein kurzer Tipp auf etwas
       Anklickbares darunter (Knopf, Link, Feld, Knoten einer Simulation ...) klickt es an (link.js). Was geschrieben wurde,
       bleibt je Folie stehen (auch beim Folienwechsel und mit Stift aus), bis es geloescht wird. Koordinaten relativ
       zum Rahmen der Folie (TafelFolien.basis, siehe rahmen()), damit die Schrift beim Vollbild/Groessenwechsel
       mitwandert. Jede fertige Aenderung meldet das Ereignis "tafel-schrift"; der Wirt merkt sich die Schrift dann
       (Tafelbild: TafelSpeicher). --- */
(function () {
  'use strict';
  const FARBEN = [['Schwarz', '#1b1f24'], ['Weiß', '#ffffff'], ['Blau', '#2563eb'], ['Rot', '#dc2626'],
    ['Grün', '#16a34a'], ['Orange', '#f97316'], ['Lila', '#9333ea'], ['Braun', '#8b4513'], ['Gelb', '#facc15']];
  const knopf = document.querySelector('.folien-stift');
  const palette = document.querySelector('.stift-palette');
  const bereich = document.querySelector('main.folien');
  if (!knopf || !palette || !bereich) return;
  // Eingabe: faengt bei Stift an Pencil, Maus und Finger ab (Klassen fuer den Zeiger), malt selbst nichts
  const flaeche = document.createElement('canvas');
  flaeche.className = 'stift-flaeche';
  flaeche.width = flaeche.height = 1;
  // Schrift (Stift, Lasso, Radierer-Kreis): eine Ebene im Streifen wie Textmarker, Bilder und Lineal
  const schriftFlaeche = document.createElement('canvas');
  schriftFlaeche.className = 'schrift-flaeche tinte-ebene';
  const ctx = schriftFlaeche.getContext('2d');
  // Textmarker: eigene Flaeche unter der Schrift, mit mix-blend-mode: multiply ueber der Folie. Text unter der Markierung
  // bleibt schwarz und lesbar. Jede Farbe malt (aufgehellt, MARKER_DECKUNG) deckend auf ihre eigene unsichtbare Ebene,
  // darum deckt sich gleiche Farbe nicht ab (zwei gelbe Striche bleiben an der Kreuzung gelb). Die sichtbare Flaeche ist
  // das Produkt (multiply) aller Ebenen: Verschiedene Farben mischen sich wie echte Textmarker (Gelb ueber Blau gruenlich,
  // Orange ueber Gelb kraeftiger, Schwarz ueber Gelb dunkler).
  // Fluessig auf dem iPad: Waehrend eines Strichs wird nur das kleine Rechteck um das neue Stueck neu gemischt (mischen).
  // Bisher schiefgegangen: ein Puffer je Farbe, bei jeder Bewegung ueber die ganze Flaeche gemischt (extrem langsam bis
  // Absturz); 'darken' (je Kanal das Minimum) mischte nur manche Farben (Orange deckte Gelb, Schwarz deckte alles); je
  // Farbe eine sichtbare Flaeche mit CSS-multiply (der Browser mischt jedes Bild alle Ebenen: deutlich weniger Bilder/s).
  // Alle Markerflaechen haben die halbe Aufloesung (breite, weiche Striche brauchen keine Retina-Schaerfe; 1/4 Speicher).
  const markerFlaeche = document.createElement('canvas');
  markerFlaeche.className = 'marker-flaeche tinte-ebene';
  const mctx = markerFlaeche.getContext('2d');
  /* Bilder (myNotes: Knopf "Bild einfügen", app/js/bilder.js): Ein Bild ist ein Eintrag in der Strichliste
     {bild: id, breite: 0, pkte: [[x0, y0], [x1, y1]]} (Ecke oben links und unten rechts, relativ wie Striche). So gelten
     Rueckgaengig, Lasso (auswaehlen, verschieben, ausschneiden, duplizieren, loeschen) und Speichern fuer Bilder wie fuer
     Striche; Radierer, Farbe, Dicke und Handschrift lassen sie aus. Die Pixel liefert der Wirt: TafelFolien.bild(id) ->
     Bild (CanvasImageSource) oder null (noch nicht geladen: graue Flaeche, der Wirt ruft TafelStift.malen()).
     Gezeichnet auf einer eigenen Flaeche unter Textmarker und Schrift; sie hat nur Pixel, solange die Folie Bilder hat. */
  const bildFlaeche = document.createElement('canvas');
  bildFlaeche.className = 'bild-flaeche tinte-ebene';
  const bctx = bildFlaeche.getContext('2d');
  let br = 1;                                // Aufloesung der Bildflaeche (wie die Schrift, siehe groesse)
  // Lineal (siehe linealMalen): eigene Flaeche ueber dem Textmarker, unter der Schrift (Linien am Lineal liegen darueber)
  const linealFlaeche = document.createElement('canvas');
  linealFlaeche.className = 'lineal-flaeche tinte-ebene';
  const lctx = linealFlaeche.getContext('2d');
  // Der laufende Strich, wenn er sich nicht Stueck fuer Stueck malen laesst (siehe liveMalen): eine kleine Flaeche ueber
  // der Schrift, nur so gross wie der Strich (0 x 0, solange keiner darauf steht)
  const liveFlaeche = document.createElement('canvas');
  liveFlaeche.className = 'live-flaeche tinte-ebene';
  liveFlaeche.width = liveFlaeche.height = 0;
  const lvctx = liveFlaeche.getContext('2d');
  // Reihenfolge = Stapel bei gleichem z-index (Lineal unter der Schrift); die Eingabe liegt immer im Folienbereich
  const EBENEN = [bildFlaeche, markerFlaeche, linealFlaeche, schriftFlaeche, liveFlaeche];
  // Radierer-Kreis (siehe kreisSetzen): ein Element ueber dem Folienbereich, das nur verschoben wird
  const kreis = document.createElement('div');
  kreis.className = 'radierer-kreis';
  kreis.hidden = true;
  bereich.append(...EBENEN, flaeche, kreis);
  const markerEbenen = new Map();            // Farbe -> 2d-Kontext ihrer unsichtbaren Ebene (nur Farben auf der Folie)
  let mr = 1;                                // Aufloesung der Markerflaechen (siehe groesse)
  const markerGroesse = c => {
    c.canvas.width = Math.round(BW * mr); c.canvas.height = Math.round(BH * mr);
    c.setTransform(mr, 0, 0, mr, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round';
  };
  function markerCtx(farbe) {
    let c = markerEbenen.get(farbe);
    if (!c) { c = document.createElement('canvas').getContext('2d'); markerEbenen.set(farbe, c); markerGroesse(c); }
    return c;
  }
  // Sichtbare Markerflaeche im Rechteck (Pixel der Markerflaechen; ohne Angabe ganz) neu aus den Ebenen mischen
  function mischen(x = 0, y = 0, w = markerFlaeche.width, h = markerFlaeche.height) {
    if (w <= 0 || h <= 0) return;
    mctx.save(); mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(x, y, w, h);
    mctx.globalCompositeOperation = 'multiply';
    markerEbenen.forEach(c => mctx.drawImage(c.canvas, x, y, w, h, x, y, w, h));
    mctx.restore();
  }
  const MARKER_DECKUNG = .5;
  const markerFarbe = hex => {
    const n = parseInt(hex.slice(1), 16), k = [n >> 16, (n >> 8) & 255, n & 255];
    return `rgb(${k.map(c => Math.round(255 - MARKER_DECKUNG * (255 - c))).join(',')})`;
  };
  // Dicken: Stift = Linienbreite, Radierer = Radius, Marker = Linienbreite (= Durchmesser des Radierers),
  // jeweils in Einheiten: LINEAL_CM (50) je cm am Lineal, ein cm ist ein Kaestchen (quer 36, hoch 26 ueber das Blatt
  // bzw. die Seite): die Dicken wachsen mit den Kaestchen
  const DICKEN = {stift: [3, 5, 9], radierer: [8, 18, 36], marker: [16, 36, 72]};
  const dicke = {stift: 1, radierer: 1, marker: 1};   // gewaehlte Stufe je Werkzeug (0 duenn, 1 mittel, 2 dick)
  let an = false, farbe = FARBEN[0][1], werkzeug = 'stift', strich = null, zeiger = null;
  let wartet = null;                         // Stift auf Anklickbarem aufgesetzt (siehe pointerdown)
  let W = 1, H = 1;                          // Groesse des Folienbereichs (px); Punkte in "px der Flaeche" beziehen sich darauf
  let BW = 1, BH = 1, ST = 0, zr = 1;        // Streifen: Breite, Hoehe, oben (px im Inhalt des Blatts), Aufloesung
  let lasso = null;                          // {pfad: [[x, y] relativ], auswahl: Striche (null = wird noch gezogen), laenge}
  let protokoll = null;                      // Diagnose des Lassos, das gerade gezogen wird (nur mit ?stift-diagnose)
  // Folien-Element -> Liste von Strichen {farbe, breite, pkte: [[x, y] relativ]}. Am Element, nicht an der Nummer:
  // eine eingefuegte tmp-Folie verschiebt die Nummern der Folien dahinter.
  const seiten = new Map(), folie = () => window.TafelFolien.folie();
  const striche = () => seiten.get(folie()) || setzen([]);
  const setzen = liste => { seiten.set(folie(), liste); return liste; };
  // Rueckgaengig/Wiederholen je Folie: Stapel von Zustaenden (Listen von Strichen). Ein Zustand im Stapel ist nie die
  // gerade bemalte Liste, darum reicht eine flache Kopie (Striche selbst werden nach dem Absetzen nicht mehr veraendert).
  const verlaeufe = new Map();
  const geaendert = () => document.dispatchEvent(new Event('tafel-schrift'));   // fuer TafelSpeicher
  const verlauf = () => verlaeufe.get(folie()) || (verlaeufe.set(folie(), {zurueck: [], vor: []}), verlaeufe.get(folie()));
  function merken(vorher) { const v = verlauf(); v.zurueck.push(vorher); v.vor = []; verlaufKnoepfe(); }
  function blaettern(von, nach) {             // rueckgaengig: von = zurueck, nach = vor; wiederholen umgekehrt
    const v = verlauf();
    if (!v[von].length) return false;
    v[nach].push(striche());
    setzen(v[von].pop());
    strich = null; lasso = null; gerade = null; linie = null; ruhig(); malen(); verlaufKnoepfe();   // Auswahl gehoert zum alten Zustand: weg
    geaendert();
    return true;
  }
  const rueckgaengig = () => blaettern('zurueck', 'vor'), wiederholen = () => blaettern('vor', 'zurueck');
  function verlaufKnoepfe() {
    const v = verlauf();
    palette.querySelector('[data-werkzeug="zurueck"]').disabled = !v.zurueck.length;
    palette.querySelector('[data-werkzeug="vor"]').disabled = !v.vor.length;
  }

  FARBEN.forEach(([name, wert]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'stift-farbe'; b.title = name; b.setAttribute('aria-label', name);
    b.style.setProperty('--farbe', wert); b.dataset.farbe = wert;
    palette.appendChild(b);
  });
  palette.insertAdjacentHTML('beforeend', '<hr>' + ['dünn', 'mittel', 'dick'].map((name, i) =>
    `<button type="button" class="stift-dicke" data-dicke="${i}" title="${name}" aria-label="${name}">` +
    `<span style="--d:${[5, 9, 15][i]}px"></span></button>`).join(''));
  palette.insertAdjacentHTML('beforeend',
    '<hr><button type="button" class="stift-werkzeug" data-werkzeug="stift" title="Stift: normal schreiben (zurück vom Textmarker oder Radierer)" aria-label="Stift">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M16.5 3.5l4 4L8 20l-5 1 1-5z"/><path d="M14 6l4 4"/></g></svg></button>' +
    '<button type="button" class="stift-werkzeug" data-werkzeug="marker" title="Textmarker (M): durchscheinend, Farben mischen sich" aria-label="Textmarker">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">' +
    '<path d="m9 15 7.5-7.5a2.1 2.1 0 0 1 3 3L12 18z"/><path d="m9 15-2.5 2.5 3 3L12 18"/><path d="M3 21h4.5" stroke-linecap="round"/></g></svg></button>' +
    '<button type="button" class="stift-werkzeug" data-werkzeug="radierer" title="Radierer: Striche wegwischen" aria-label="Radierer">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">' +
    '<path d="M3.5 15.5 13 6l6 6-8 8H8z"/><path d="M8.5 10.5l6 6"/><path d="M11 20h9"/></g></svg></button>' +
    '<button type="button" class="stift-werkzeug" data-werkzeug="lasso" title="Lasso: Schrift einkreisen und verschieben" aria-label="Lasso">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
    '<path d="M8.6 15.4C5.6 14.6 3.5 12.6 3.5 10.2 3.5 7 7.3 4.5 12 4.5s8.5 2.5 8.5 5.7-3.8 5.7-8.5 5.7" stroke-dasharray="2.2 2.6"/>' +
    '<path d="M8.6 15.4c-1.3.9-1.2 2.6.2 3.2s1.4 2 .3 2.9"/></g></svg></button>' +
    '<button type="button" class="stift-werkzeug" data-werkzeug="lineal" title="Lineal: ein Finger verschiebt, zwei Finger drehen; der Stift zieht an der Kante gerade Linien" aria-label="Lineal">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M2.8 15.6 15.6 2.8l5.6 5.6L8.4 21.2z"/><path d="M6.3 12.1l2 2M9.1 9.3l1.3 1.3M11.9 6.5l2 2M14.7 3.7l1.3 1.3"/></g></svg></button>' +
    '<button type="button" class="stift-werkzeug" data-werkzeug="loeschen" title="Alles auf dieser Folie löschen" aria-label="Folie leeren">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
    '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></g></svg></button>' +
    '<hr><button type="button" class="stift-werkzeug" data-werkzeug="zurueck" title="Rückgängig (Strg+Z)" aria-label="Rückgängig">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></g></svg></button>' +
    '<button type="button" class="stift-werkzeug" data-werkzeug="vor" title="Wiederholen (Strg+Umschalt+Z)" aria-label="Wiederholen">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></g></svg></button>');

  function waehlen(w) {                     // Radierer/Marker/Lasso umschalten; erneut gedrueckt = zurueck zum Stift
    werkzeug = w === 'stift' || werkzeug === w ? 'stift' : w;
    if (werkzeug === 'marker' && farbe === '#ffffff') farbe = '#facc15';
    if (werkzeug !== 'lasso') abwaehlen();
    markieren();
  }
  function markieren() {
    const ohneFarbe = werkzeug === 'radierer' || werkzeug === 'lasso';
    palette.querySelectorAll('.stift-farbe').forEach(b => {
      b.setAttribute('aria-pressed', String(!ohneFarbe && b.dataset.farbe === farbe));
      b.disabled = werkzeug === 'marker' && b.dataset.farbe === '#ffffff';   // weisser Marker waere unsichtbar
    });
    ['stift', 'radierer', 'marker', 'lasso'].forEach(w =>
      palette.querySelector(`[data-werkzeug="${w}"]`).setAttribute('aria-pressed', String(werkzeug === w)));
    palette.querySelector('[data-werkzeug="lineal"]').setAttribute('aria-pressed', String(Boolean(lineal() && lineal().an)));
    palette.querySelectorAll('.stift-dicke').forEach(b => {
      b.disabled = werkzeug === 'lasso';      // das Lasso hat keine Dicke
      b.setAttribute('aria-pressed', String(Number(b.dataset.dicke) === dicke[werkzeug]));
      b.classList.toggle('radierer', werkzeug === 'radierer');
      b.classList.toggle('marker', werkzeug === 'marker');
      b.style.setProperty('--farbe', werkzeug === 'radierer' ? 'transparent' : werkzeug === 'marker' ? markerFarbe(farbe) : farbe);
      b.title = ['dünn', 'mittel', 'dick'][b.dataset.dicke] + ({radierer: ' (Radierer)', marker: ' (Textmarker)'}[werkzeug] || ' (Stift)');
    });
    knopf.style.setProperty('--farbe', farbe);
    flaeche.classList.toggle('radiert', werkzeug === 'radierer');
    flaeche.classList.toggle('lasso', werkzeug === 'lasso');
    kreisSetzen();                            // anderes Werkzeug: weg; andere Dicke: andere Groesse
  }
  palette.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.farbe) {                    // Farbe waehlen = schreiben wollen; Marker bleibt Marker
      farbe = b.dataset.farbe;
      if (werkzeug === 'radierer' || werkzeug === 'lasso') { werkzeug = 'stift'; abwaehlen(); }
    }
    else if (b.dataset.dicke) dicke[werkzeug] = Number(b.dataset.dicke);   // gilt fuer das gerade gewaehlte Werkzeug
    else if (['stift', 'radierer', 'marker', 'lasso'].includes(b.dataset.werkzeug)) waehlen(b.dataset.werkzeug);
    else if (b.dataset.werkzeug === 'lineal') linealSchalten();   // Umschalter, kein Werkzeug: Stift/Marker/... bleiben
    else if (b.dataset.werkzeug === 'loeschen') {
      lasso = null;
      if (striche().length) { merken(striche()); setzen([]); geaendert(); }
      malen();
    }
    else if (b.dataset.werkzeug === 'zurueck') rueckgaengig();
    else if (b.dataset.werkzeug === 'vor') wiederholen();
    markieren();
  });

  // Aufloesung: beim Hineinzoomen (iPad: Pinch-Zoom) schaerfer, aber hoechstens ~12 Mio. Pixel je Flaeche (iOS-Grenze)
  const vv = window.visualViewport;
  const zoom = () => (vv && vv.scale > 1 ? vv.scale : 1);
  function groesse() {
    W = bereich.clientWidth || 1; H = bereich.clientHeight || 1;
    streifenSetzen();
    malen();
  }
  /* Streifen: Auf einer scrollenden Seite (TafelFolien.scroller(): Blatt im Tafelbild, Seite in myNotes) liegen die
     Ebenen (Schrift, Textmarker, Bilder, Lineal) im Blatt selbst und scrollen mit ihm. Beim Scrollen wird nichts neu
     gemalt; Schrift und Seite verschiebt der Browser gemeinsam, sie sitzen in jedem Bild aufeinander.
     Bisher schiefgegangen: Die Ebenen lagen fest ueber dem Folienbereich und wurden bei jedem scroll-Ereignis mit dem
     neuen Versatz ganz neu gemalt. Safari scrollt die Seite selbst, das Malen kam ein Bild oder mehr spaeter an:
     Schrift und Textmarker zitterten beim Scrollen gegen die Seite (Bildschirmaufnahme vom iPad, Marker bis eine halbe
     Tabellenzeile daneben).
     Eine Flaeche ueber die ganze Seite waere zu gross (iPad: ~12 Mio. Pixel je Flaeche), darum ein Streifen: der
     sichtbare Teil und je ein Rand darueber und darunter, zusammen STREIFEN_MAX Hoehen (hineingezoomt weniger, damit die
     Aufloesung bleibt, aber mindestens STREIFEN_MIN). Kommt der Rand beim Scrollen naeher als STREIFEN_NACH Hoehen,
     wird der Streifen um den sichtbaren Teil herum neu gesetzt und gemalt (malen, ueber streifenPasst); kommt das Bild
     dafuer spaet, deckt der alte Streifen noch alles ab. Der Streifen ragt nie ueber das Ende der Seite hinaus (sonst
     wuerde sie laenger). Seiten, die nicht scrollen: die Ebenen liegen wie die Eingabe ueber dem Folienbereich.
     Punkte und UI rechnen weiter in px des Folienbereichs (rahmen); gemalt wird mit imStreifen(R). */
  const STREIFEN_MAX = 2, STREIFEN_MIN = 1.5, STREIFEN_NACH = .15;
  function streifenSetzen() {
    const f = window.TafelFolien.scroller(), ort = f || bereich;
    const umgezogen = EBENEN.some(e => e.parentNode !== ort);
    if (umgezogen) ort.append(...EBENEN);
    const wunsch = (window.devicePixelRatio || 1) * zoom();
    let bw = W, bh = H, st = 0;
    if (f) {
      const h = f.clientHeight || 1;
      bw = f.clientWidth || 1;
      let inhalt = f.scrollHeight;
      if (umgezogen || ST + BH >= inhalt - 1) {            // haelt der Streifen die Seite lang? ohne ihn messen
        EBENEN.forEach(e => { e.style.display = 'none'; });
        inhalt = f.scrollHeight;
        EBENEN.forEach(e => { e.style.display = ''; });
      }
      bh = Math.max(1, Math.min(inhalt, Math.round(Math.max(STREIFEN_MIN * h, Math.min(STREIFEN_MAX * h, 12e6 / (bw * wunsch * wunsch))))));
      st = Math.round(Math.max(0, Math.min(inhalt - bh, f.scrollTop - (bh - h) / 2)));
    }
    const r = Math.min(wunsch, Math.max(1, Math.sqrt(12e6 / (bw * bh))));
    if (bw !== BW || bh !== BH || r !== zr || schriftFlaeche.width <= 1) {
      BW = bw; BH = bh; zr = r;
      schriftFlaeche.width = Math.round(BW * r); schriftFlaeche.height = Math.round(BH * r);
      mr = Math.max(1, r / 2);
      markerFlaeche.width = Math.round(BW * mr); markerFlaeche.height = Math.round(BH * mr);
      markerEbenen.forEach(markerGroesse);
      br = r; bildGroesse();
    }
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ST = st;
    [bildFlaeche, markerFlaeche, schriftFlaeche].forEach(e => {
      e.style.left = '0px'; e.style.top = ST + 'px'; e.style.width = BW + 'px'; e.style.height = BH + 'px';
    });
  }
  function streifenPasst() {                 // liegt der Streifen im richtigen Blatt und deckt den sichtbaren Teil mit Rand?
    const f = window.TafelFolien.scroller();
    if (schriftFlaeche.parentNode !== (f || bereich)) return false;
    if (!f) return BW === W && BH === H;
    const h = f.clientHeight, oben = f.scrollTop, rand = STREIFEN_NACH * h, ende = f.scrollHeight;
    return f.clientWidth === BW && (ST <= 0 || ST <= oben - rand) && (ST + BH >= ende - 1 || ST + BH >= oben + h + rand);
  }
  function lage() {                          // Versatz des Streifens gegen den Folienbereich (px)
    const a = schriftFlaeche.getBoundingClientRect(), b = bereich.getBoundingClientRect();
    return {x: a.left - b.left, y: a.top - b.top};
  }
  const imStreifen = R => { const o = lage(); return {...R, x0: R.x0 - o.x, y0: R.y0 - o.y}; };   // Rahmen zum Malen
  function stil(ctx, s, R) {
    ctx.strokeStyle = ctx.fillStyle = s.marker ? markerFarbe(s.farbe) : s.farbe;
    ctx.lineWidth = s.breite * R.w;
    if (s.farbe === '#ffffff' && !s.marker) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 2; } else ctx.shadowBlur = 0;
  }
  function zeichne(s, R, c = s.marker ? markerCtx(s.farbe) : ctx) {
    const p = s.pkte;
    if (!p.length) return;
    const X = x => R.x0 + x * R.w, Y = y => R.y0 + y * R.h;
    stil(c, s, R);
    if (p.length === 1) {                    // Punkt
      c.beginPath(); c.arc(X(p[0][0]), Y(p[0][1]), c.lineWidth / 2, 0, Math.PI * 2); c.fill(); return;
    }
    const P = i => [X(p[i][0]), Y(p[i][1])], M = i => [X((p[i][0] + p[i + 1][0]) / 2), Y((p[i][1] + p[i + 1][1]) / 2)];
    c.beginPath(); c.moveTo(...P(0));
    for (let i = 1; i < p.length - 1; i++) stueck(c, p, i, P, M);
    c.lineTo(...P(p.length - 1));
    c.stroke();
  }
  /* Ein Stueck der Kurve: von der Mitte davor ueber Punkt i (Kontrollpunkt) zur Mitte danach (P, M: px der Flaeche).
     Kehrt der Weg bei i um (Knick ueber 120 Grad), wird daraus kein Kurvenstueck, sondern gerade bis zum Punkt und dort
     ein neuer Teilpfad; die runden Enden beider Teile runden die Wende. Bisher schiefgegangen: Safari auf dem iPad
     (CoreGraphics) malte ein Kurvenstueck, dessen drei Punkte auf einer Geraden liegen und dessen Kontrollpunkt jenseits
     beider Enden liegt (Spitze), mit fehlender halber Strichbreite: rechteckig ausgeschnittene Stuecke am t und g, auch
     nach dem Neuladen, beim Zoomen wandernd; im PDF, in Chromium und WebKit unter Linux richtig. Das Glaetten erzeugt
     genau solche Wenden (f laeuft immer geradewegs auf q zu), echte Pencil-Punkte seltener. */
  function wende(p, i, P) {                  // knickt der Weg bei Punkt i um mehr als 120 Grad? (gleiche Punkte zaehlen nicht)
    const [x, y] = P(i);
    let j = i - 1, k = i + 1, a, b;
    while (j >= 0 && (a = P(j))[0] === x && a[1] === y) j--;
    while (k < p.length && (b = P(k))[0] === x && b[1] === y) k++;
    if (j < 0 || k >= p.length) return false;
    const ax = x - a[0], ay = y - a[1], bx = b[0] - x, by = b[1] - y;
    return ax * bx + ay * by < -.5 * Math.hypot(ax, ay) * Math.hypot(bx, by);
  }
  function stueck(c, p, i, P, M) {
    if (wende(p, i, P)) { c.lineTo(...P(i)); c.moveTo(...P(i)); c.lineTo(...M(i)); }
    else c.quadraticCurveTo(...P(i), ...M(i));
  }
  // Fluessig auf dem iPad: Ein Strich wird Stueck fuer Stueck gezeichnet, nie die ganze Ebene mit allen Strichen neu.
  // Aufsetzen (nur ein Punkt): der Punkt. Jede Bewegung: die neuen Kurvenstuecke (ab = erstes neues, wie in zeichne).
  // Absetzen (ende): das letzte gerade Stueck bis zum Endpunkt. Kosten bleiben gleich, egal wie voll die Folie ist.
  // Die Ueberlappungen der Stuecke fallen nicht auf: Stiftfarben sind deckend, jede Markerfarbe malt deckend auf ihre
  // eigene Ebene; danach wird nur das Rechteck um das neue Stueck neu gemischt (mischen).
  // Weisser Stift: sein Schatten wuerde an jeder Naht grau, darum steht der laufende Strich ganz auf der Live-Flaeche
  // (liveMalen) und kommt erst beim Absetzen auf die Schrift (festschreiben).
  function weiter(s, ab, ende) {
    if (s.farbe === '#ffffff' && !s.marker) { liveZeigen(s); return; }
    const R = imStreifen(rahmen()), p = s.pkte, n = p.length, c = s.marker ? markerCtx(s.farbe) : ctx;
    const punkt = i => [R.x0 + p[i][0] * R.w, R.y0 + p[i][1] * R.h];
    const mitte = i => [R.x0 + (p[i][0] + p[i + 1][0]) / 2 * R.w, R.y0 + (p[i][1] + p[i + 1][1]) / 2 * R.h];
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    stil(c, s, R);
    if (n === 1) {                           // Aufsetzen: Punkt (wie in zeichne)
      if (ende) { c.restore(); return; }     // nur getippt: der Punkt steht schon
      ab = 1; c.beginPath(); c.arc(...punkt(0), c.lineWidth / 2, 0, Math.PI * 2); c.fill();
    } else {
      ab = Math.max(ab, 1);
      if (n - 2 < ab && !ende) { c.restore(); return; }
      c.beginPath(); c.moveTo(...(ab === 1 ? punkt(0) : mitte(ab - 1)));
      for (let i = ab; i <= n - 2; i++) stueck(c, p, i, punkt, mitte);
      if (ende) c.lineTo(...punkt(n - 1));
      c.stroke();
    }
    c.restore();
    if (!s.marker) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = ab - 1; i < n; i++) {
      const [x, y] = punkt(Math.max(i, 0));
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const rand = s.breite * R.w / 2 + 2;
    const X0 = Math.max(0, Math.floor((x0 - rand) * mr)), Y0 = Math.max(0, Math.floor((y0 - rand) * mr));
    const X1 = Math.min(markerFlaeche.width, Math.ceil((x1 + rand) * mr)), Y1 = Math.min(markerFlaeche.height, Math.ceil((y1 + rand) * mr));
    mischen(X0, Y0, X1 - X0, Y1 - Y0);
  }
  // Bildflaeche: Pixel nur, solange die Folie Bilder hat (sonst 0 x 0, spart Speicher auf dem iPad)
  function bildGroesse() {
    const mit = striche().some(s => s.bild), bw = mit ? Math.round(BW * br) : 0, bh = mit ? Math.round(BH * br) : 0;
    if (bildFlaeche.width !== bw || bildFlaeche.height !== bh) { bildFlaeche.width = bw; bildFlaeche.height = bh; }
    bctx.setTransform(br, 0, 0, br, 0, 0);
  }
  function bilderMalen(R = imStreifen(rahmen())) {   // R: Rahmen im Streifen
    bildGroesse();
    if (!bildFlaeche.width) return;
    bctx.clearRect(0, 0, BW, BH);
    const quelle = window.TafelFolien.bild;
    striche().forEach(s => {
      if (!s.bild) return;
      const [[x0, y0], [x1, y1]] = s.pkte, x = R.x0 + x0 * R.w, y = R.y0 + y0 * R.h, w = (x1 - x0) * R.w, h = (y1 - y0) * R.h;
      if (x + w < 0 || y + h < 0 || x > BW || y > BH) return;
      const b = quelle ? quelle(s.bild) : null;
      if (b) { bctx.imageSmoothingQuality = 'high'; bctx.drawImage(b, x, y, w, h); }
      else { bctx.fillStyle = '#e5eaee'; bctx.fillRect(x, y, w, h); }
    });
  }
  /* Live-Flaeche: Was sich nicht Stueck fuer Stueck malen laesst (siehe weiter), steht waehrend des Strichs auf einer
     eigenen kleinen Flaeche ueber der Schrift und wird je Bewegung dort ganz neu gemalt: der weisse Stift (Schatten) und
     die gerade Linie, deren Ende der Stift zieht (begradigen, Lineal; linieSetzen). Das kostet so viel wie der eine
     Strich, nicht wie die volle Folie. Beim Absetzen kommt er auf die Schrift (festschreiben); er ist der oberste
     Strich, darum sieht sie danach genauso aus wie nach malen().
     Bisher schiefgegangen: dafuer je Bewegung die ganze Schriftebene mit allen Strichen neu (malen). Auf einer Folie
     voller weisser Schrift kam neue Schrift auf dem iPad mit grosser Verzoegerung und in Stuecken an (Bildschirmaufnahme
     Dez. 2026, Folie als PDF in myNotes). Gemessen je Bewegung samt Malen, 400 Striche auf der Seite: WebKit 870 ms,
     Chromium 107 ms; schwarz 2 bzw. 0,1 ms, gleich wie auf der leeren Seite.
     Die Flaeche liegt im Streifen neben der Schrift, ihre Pixel auf deren Raster; sie ist etwas groesser als der Strich
     (LIVE_RAND), damit sie nicht bei jedem neuen Stueck neu entsteht, und hat 0 x 0 Pixel, solange keiner darauf steht. */
  const LIVE_RAND = 150;                    // px um den Strich, wenn die Flaeche neu entsteht
  let live = null, liveBox = null;          // der Strich auf der Live-Flaeche; ihr Rechteck in Pixeln der Schrift
  function liveZeigen(s, gemalt) {          // s steht (ab jetzt) auf der Live-Flaeche; gemalt: steht noch auf der Schrift
    if (live === s) { liveMalen(); return; }
    live = s;
    if (gemalt) malen('stift'); else liveMalen();   // malen laesst ihn auf der Schrift weg und ruft liveMalen
  }
  function liveMalen() {
    const s = live, Z = imStreifen(rahmen()), W0 = schriftFlaeche.width, H0 = schriftFlaeche.height;
    const kx = W0 / BW, ky = H0 / BH, rand = s.breite * Z.w / 2 + 4;   // halbe Strichbreite und Schatten
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    s.pkte.forEach(([x, y]) => {
      x = Z.x0 + x * Z.w; y = Z.y0 + y * Z.h;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    });
    // in Pixeln der Schrift (gemalt mit zr wie dort, gezeigt mit kx, ky wie dort)
    const X0 = Math.max(0, Math.floor((x0 - rand) * zr)), Y0 = Math.max(0, Math.floor((y0 - rand) * zr));
    const X1 = Math.min(W0, Math.ceil((x1 + rand) * zr)), Y1 = Math.min(H0, Math.ceil((y1 + rand) * zr));
    let b = liveBox;
    const raster = `${W0}x${H0}@${ST}/${zr}`;   // anderer Streifen: Rechteck neu
    if (!b || b.raster !== raster || X0 < b.x || Y0 < b.y || X1 > b.x + b.w || Y1 > b.y + b.h) {
      const d = Math.round(LIVE_RAND * zr), x = Math.max(0, X0 - d), y = Math.max(0, Y0 - d);
      b = liveBox = {x, y, raster, w: Math.max(0, Math.min(W0, X1 + d) - x), h: Math.max(0, Math.min(H0, Y1 + d) - y)};
      liveFlaeche.width = b.w; liveFlaeche.height = b.h;
      const st = liveFlaeche.style;
      st.left = b.x / kx + 'px'; st.top = ST + b.y / ky + 'px'; st.width = b.w / kx + 'px'; st.height = b.h / ky + 'px';
    } else { lvctx.setTransform(1, 0, 0, 1, 0, 0); lvctx.clearRect(0, 0, b.w, b.h); }
    if (!b.w || !b.h) return;               // ganz ausserhalb des Streifens
    lvctx.setTransform(zr, 0, 0, zr, -b.x, -b.y);
    lvctx.lineCap = 'round'; lvctx.lineJoin = 'round';
    zeichne(s, Z, lvctx);
  }
  function liveWeg() { live = null; liveBox = null; liveFlaeche.width = liveFlaeche.height = 0; }
  function festschreiben() {                // Strich ist fertig: von der Live-Flaeche auf die Schrift
    const s = live;
    liveWeg();
    if (!streifenPasst()) { malen(); return; }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    zeichne(s, imStreifen(rahmen()));
    ctx.restore();
  }
  // Nur die Ebene neu zeichnen, die sich aendert: Beim Schreiben bleibt die Markerflaeche unberuehrt und umgekehrt
  // (ebene 'stift' oder 'marker'; ohne Angabe alle, auch Bilder, z. B. nach Radieren, Rueckgaengig, Folienwechsel).
  // Der Streifen passt nicht mehr (anderes Blatt, weggescrollt, Groesse): neu setzen, dann alle Ebenen.
  function malen(ebene) {
    if (protokoll) protokoll.malen.push({t: performance.now(), ebene: ebene || 'alle', streifen: streifenPasst() ? 'passt' : 'neu'});
    if (live && live !== strich) liveWeg();  // Strich vorbei (Rueckgaengig, Folienwechsel, Stift aus): gehoert zur Schrift
    if (!streifenPasst()) { streifenSetzen(); ebene = undefined; }
    const R = rahmen(), Z = imStreifen(R);   // R: Folienbereich (Leiste), Z: im Streifen (gemalt)
    const stift = ebene !== 'marker', marker = ebene !== 'stift';
    if (!ebene) { linealMalen(); bilderMalen(Z); }
    if (marker) {                            // Ebenen von Farben, die nicht mehr vorkommen, fallen weg (Speicher)
      const farben = new Set(striche().filter(s => s.marker).map(s => s.farbe));
      markerEbenen.forEach((c, f) => { if (farben.has(f)) c.clearRect(0, 0, BW, BH); else markerEbenen.delete(f); });
      striche().forEach(s => { if (s.marker) zeichne(s, Z); });
      mischen();
    }
    if (!stift) return;
    ctx.clearRect(0, 0, BW, BH);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    lassoToenen(Z);
    striche().forEach(s => { if (!s.marker && !s.bild && s !== live) zeichne(s, Z); });
    if (live) liveMalen();
    lassoLinie(Z);
    ctx.restore();
    kreisSetzen(R);
    leisteSetzen(R);
  }
  /* Radierer-Kreis: zeigt, wie viel der Radierer erwischt. Ein eigenes Element, das bei jeder Bewegung nur verschoben
     wird. Bisher schiefgegangen: auf die Schrift gemalt, darum malte jede Bewegung des Radierers alle Ebenen der Seite
     neu, auch ueber leeren Stellen (Bildschirmaufnahme Dez. 2026: Schrift verschwand auf einer vollen Folie erst lange
     nach dem Kreis; gemessen je Bewegung, 400 Striche: WebKit 886 ms, Chromium 110 ms). */
  /* Nur ein Rechteck neu malen, nicht die ganze Seite: Radieren (die Stellen der entfernten Striche, stellenMalen),
     Verschieben einer Lasso-Auswahl (alte und neue Lage, verschieben) und Textmarker (markerNeu). Im Rechteck (auf die
     Pixel der Flaeche gerundet, damit keine halben Pixel am Rand bleiben) wird alles geleert und jeder Strich, der
     hineinreicht, in seiner Reihenfolge neu gemalt, auf der Schrift dazu Toenung und Linie des Lassos: wie malen.
     Bilder bleiben (Radierer und Marker lassen sie aus; verschobene Bilder malt bilderMalen).
     Bisher schiefgegangen: dafuer je Bewegung die ganze Seite neu (Radierer: je Treffer und Meldung des Pencils;
     Lasso: Ziehen einer Auswahl auf einer Folie voller weisser Schrift ruckte, Bildschirmaufnahme Dez. 2026; gemessen
     je Bewegung, 12 von 400 Strichen ausgewaehlt: WebKit 619 ms, Chromium 76 ms). */
  const boxen = new WeakMap();               // Punkte eines Strichs -> Rechteck [x0, y0, x1, y1] relativ (n: Zahl der Punkte)
  function box(s) {
    let b = boxen.get(s.pkte);
    if (!b || b.n !== s.pkte.length) {       // ein Strich waechst nur, solange er geschrieben wird
      b = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of s.pkte) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
      b.n = s.pkte.length;
      boxen.set(s.pkte, b);
    }
    return b;
  }
  const flaecheVon = (s, Z) => {             // Rechteck, das der Strich bemalt (px im Streifen, mit Schatten)
    const [x0, y0, x1, y1] = box(s), r = s.breite * Z.w / 2 + 4;
    return [Z.x0 + x0 * Z.w - r, Z.y0 + y0 * Z.h - r, Z.x0 + x1 * Z.w + r, Z.y0 + y1 * Z.h + r];
  };
  function umfassen(q, r) {                  // q waechst um das Rechteck r (beide [x0, y0, x1, y1])
    q[0] = Math.min(q[0], r[0]); q[1] = Math.min(q[1], r[1]); q[2] = Math.max(q[2], r[2]); q[3] = Math.max(q[3], r[3]);
    return q;
  }
  const leer = () => [Infinity, Infinity, -Infinity, -Infinity];
  function stellenMalen(weg) {               // nach dem Radieren: die Stellen der entfernten Striche
    if (!weg.length) return;
    if (!streifenPasst() || live) { malen(); return; }
    const Z = imStreifen(rahmen()), q = leer();
    weg.forEach(s => umfassen(q, flaecheVon(s, Z)));
    rechteckMalen(q, weg.some(s => !s.marker), weg.some(s => s.marker), Z);
  }
  function rechteckMalen([X0, Y0, X1, Y1], stift, marker, Z = imStreifen(rahmen())) {   // px im Streifen
    if (!streifenPasst()) { malen(); return; }
    X0 = Math.max(X0, 0); Y0 = Math.max(Y0, 0); X1 = Math.min(X1, BW); Y1 = Math.min(Y1, BH);
    if (X1 <= X0 || Y1 <= Y0) return;        // ausserhalb des Streifens: nichts zu sehen
    const darin = striche().filter(s => {
      if (s.bild) return false;
      const [a, b, c, d] = flaecheVon(s, Z);
      return a < X1 && c > X0 && b < Y1 && d > Y0;
    });
    const leeren = (c, k) => {               // Rechteck auf Pixel der Flaeche (Aufloesung k) runden, abschneiden, leeren
      const x = Math.floor(X0 * k) / k, y = Math.floor(Y0 * k) / k, w = Math.ceil(X1 * k) / k - x, h = Math.ceil(Y1 * k) / k - y;
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.clearRect(x, y, w, h);
      c.lineCap = 'round'; c.lineJoin = 'round';
    };
    if (stift) {
      leeren(ctx, zr);
      lassoToenen(Z);
      darin.forEach(s => { if (!s.marker && s !== live) zeichne(s, Z); });
      lassoLinie(Z);
      ctx.restore();
    }
    if (marker) {
      markerEbenen.forEach(c => leeren(c, mr));
      darin.forEach(s => { if (s.marker && markerEbenen.has(s.farbe)) zeichne(s, Z); });
      markerEbenen.forEach(c => c.restore());
      const x = Math.floor(X0 * mr), y = Math.floor(Y0 * mr);
      mischen(x, y, Math.ceil(X1 * mr) - x, Math.ceil(Y1 * mr) - y);
    }
  }
  function kreisSetzen(R) {
    const zeigen = Boolean(an && werkzeug === 'radierer' && zeiger);
    if (kreis.hidden === zeigen) kreis.hidden = !zeigen;
    if (!zeigen) return;
    if (!R) R = rahmen();
    const r = radius(R), x = R.x0 + zeiger[0] * R.w - r, y = R.y0 + zeiger[1] * R.h - r;
    kreis.style.width = kreis.style.height = 2 * r + 'px';
    kreis.style.transform = `translate(${x}px, ${y}px)`;
  }

  /* Lasso wie in Goodnotes: einkreisen (gestrichelt; setzt man vor dem Startpunkt ab, schliesst eine gerade Linie
     zum Startpunkt), dann alle ausgewaehlten Striche (Stift und Textmarker) als Ganzes verschieben. Ausgewaehlt ist ein
     Strich, wenn mindestens die Haelfte seiner Punkte im Lasso liegt. Die Auswahl bleibt nach dem Verschieben stehen
     (nachschieben); jede Verschiebung ist ein Schritt fuers Rueckgaengigmachen. Pencil/Maus ausserhalb der Auswahl:
     Auswahl weg und gleich ein neues Lasso; ein Finger-Tipp ausserhalb: Auswahl weg (Finger verschieben nie).
     Striche in den Rueckgaengig-Zustaenden werden nie veraendert: Beim Verschieben ersetzen Kopien die ausgewaehlten
     Striche in der Liste der Folie. Fluessig: Je Bewegung wird nur das Rechteck neu gemalt, das Auswahl und Lasso alt
     und neu bedecken (rechteckMalen; Textmarker: markerNeu). */
  /* Die Linie des Lassos ist zweifarbig gestrichelt: dunkle Striche, die Luecken weiss. So ist sie auf jedem Grund zu
     sehen, auf weissem Papier wie eine dunkle gestrichelte Linie. Das Muster rechnet lassoStrich selbst aus: Jedes
     Stueck ist eine eigene durchgezogene Linie, weiss und dunkel stossen genau aneinander, beim Ziehen setzt jedes neue
     Stueck das Muster fort (lasso.laenge).
     Bisher schiefgegangen: nur dunkel gestrichelt, auf dunkelblauen Folien kaum zu sehen; dann zweimal derselbe Pfad
     mit setLineDash und lineDashOffset (weiss in den Luecken des dunklen Musters): Safari auf dem iPad legte die
     beiden Muster stellenweise uebereinander (hohle Striche mit weissem Saum, Punkte), auch beim Neumalen des ganzen
     Lassos, Chromium und WebKit unter Linux nicht (Bildschirmaufnahmen Dez. 2026). */
  const LASSO_STRICH = 6, LASSO_LUECKE = 5;
  /* Das Lasso nimmt einen Punkt erst, wenn er so weit (px) vom letzten entfernt ist. Bisher schiefgegangen: jede
     Meldung des Pencils als Punkt. Safari meldet ihn 240-mal je Sekunde auf einem Raster von 0,5 px; langsam gezogen
     zittert der Pfad darum hin und her, das Strichmuster wird entlang des Zickzacks gemessen, weisse und dunkle Stuecke
     liegen uebereinander, und die Linie zerfaellt in Punkte und Krumen (Bildschirmaufnahme Dez. 2026). Den groesseren
     Teil davon machten allerdings doppelte Meldungen (siehe frisch). */
  const LASSO_SCHRITT_PX = 3;
  function lassoStrich(c, pkte, versatz = 0) {   // Linie durch pkte (px) zweifarbig; versatz: Stelle im Muster am Anfang
    const T = LASSO_STRICH + LASSO_LUECKE, pfade = [new Path2D(), new Path2D()];   // [dunkel, weiss]
    let d = versatz, offen = -1;             // offen: Farbe des Stuecks, das am aktuellen Punkt endet (-1: keins)
    for (let i = 1; i < pkte.length; i++) {
      const [ax, ay] = pkte[i - 1], [bx, by] = pkte[i], L = Math.hypot(bx - ax, by - ay);
      if (!L) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L;
      for (let t = 0; t < L;) {
        const m = d - Math.floor(d / T) * T, farbe = m < LASSO_STRICH ? 0 : 1, f = pfade[farbe];
        const rest = Math.max((farbe ? T : LASSO_STRICH) - m, 1e-6), s = Math.min(rest, L - t);   // bis Stueck- oder Strecken-Ende
        if (offen !== farbe) f.moveTo(ax + ux * t, ay + uy * t);
        f.lineTo(ax + ux * (t + s), ay + uy * (t + s));
        t += s; d += s;
        offen = s < rest ? farbe : -1;       // Strecke zu Ende, Stueck nicht: das naechste setzt es ohne Absatz fort
      }
    }
    c.save();
    c.shadowBlur = 0; c.lineWidth = 1.5; c.lineCap = 'butt'; c.lineJoin = 'round'; c.setLineDash([]);
    c.strokeStyle = '#ffffff'; c.stroke(pfade[1]);
    c.strokeStyle = '#0f3d4a'; c.stroke(pfade[0]);
    c.restore();
    return d;
  }
  const lassoPunkte = (Z, ab = 0) => lasso.pfad.slice(ab).map(([x, y]) => [Z.x0 + x * Z.w, Z.y0 + y * Z.h]);
  function lassoToenen(Z) {                  // fertiges Lasso leicht getoent, unter der Schrift
    if (!(an && lasso && lasso.auswahl)) return;
    ctx.beginPath();
    lassoPunkte(Z).forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.fillStyle = 'rgba(15,61,74,.06)'; ctx.fill();
  }
  function lassoLinie(Z) {                   // ueber der Schrift; fertig: geschlossen (Endpunkt -> Startpunkt)
    if (!(an && lasso)) return;
    const k = lassoPunkte(Z);
    if (lasso.auswahl && k.length) k.push(k[0]);
    lassoStrich(ctx, k);
  }
  function lassoWeiter(ab) {                 // nur die neuen Stuecke des Lassos; das Strichmuster setzt nahtlos fort
    const Z = imStreifen(rahmen()), versatz = lasso.laenge;
    lasso.laenge = lassoStrich(ctx, lassoPunkte(Z, ab), versatz);
    if (protokoll) protokoll.stuecke.push({t: performance.now(), ab, bis: lasso.pfad.length - 1, versatz, laenge: lasso.laenge,
      x0: Z.x0, y0: Z.y0, w: Z.w, h: Z.h, ST, zr});
  }
  function innen(pfad, x, y) {               // Punkt im (geschlossenen) Lasso? Strahl nach rechts, Kreuzungen zaehlen
    let drin = false;
    for (let i = 0, j = pfad.length - 1; i < pfad.length; j = i++) {
      const [xi, yi] = pfad[i], [xj, yj] = pfad[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) drin = !drin;
    }
    return drin;
  }
  /* Treffer auf Striche ueber ihre Strecken, nicht ueber ihre Punkte: Eine gerade Linie hat nur zwei Punkte (ihre
     Enden) – Radierer und Lasso trafen sie frueher nur dort. Auch ein schnell gezogener Radierer springt zwischen zwei
     Meldungen ueber duenne Linien: Darum zaehlt die Strecke, die er seit der letzten Meldung zurueckgelegt hat. */
  function abstandPS([px, py], [ax, ay], [bx, by]) {        // Punkt zu Strecke, alles in px
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  }
  function abstandSS(a, b, c, d) {                          // Strecke a-b zu Strecke c-d, in px (0, wenn sie sich kreuzen)
    const k = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (k(a, b, c) * k(a, b, d) < 0 && k(c, d, a) * k(c, d, b) < 0) return 0;
    return Math.min(abstandPS(a, c, d), abstandPS(b, c, d), abstandPS(c, a, b), abstandPS(d, a, b));
  }
  function beruehrt(s, a, b, d, R) {                        // kommt die Strecke a-b (relativ) dem Strich s naeher als d px?
    if (s.bild) return false;                               // Bilder: nie (Radierer); Treffer siehe imBild
    const [x0, y0, x1, y1] = box(s), dx = d / R.w, dy = d / R.h;   // weit weg vom Rechteck des Strichs: kein Treffer
    if (Math.max(a[0], b[0]) < x0 - dx || Math.min(a[0], b[0]) > x1 + dx ||
        Math.max(a[1], b[1]) < y0 - dy || Math.min(a[1], b[1]) > y1 + dy) return false;
    const P = q => [q[0] * R.w, q[1] * R.h], A = P(a), B = P(b), k = s.pkte;
    if (k.length === 1) return abstandPS(P(k[0]), A, B) < d;
    for (let i = 1; i < k.length; i++) if (abstandSS(P(k[i - 1]), P(k[i]), A, B) < d) return true;
    return false;
  }
  const imBild = (s, [x, y]) => {                           // Punkt (relativ) im Bild s?
    const [[x0, y0], [x1, y1]] = s.pkte;
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  };
  const bildBei = p => striche().slice().reverse().find(s => s.bild && imBild(s, p)) || null;   // oberstes Bild
  const rechteck = ([[x0, y0], [x1, y1]]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];        // als Lasso-Pfad
  function abtasten(s, R) {                                 // Punkte entlang des Strichs, hoechstens 5 px auseinander
    if (s.bild) {                                           // Bild: 7 x 7 Punkte ueber die Flaeche
      const [[x0, y0], [x1, y1]] = s.pkte, aus = [];
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) aus.push([x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * j / 6]);
      return aus;
    }
    const k = s.pkte, aus = [k[0]];
    for (let i = 1; i < k.length; i++) {
      const [x0, y0] = k[i - 1], [x1, y1] = k[i], n = Math.max(1, Math.ceil(Math.hypot((x1 - x0) * R.w, (y1 - y0) * R.h) / 5));
      for (let j = 1; j <= n; j++) aus.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n]);
    }
    return aus;
  }
  function auswaehlen() {                    // Lasso fertig gezogen: Striche waehlen; leere Auswahl = kein Lasso
    const p = lasso.pfad, R = rahmen();      // mindestens die Haelfte der Laenge im Lasso (abgetastet, siehe oben)
    const auswahl = p.length < 3 ? [] : striche().filter(s => {
      const k = abtasten(s, R);
      return k.reduce((n, [x, y]) => n + innen(p, x, y), 0) * 2 >= k.length;
    });
    lasso = auswahl.length ? {...lasso, auswahl} : null;
    malen('stift');
  }
  function abwaehlen() {
    flaeche.classList.remove('verschiebbar');
    if (lasso) { lasso = null; malen('stift'); }
  }
  function getroffen([x, y]) {               // in der Auswahl: im Lasso oder auf einem ausgewaehlten Strich
    if (!lasso || !lasso.auswahl) return false;
    if (innen(lasso.pfad, x, y)) return true;
    const R = rahmen();
    return lasso.auswahl.some(s => (s.bild ? imBild(s, [x, y]) : beruehrt(s, [x, y], [x, y], s.breite * R.w / 2 + 10, R)));
  }
  function anfassen(p) {                     // Verschieben beginnt: Kopien statt der ausgewaehlten Striche
    const paare = lasso.auswahl.map(s => [s, {...s}]), kopie = new Map(paare);
    const vorher = striche();
    setzen(vorher.map(s => kopie.get(s) || s));
    lasso.auswahl = paare.map(([, k]) => k);
    const marker = paare.filter(([s]) => s.marker).map(([s]) => s);
    let mbox = null;                          // Rechteck (relativ) um die ausgewaehlten Markierungen
    if (marker.length) {
      mbox = [Infinity, Infinity, -Infinity, -Infinity];
      marker.forEach(s => s.pkte.forEach(([x, y]) => {
        mbox[0] = Math.min(mbox[0], x); mbox[1] = Math.min(mbox[1], y); mbox[2] = Math.max(mbox[2], x); mbox[3] = Math.max(mbox[3], y);
      }));
      mbox.rand = Math.max(...marker.map(s => s.breite)) * rahmen().w / 2 + 2;
    }
    strich = {verschieben: true, start: p, dx: 0, dy: 0, vorher, paare, pfad: lasso.pfad, mbox,
      bilder: paare.some(([s]) => s.bild)};
  }
  function verschieben([x, y]) {
    const s = strich, dx = x - s.start[0], dy = y - s.start[1], adx = s.dx, ady = s.dy;
    if (dx === adx && dy === ady) return;
    const R = rahmen(), Z = imStreifen(R);
    const lage = () => {                     // Rechteck um Lasso und ausgewaehlte Striche der Schrift (px im Streifen)
      const q = leer();
      lasso.pfad.forEach(([px, py]) => umfassen(q, [Z.x0 + px * Z.w - 3, Z.y0 + py * Z.h - 3, Z.x0 + px * Z.w + 3, Z.y0 + py * Z.h + 3]));
      s.paare.forEach(([, k]) => { if (!k.marker && !k.bild) umfassen(q, flaecheVon(k, Z)); });
      return q;
    };
    const alt = lage();
    s.dx = dx; s.dy = dy;
    s.paare.forEach(([o, k]) => { k.pkte = o.pkte.map(([px, py]) => [px + dx, py + dy]); });
    lasso.pfad = s.pfad.map(([px, py]) => [px + dx, py + dy]);
    if (s.mbox) {
      const [x0, y0, x1, y1] = s.mbox, r = s.mbox.rand;
      markerNeu(R.x0 + (Math.min(adx, dx) + x0) * R.w - r, R.y0 + (Math.min(ady, dy) + y0) * R.h - r,
        R.x0 + (Math.max(adx, dx) + x1) * R.w + r, R.y0 + (Math.max(ady, dy) + y1) * R.h + r, R);
    }
    if (s.bilder) bilderMalen();
    rechteckMalen(umfassen(alt, lage()), true, false, Z);   // Schrift: nur alte und neue Lage
    leisteSetzen(R);
  }
  function markerNeu(x0, y0, x1, y1, R) {    // Markerflaechen nur in diesem Rechteck (px des Folienbereichs) neu malen
    const Z = imStreifen(R), dx = Z.x0 - R.x0, dy = Z.y0 - R.y0;   // in px des Streifens
    rechteckMalen([x0 + dx, y0 + dy, x1 + dx, y1 + dy], false, true, Z);
  }

  /* Auswahl-Leiste wie in Goodnotes: Unter einer fertigen Lasso-Auswahl (kein Platz: darueber, sonst unten im
     sichtbaren Ausschnitt) steht eine kleine Leiste. Ihr erster Knopf zeigt die Farbe der Auswahl, sind alle Striche
     gleich gefaerbt, sonst einen Farbkreis; er klappt "Farbe ändern" mit den Stiftfarben auf. Jeder Tipp auf eine Farbe
     faerbt die ganze Auswahl um (ein Schritt fuers Rueckgaengigmachen), das Feld bleibt offen. Textmarker werden mit
     umgefaerbt, nur nicht weiss (unsichtbar). Ein Tipp daneben oder Esc schliesst das Feld, die Auswahl bleibt; der
     Tipp tut sonst nichts. Der Knopf daneben klappt "Strichdicke ändern" auf (dünn, mittel, dick wie im Stiftmenue):
     Stiftstriche bekommen die Stiftdicke, Textmarker die Markerdicke der Stufe; gedrueckt ist die Stufe, wenn alle
     Striche sie haben. Sonst wie "Farbe ändern"; es ist immer hoechstens eines der beiden Felder offen. Der Muelleimer (auch Entf/Ruecktaste) loescht die ausgewaehlten Striche, ein Schritt
     fuers Rueckgaengigmachen; Auswahl und Leiste sind danach weg. Beim Verschieben ist die Leiste weg, danach wieder da.
     Duplizieren: Kopie DUPLIKAT_PX nach rechts unten, die Kopie ist dann ausgewaehlt. Ausschneiden (auch Strg/Cmd+X):
     wie der Muelleimer, die Striche kommen aber in die Ablage (gilt im ganzen Tafelbild, auf jeder Folie, in myNotes
     auch in jedem anderen Dokument; Neuladen leert sie). Kopieren (auch Strg/Cmd+C): nur in die Ablage, die Auswahl
     bleibt stehen, der Knopf zeigt kurz einen Haken - zum Uebertragen auf eine andere Seite oder in ein anderes Dokument.
     Die Ablage haelt die Striche in cm (Kaestchen), nicht relativ zum Rahmen: auf einer Seite anderen Formats (quer/hoch,
     anderes PDF) kommen sie unverzerrt und gleich gross in Kaestchen an. Einfuegen: mit dem Lasso (Pencil/Maus) auf die Folie tippen, ohne dass etwas ausgewaehlt ist -> dort
     erscheint "Einfügen"; ein Tipp darauf setzt die Ablage mittig an diese Stelle (im sichtbaren Teil der Folie),
     ausgewaehlt. Der naechste Tipp daneben oder Esc schliesst es. Strg/Cmd+V fuegt an der alten Stelle ein (und
     waehlt das Lasso). Jedes Einfuegen und Duplizieren ist ein Schritt fuers Rueckgaengigmachen.
     Weitere Knoepfe: ein <button data-aktion="..."> in LEISTE und die Funktion in AKTIONEN.
     Hineingezoomt behalten Leiste und Feld ihre Groesse auf dem Bildschirm (scale 1/zoom, wie die Werkzeuge). */
  const HAKEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" ' +
    'stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const KOPIEREN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>' +
    '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/></g></svg>';
  const LEISTE = '<button type="button" class="auswahl-farbe" data-aktion="farbe" aria-haspopup="true" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10.5 4 4 4-4" fill="none" stroke="currentColor" ' +
    'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
    '<button type="button" class="auswahl-dicke" data-aktion="dicke" aria-haspopup="true" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round">' +
    '<path d="M4.5 5.5h15" stroke-width="1.3"/><path d="M4.5 11h15" stroke-width="2.5"/><path d="M4.5 17.5h15" stroke-width="4.2"/></g></svg></button>' +
    '<span class="auswahl-trenner"></span>' +
    '<button type="button" class="auswahl-ausschneiden" data-aktion="ausschneiden" title="Ausschneiden (Strg+X)" aria-label="Ausschneiden">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
    '<circle cx="6" cy="6" r="2.8"/><circle cx="6" cy="18" r="2.8"/><path d="M8.2 7.7 20 17M8.2 16.3 20 7M13.4 12h0"/></g></svg></button>' +
    '<button type="button" class="auswahl-kopieren" data-aktion="kopieren" title="Kopieren (Strg+C)" aria-label="Kopieren">' +
    KOPIEREN_SVG + '</button>' +
    '<button type="button" class="auswahl-duplizieren" data-aktion="duplizieren" title="Duplizieren" aria-label="Duplizieren">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/><rect x="8.5" y="8.5" width="12" height="12" rx="2"/>' +
    '<path d="M14.5 11.5v6M11.5 14.5h6"/></g></svg></button>' +
    '<button type="button" class="auswahl-loeschen" data-aktion="loeschen" title="Auswahl löschen" aria-label="Auswahl löschen">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
    '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></g></svg></button>';
  const leiste = Object.assign(document.createElement('div'), {className: 'auswahl-leiste', hidden: true, innerHTML: LEISTE});
  leiste.setAttribute('role', 'toolbar'); leiste.setAttribute('aria-label', 'Auswahl');
  const farbFeld = Object.assign(document.createElement('div'), {className: 'auswahl-feld auswahl-farben', hidden: true,
    innerHTML: '<div class="auswahl-titel">Farbe ändern</div><div class="auswahl-raster">' + FARBEN.map(([name, wert]) =>
      `<button type="button" data-farbe="${wert}" style="--farbe:${wert}" class="${hell(wert) ? 'hell' : ''}" ` +
      `title="${name}" aria-label="${name}" aria-pressed="false">${HAKEN}</button>`).join('') + '</div>'});
  farbFeld.setAttribute('role', 'group'); farbFeld.setAttribute('aria-label', 'Farbe ändern');
  const DICKE_NAMEN = ['dünn', 'mittel', 'dick'];
  const dickeFeld = Object.assign(document.createElement('div'), {className: 'auswahl-feld auswahl-dicken', hidden: true,
    innerHTML: '<div class="auswahl-titel">Strichdicke ändern</div><div class="auswahl-raster">' + DICKE_NAMEN.map((name, i) =>
      `<button type="button" data-dicke="${i}" title="${name}" aria-label="${name}" aria-pressed="false">` +
      `<span style="--d:${[5, 9, 15][i]}px"></span></button>`).join('') + '</div>'});
  dickeFeld.setAttribute('role', 'group'); dickeFeld.setAttribute('aria-label', 'Strichdicke ändern');
  const einfuegenKnopf = Object.assign(document.createElement('button'), {type: 'button', className: 'auswahl-einfuegen',
    hidden: true, textContent: 'Einfügen'});
  bereich.append(leiste, farbFeld, dickeFeld, einfuegenKnopf);
  const DUPLIKAT_PX = 24;                    // Versatz der Kopie beim Duplizieren (px der Folie)
  let ablage = null;                         // ausgeschnitten/kopiert: {striche, pfad (Lasso), box [x0, y0, x1, y1]} in cm
  let einfuegenBei = null;                   // Stelle (relativ zum Rahmen), an der "Einfügen" steht
  let einfuegenWeg = null;                   // der pointerdown, der "Einfügen" gerade geschlossen hat
  const farbKnopf = leiste.querySelector('.auswahl-farbe'), dickeKnopf = leiste.querySelector('.auswahl-dicke');
  const trenner = leiste.querySelector('.auswahl-trenner');
  const FELDER = {farbe: [farbFeld, farbKnopf], dicke: [dickeFeld, dickeKnopf]};   // Aktion -> [Feld, Knopf]
  let feldOffen = null;                      // 'farbe', 'dicke' oder null
  function hell(hex) {                       // heller Hintergrund: Haken und Pfeil dunkel
    const n = parseInt(hex.slice(1), 16);
    return .299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255) > 170;
  }
  const klappen = name => () => (feldOffen === name ? feldZu() : feldAuf(name));
  const AKTIONEN = {farbe: klappen('farbe'), dicke: klappen('dicke'), ausschneiden, kopieren, duplizieren,
    loeschen: auswahlLoeschen};
  einfuegenKnopf.addEventListener('click', () => { if (einfuegenBei) einfuegen(einfuegenBei); });
  leiste.addEventListener('click', e => {
    const b = e.target.closest('[data-aktion]');
    if (b && AKTIONEN[b.dataset.aktion]) AKTIONEN[b.dataset.aktion]();
  });
  farbFeld.addEventListener('click', e => {
    const b = e.target.closest('[data-farbe]');
    if (b && !b.disabled) umfaerben(b.dataset.farbe);
  });
  dickeFeld.addEventListener('click', e => {
    const b = e.target.closest('[data-dicke]');
    if (b) verdicken(Number(b.dataset.dicke));
  });
  function feldAuf(name) {
    feldZu();
    const [feld, knopf] = FELDER[name];
    feld.hidden = false; knopf.setAttribute('aria-expanded', 'true'); feldOffen = name;
    leisteSetzen();
  }
  function feldZu() {
    Object.values(FELDER).forEach(([feld, knopf]) => { feld.hidden = true; knopf.setAttribute('aria-expanded', 'false'); });
    feldOffen = null;
  }
  // Ein Tipp neben Leiste und Feld schliesst das Feld; auf der Folie tut er sonst nichts (kein neues Lasso, kein Abwaehlen)
  // "Einfügen" schliesst jeder pointerdown daneben; der Tipp tut sonst, was er immer tut (nur kein neues "Einfügen")
  document.addEventListener('pointerdown', e => {
    if (einfuegenBei && e.target !== einfuegenKnopf) { einfuegenZu(); einfuegenWeg = e; }
  }, true);
  document.addEventListener('pointerdown', e => {
    if (!feldOffen || FELDER[feldOffen][0].contains(e.target) || leiste.contains(e.target)) return;
    feldZu();
    if (e.target === flaeche) { e.stopPropagation(); if (e.pointerType !== 'touch') e.preventDefault(); }
  }, true);
  function umfaerben(f) {
    aendern(s => (!s.bild && s.farbe !== f && !(s.marker && f === '#ffffff') ? {...s, farbe: f} : null));
  }
  const dickeVon = (s, i) => DICKEN[s.marker ? 'marker' : 'stift'][i] / einheiten();   // relativ, wie strich.breite
  const stufe = s => [0, 1, 2].find(i => Math.abs(s.breite - dickeVon(s, i)) < 1e-6) ?? -1;
  function verdicken(i) {
    aendern(s => (!s.bild && stufe(s) !== i ? {...s, breite: dickeVon(s, i)} : null));
  }
  function aendern(kopie) {                  // Kopien (kopie(s), null: bleibt) ersetzen die Striche (siehe anfassen)
    if (!lasso || !lasso.auswahl) return;
    const neu = new Map();
    lasso.auswahl.forEach(s => { const k = kopie(s); if (k) neu.set(s, k); });
    if (!neu.size) return;
    const vorher = striche();
    merken(vorher);
    setzen(vorher.map(s => neu.get(s) || s));
    lasso.auswahl = lasso.auswahl.map(s => neu.get(s) || s);
    malen(); geaendert();
  }
  function auswahlLoeschen() {               // die ausgewaehlten Striche weg (Rueckgaengig holt sie zurueck)
    if (!lasso || !lasso.auswahl) return;
    const weg = new Set(lasso.auswahl), vorher = striche();
    merken(vorher);
    setzen(vorher.filter(s => !weg.has(s)));
    lasso = null; feldZu();
    malen(); geaendert();
  }
  const verschoben = (liste, dx, dy) => liste.map(s => ({...s, pkte: s.pkte.map(([x, y]) => [x + dx, y + dy])}));
  const pfadVerschoben = (pfad, dx, dy) => pfad.map(([x, y]) => [x + dx, y + dy]);
  // relativ zum Rahmen R <-> cm (Kaestchen); breite ist relativ zur Rahmenbreite
  function skaliert(liste, pfad, fx, fy) {
    const p = ([x, y]) => [x * fx, y * fy];
    return {striche: liste.map(s => ({...s, breite: s.breite * fx, pkte: s.pkte.map(p)})), pfad: pfad.map(p)};
  }
  function inAblage() {                      // die Auswahl (Kopien in cm) in die Ablage
    const R = rahmen(), fx = R.w / R.cm, fy = R.h / R.cm, [x0, y0, x1, y1] = auswahlBox(lasso.auswahl);
    ablage = {...skaliert(lasso.auswahl, lasso.pfad, fx, fy), box: [x0 * fx, y0 * fy, x1 * fx, y1 * fy]};
  }
  function ausschneiden() {
    if (!lasso || !lasso.auswahl) return;
    inAblage();
    auswahlLoeschen();
  }
  const kopierenKnopf = leiste.querySelector('.auswahl-kopieren');
  let kopiertTimer = null;
  function kopieren() {                      // nur in die Ablage; Auswahl und Leiste bleiben, kurz ein Haken
    if (!lasso || !lasso.auswahl) return;
    inAblage();
    feldZu();
    clearTimeout(kopiertTimer);
    kopierenKnopf.innerHTML = HAKEN; kopierenKnopf.classList.add('kopiert');
    kopiertTimer = setTimeout(() => { kopierenKnopf.innerHTML = KOPIEREN_SVG; kopierenKnopf.classList.remove('kopiert'); }, 1200);
  }
  function hinzu(neu, pfad) {                // neue Striche obenauf, ausgewaehlt; ein Schritt fuers Rueckgaengigmachen
    const vorher = striche();
    merken(vorher);
    setzen(vorher.concat(neu));
    lasso = {pfad, auswahl: neu, laenge: 0};
    feldZu(); einfuegenZu();
    if (werkzeug !== 'lasso') { werkzeug = 'lasso'; markieren(); }
    malen(); geaendert();
  }
  function duplizieren() {
    if (!lasso || !lasso.auswahl) return;
    const R = rahmen(), dx = DUPLIKAT_PX / R.w, dy = DUPLIKAT_PX / R.h;
    hinzu(verschoben(lasso.auswahl, dx, dy), pfadVerschoben(lasso.pfad, dx, dy));
  }
  function einfuegen(ziel) {                 // ziel: Mitte der Ablage dorthin (relativ zum Rahmen); ohne: alte Stelle
    if (!ablage) return;
    const R = rahmen(), gx = R.cm / R.w, gy = R.cm / R.h, a = skaliert(ablage.striche, ablage.pfad, gx, gy);
    const [x0, y0, x1, y1] = [ablage.box[0] * gx, ablage.box[1] * gy, ablage.box[2] * gx, ablage.box[3] * gy];
    let dx = ziel ? ziel[0] - (x0 + x1) / 2 : 0, dy = ziel ? ziel[1] - (y0 + y1) / 2 : 0;
    if (ziel) {                              // im Folienbereich halten (wenn es hineinpasst); relativ zum Rahmen:
      const l = -R.x0 / R.w, o = -R.y0 / R.h, b = W / R.w, h = H / R.h;   // links, oben, Breite, Hoehe
      if (x1 - x0 <= b) dx = Math.max(l - x0, Math.min(l + b - x1, dx));
      if (y1 - y0 <= h) dy = Math.max(o - y0, Math.min(o + h - y1, dy));
    }
    hinzu(verschoben(a.striche, dx, dy), pfadVerschoben(a.pfad, dx, dy));
  }
  function einfuegenZeigen(p) { einfuegenBei = p; einfuegenSetzen(); }
  function einfuegenZu() { einfuegenBei = null; einfuegenKnopf.hidden = true; }
  function einfuegenSetzen() {               // "Einfügen" mittig ueber der Stelle (kein Platz: darunter)
    if (!einfuegenBei || !an || werkzeug !== 'lasso' || !ablage) { if (einfuegenBei || !einfuegenKnopf.hidden) einfuegenZu(); return; }
    einfuegenKnopf.hidden = false;
    const k = 1 / zoom(), a = sichtbar(), rand = 8 * k, R = rahmen();
    const x = R.x0 + einfuegenBei[0] * R.w, y = R.y0 + einfuegenBei[1] * R.h;
    einfuegenKnopf.style.transform = `scale(${k})`;
    const bw = einfuegenKnopf.offsetWidth * k, bh = einfuegenKnopf.offsetHeight * k;
    let top = y - 14 * k - bh;
    if (top < a.y0 + rand) top = y + 14 * k;
    einfuegenKnopf.style.left = Math.max(a.x0 + rand, Math.min(a.x1 - rand - bw, x - bw / 2)) + 'px';
    einfuegenKnopf.style.top = top + 'px';
  }
  function sichtbar() {                      // sichtbarer Teil der Folienflaeche in ihren px (hineingezoomt kleiner)
    const r = bereich.getBoundingClientRect(), a = ausschnitt();
    return {x0: Math.max(0, a.l - r.left), y0: Math.max(0, a.t - r.top),
      x1: Math.min(W, a.l + a.w - r.left), y1: Math.min(H, a.t + a.h - r.top)};
  }
  /* Groesse aendern: Ist ein Bild in der Auswahl, sitzt an der rechten unteren Ecke der ausgewaehlten Striche und
     Bilder ein runder Griff. Ziehen (Pencil, Maus, auch ein Finger) skaliert die ganze Auswahl um ihre linke obere
     Ecke, das Seitenverhaeltnis bleibt (Strichdicken bleiben); ein Schritt fuers Rueckgaengigmachen. Wie beim
     Verschieben ersetzen Kopien die ausgewaehlten Striche. Hineingezoomt behaelt der Griff seine Groesse. */
  const GRIFF_MIN_PX = 24;                   // so klein wird die Auswahl hoechstens (laengere Seite, px der Folie)
  const griff = Object.assign(document.createElement('div'), {className: 'auswahl-griff', hidden: true,
    title: 'Größe ändern (ziehen)'});
  griff.setAttribute('aria-label', 'Größe ändern');
  bereich.append(griff);
  function auswahlBox(liste) {               // [x0, y0, x1, y1] relativ um alle Punkte
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    liste.forEach(s => s.pkte.forEach(([x, y]) => {
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    }));
    return b;
  }
  function griffSetzen(R) {
    const zeigen = an && lasso && lasso.auswahl && lasso.auswahl.some(s => s.bild) && !(strich && strich.verschieben);
    griff.hidden = !zeigen;
    if (!zeigen) return;
    if (!R) R = rahmen();
    const [, , x1, y1] = auswahlBox(lasso.auswahl);
    griff.style.transform = `translate(-50%, -50%) scale(${1 / zoom()})`;
    griff.style.left = R.x0 + x1 * R.w + 'px'; griff.style.top = R.y0 + y1 * R.h + 'px';
  }
  griff.addEventListener('pointerdown', e => {
    if (!an || !lasso || !lasso.auswahl || e.button > 0 || strich) return;
    e.preventDefault(); e.stopPropagation();
    try { griff.setPointerCapture(e.pointerId); } catch (_) { /* nachgestellte Ereignisse (Tests) */ }
    feldZu(); einfuegenZu();
    const R = rahmen(), [x0, y0, x1, y1] = auswahlBox(lasso.auswahl);
    const paare = lasso.auswahl.map(s => [s, {...s}]), kopie = new Map(paare), vorher = striche();
    setzen(vorher.map(s => kopie.get(s) || s));
    lasso.auswahl = paare.map(([, k]) => k);
    strich = {skalieren: true, id: e.pointerId, a: [x0, y0], d: [(x1 - x0) * R.w, (y1 - y0) * R.h], vorher, paare,
      pfad: lasso.pfad, f: 1};
    leisteSetzen(R);
  });
  griff.addEventListener('pointermove', e => {
    const s = strich;
    if (!s || !s.skalieren || e.pointerId !== s.id) return;
    const R = rahmen(), p = pos(e, R), vx = (p[0] - s.a[0]) * R.w, vy = (p[1] - s.a[1]) * R.h;
    const l2 = s.d[0] * s.d[0] + s.d[1] * s.d[1] || 1;
    const f = Math.max(GRIFF_MIN_PX / Math.max(s.d[0], s.d[1], 1), (vx * s.d[0] + vy * s.d[1]) / l2);   // Projektion auf die Diagonale
    if (f === s.f) return;
    s.f = f;
    const sk = ([x, y]) => [s.a[0] + (x - s.a[0]) * f, s.a[1] + (y - s.a[1]) * f];
    s.paare.forEach(([o, k]) => { k.pkte = o.pkte.map(sk); });
    lasso.pfad = s.pfad.map(sk);
    malen();
  });
  const griffLos = e => {
    const s = strich;
    if (!s || !s.skalieren || e.pointerId !== s.id) return;
    strich = null;
    if (s.f !== 1) { merken(s.vorher); geaendert(); }
    malen();
  };
  griff.addEventListener('pointerup', griffLos);
  griff.addEventListener('pointercancel', griffLos);

  // Bild einfuegen (Wirt, z. B. myNotes "Bild einfügen"): id fuer TafelFolien.bild, Groesse in Pixeln des Bilds; bei:
  // [clientX, clientY] (Ablegen per Ziehen) oder ohne: mitten in den sichtbaren Teil der Seite. Hoechstens 70 % des
  // sichtbaren Teils und nicht groesser als das Bild am Bildschirm (Geraetepixel). seite: true -> so gross wie die
  // (erste Hoehe der) Seite mit 1 cm Rand, mittig (Bild als neue Seite). Stift an, Lasso, das Bild ausgewaehlt
  // (Griff zum Groesse-Aendern). -> true, wenn eingefuegt
  function bildEinfuegen({id, breite, hoehe, bei = null, seite = false}) {
    if (!folie() || !id || !(breite > 0) || !(hoehe > 0)) return false;
    if (!an) schalten(true);
    if (seite) {
      const R = rahmen(), k = Math.min((R.w - 2 * R.cm) / breite, (R.h - 2 * R.cm) / hoehe);
      const w = breite * k / R.w, h = hoehe * k / R.h, x0 = (1 - w) / 2, y0 = (1 - h) / 2;
      const pkte = [[x0, y0], [x0 + w, y0 + h]];
      hinzu([{bild: id, breite: 0, pkte}], rechteck(pkte));
      return true;
    }
    const R = rahmen(), a = sichtbar(), laenge = (window.TafelFolien.laenge && window.TafelFolien.laenge(folie())) || 1;
    const bx0 = Math.max(a.x0, R.x0), by0 = Math.max(a.y0, R.y0);
    const bx1 = Math.min(a.x1, R.x0 + R.w), by1 = Math.min(a.y1, R.y0 + R.h * laenge);
    const kw = Math.max(40, bx1 - bx0), kh = Math.max(40, by1 - by0);
    const k = Math.min(.7 * kw / breite, .7 * kh / hoehe, 1 / (window.devicePixelRatio || 1));
    const w = breite * k, h = hoehe * k;
    let cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
    if (bei) {
      const r = bereich.getBoundingClientRect();
      cx = Math.max(bx0 + w / 2, Math.min(bx1 - w / 2, bei[0] - r.left));
      cy = Math.max(by0 + h / 2, Math.min(by1 - h / 2, bei[1] - r.top));
    }
    const x0 = (cx - w / 2 - R.x0) / R.w, y0 = (cy - h / 2 - R.y0) / R.h;
    const pkte = [[x0, y0], [x0 + w / R.w, y0 + h / R.h]];
    hinzu([{bild: id, breite: 0, pkte}], rechteck(pkte));
    return true;
  }

  function leisteSetzen(R) {                 // nach jedem Malen der Stiftflaeche, Zoomen und Verschieben
    einfuegenSetzen();
    griffSetzen(R);
    if (!an || !lasso || !lasso.auswahl || (strich && (strich.verschieben || strich.skalieren))) {
      if (!leiste.hidden) { leiste.hidden = true; feldZu(); }
      return;
    }
    const strichAuswahl = lasso.auswahl.filter(s => !s.bild), nurBilder = !strichAuswahl.length;
    farbKnopf.hidden = dickeKnopf.hidden = trenner.hidden = nurBilder;   // Bilder haben keine Farbe und Dicke
    const farben = new Set(strichAuswahl.map(s => s.farbe)), eine = farben.size === 1 ? [...farben][0] : null;
    const name = eine && (FARBEN.find(([, w]) => w === eine) || [eine])[0];
    farbKnopf.classList.toggle('bunt', !eine);
    farbKnopf.classList.toggle('hell', Boolean(eine && hell(eine)));
    if (eine) farbKnopf.style.setProperty('--farbe', eine);
    farbKnopf.title = eine ? `Farbe: ${name} (ändern)` : 'Mehrere Farben (ändern)';
    farbKnopf.setAttribute('aria-label', farbKnopf.title);
    const nurMarker = strichAuswahl.every(s => s.marker);
    farbFeld.querySelectorAll('[data-farbe]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.farbe === eine));
      b.disabled = nurMarker && b.dataset.farbe === '#ffffff';    // weisser Textmarker waere unsichtbar
    });
    const stufen = new Set(strichAuswahl.map(stufe)), st = stufen.size === 1 ? [...stufen][0] : -1;
    dickeKnopf.title = st >= 0 ? `Strichdicke: ${DICKE_NAMEN[st]} (ändern)` : 'Strichdicke ändern';
    dickeKnopf.setAttribute('aria-label', dickeKnopf.title);
    dickeFeld.style.setProperty('--farbe', eine && !hell(eine) ? eine : '#1b1f24');
    dickeFeld.querySelectorAll('[data-dicke]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.dicke) === st)));
    leiste.hidden = false;
    // Rechteck um Lasso und ausgewaehlte Striche, px der Folienflaeche
    if (!R) R = rahmen();
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const dazu = (x, y, r) => { x = R.x0 + x * R.w; y = R.y0 + y * R.h;
      box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r);
      box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r); };
    lasso.pfad.forEach(([x, y]) => dazu(x, y, 0));
    lasso.auswahl.forEach(s => s.pkte.forEach(([x, y]) => dazu(x, y, s.breite * R.w / 2)));
    const k = 1 / zoom(), a = sichtbar(), rand = 12 * k;
    leiste.style.transform = farbFeld.style.transform = dickeFeld.style.transform = `scale(${k})`;
    const lw = leiste.offsetWidth * k, lh = leiste.offsetHeight * k;
    let top = box[3] + rand;
    if (top + lh > a.y1 - rand) { top = box[1] - rand - lh; if (top < a.y0 + rand) top = a.y1 - rand - lh; }
    const left = Math.max(a.x0 + rand, Math.min(a.x1 - rand - lw, (box[0] + box[2]) / 2 - lw / 2));
    leiste.style.left = left + 'px'; leiste.style.top = top + 'px';
    if (!feldOffen) return;
    // Feld unter der Leiste (kein Platz: darueber), mittig unter seinem Knopf, im sichtbaren Ausschnitt
    const [feld, fk] = FELDER[feldOffen];
    const fw = feld.offsetWidth * k, fh = feld.offsetHeight * k, abst = 8 * k;
    const mitte = left + (fk.offsetLeft + fk.offsetWidth / 2) * k;
    let ftop = top + lh + abst;
    if (ftop + fh > a.y1 - abst && top - abst - fh >= a.y0) ftop = top - abst - fh;
    feld.style.left = Math.max(a.x0 + abst, Math.min(a.x1 - abst - fw, mitte - fw / 2)) + 'px';
    feld.style.top = ftop + 'px';
  }

  // iPad: Vollbild waehrend des Schreibens verlassen und danach wiederherstellen (wie beim Laser, siehe dort)
  const IPAD = /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let vollbildVorher = false;
  function schalten(neu, uebergabe) {         // uebergabe: der Laser uebernimmt direkt (siehe Laser)
    if (neu === an) return false;
    const erbe = neu && window.TafelLaser && window.TafelLaser.an() ? window.TafelLaser.schalten(false, true) : false;
    let vorher = false;
    if (IPAD) {
      if (neu) {
        const voll = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        vollbildVorher = voll || erbe;
        if (voll) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else if (uebergabe) { vorher = vollbildVorher; vollbildVorher = false; }
      else if (vollbildVorher) {
        vollbildVorher = false;
        const el = document.documentElement, rf = el.requestFullscreen || el.webkitRequestFullscreen;
        if (rf) { const pr = rf.call(el); if (pr && pr.catch) pr.catch(() => {}); }
      }
    }
    an = neu; strich = null; zeiger = null; lasso = null; gerade = null; linie = null; geste = null; wartet = null; ruhig();
    flaeche.classList.remove('verschiebbar', 'klickbar');
    flaeche.classList.toggle('aktiv', an);
    palette.hidden = !an;
    knopf.setAttribute('aria-pressed', String(an));
    knopf.closest('.stift-gruppe').classList.toggle('offen', an);
    document.querySelector('.folien-kopf').classList.toggle('stift-an', an);   // Leiste ersetzt die Reiter
    document.body.classList.toggle('stift-an', an);                             // Seitenenden auf Blaettern (TafelExport)
    if (vv) schweben();
    if (an) groesse(); else malen();
    return vorher;
  }
  window.TafelStift = {schalten, an: () => an, malen: () => malen(), striche: () => striche().length, rueckgaengig, wiederholen,
    bildEinfuegen,
    // fuer Tests: Bilder der aktuellen Folie [{bild, x0, y0, x1, y1}] in px der Folie (relativ mal Rahmengroesse)
    bilder: () => { const R = rahmen(); return striche().filter(s => s.bild).map(s => ({bild: s.bild,
      x0: s.pkte[0][0] * R.w, y0: s.pkte[0][1] * R.h, x1: s.pkte[1][0] * R.w, y1: s.pkte[1][1] * R.h})); },
    werkzeug: () => werkzeug, auswahl: () => (lasso && lasso.auswahl ? lasso.auswahl.length : 0),
    // fuer Tests: Punkte des Lassos in px der Folie (relativ mal Rahmengroesse)
    lassoPunkte: () => { const R = rahmen(); return lasso ? lasso.pfad.map(([x, y]) => [x * R.w, y * R.h]) : null; },
    breite: () => striche().length ? striche()[striche().length - 1].breite * einheiten() : null,
    breiten: () => striche().map(s => Math.round(s.breite * einheiten() * 100) / 100),   // fuer Tests: alle Striche, px bei 1600
    // fuer Tests: Punkte des letzten Strichs in px der Folie (relativ mal Rahmengroesse)
    punkte: () => { const R = rahmen(); return striche().length ? striche()[striche().length - 1].pkte.map(([x, y]) => [x * R.w, y * R.h]) : null; },
    // fuer Tests: Lineal der aktuellen Folie (x, y: Mitte des Bands in px wie getBoundingClientRect; winkel 0-180 Grad;
    // anker: Kante, die beim Zoomen liegen bleibt; dicke und cm in px der Seite); mit Angaben setzen (fehlende bleiben)
    lineal(neu) {
      const r = flaeche.getBoundingClientRect();
      if (neu) {
        const R = rahmen(), z = lineal() || (lineale.set(folie(), {an: false, x: (W / 2 - R.x0) / R.w, y: (H / 2 - R.y0) / R.h,
          winkel: 0, anker: 0}), lineal());
        const m = linealMitte(z);
        if ('an' in neu) z.an = neu.an;
        if ('winkel' in neu) z.winkel = neu.winkel;
        if ('anker' in neu) z.anker = neu.anker;
        mitteSetzen(z, 'x' in neu ? neu.x - r.left : m.cx, 'y' in neu ? neu.y - r.top : m.cy);
        linealMalen(); markieren();
      }
      const z = lineal(), m = z && linealMitte(z);
      return {an: Boolean(z && z.an), sichtbar: Boolean(linealLage()), x: z ? r.left + m.cx : null, y: z ? r.top + m.cy : null,
        winkel: z ? grad(z.winkel) : null, anker: z ? z.anker || 0 : null, dicke: LINEAL_PX / zoom(), cm: rahmen().cm};
    },
    // fuer TafelSpeicher: alle Folien mit Schrift [[Folien-Element, Striche]] bzw. gemerkte Schrift vor die Folie legen
    alle: () => [...seiten].filter(([, l]) => l.length), markerFarbe,
    laden(f, liste) { seiten.set(f, liste.concat(seiten.get(f) || [])); if (f === folie()) malen(); },
    // Seite verschwindet (myNotes: Dokument geschlossen): Striche, Verlauf und Lineal vergessen
    entfernen(f) { seiten.delete(f); verlaeufe.delete(f); lineale.delete(f); if (f === folie()) malen(); }};

  /* Rahmen der aktuellen Folie (Wirt-Vertrag TafelFolien.basis, siehe tinte/README.md), umgerechnet in px der
     Zeichenflaechen: Ein Punkt [x, y] (relativ) liegt bei [x0 + x * w, y0 + y * h], eine Strichbreite b ist b * w px.
     Tafelbild: der Folienbereich; auf Blatt-Folien (scrollen nach unten, bis 3 x) um den Scrollversatz verschoben,
     damit die Schrift mit dem karierten Papier wandert. myNotes: die PDF-Seite. bl, bo: Ursprung in Client-px.
     cm: px je cm am Lineal (= ein Kaestchen); e: px je Einheit der DICKEN (LINEAL_CM Einheiten je cm). */
  const einheiten = () => LINEAL_CM * window.TafelFolien.cmBreite(folie());   // Einheiten der DICKEN auf Rahmenbreite
  function rahmen() {
    const b = window.TafelFolien.basis(folie()), r = bereich.getBoundingClientRect(), w = b.breite || 1;
    const cm = w / window.TafelFolien.cmBreite(folie());
    return {x0: b.links - r.left, y0: b.oben - r.top, w, h: b.hoehe || 1, bl: b.links, bo: b.oben, cm, e: cm / LINEAL_CM};
  }
  const pos = (e, R = rahmen()) => [(e.clientX - R.bl) / R.w, (e.clientY - R.bo) / R.h];
  /* Glaetten wie in Goodnotes, schon beim Schreiben (gespeichert wird, was man sieht; nichts aendert sich danach).
     Safari meldet den Pencil auf ein Raster von 1/devicePixelRatio Client-px (iPad: 0,5 px, gemessen an Strichen aus
     der NAS-Sicherung); hineingezoomt ist das eine sichtbare Treppe, dazu kleine Haken beim Aufsetzen und Abheben.
     Zwei Schritte je gemeldetem Punkt, in px des Rahmens (folgen dem Scrollen), unabhaengig von der Zahl der Punkte
     je Sekunde (Pencil 240 Hz, Maus 60 Hz, Tests):
     1. Totzone (Seil): Der Punkt q folgt der Stiftspitze erst, wenn sie weiter als r weg ist, und bleibt dann r hinter
        ihr. Zittern und Haken unter r verschwinden ganz.
     2. Glaettung ueber den Weg: f rueckt um den Anteil 1 - exp(-s / L) auf q zu (s: wie weit q gerade gerueckt ist),
        also ein gleitender Mittelwert ueber etwa L px Weg, nicht ueber eine Zeit.
     Gespeichert wird f (erst ab GLATT_SCHRITT Abstand zum letzten gespeicherten Punkt: Bruchteile eines Pixels sind
     nur Rauschen und machen winzige Wenden, siehe stueck); beim Absetzen kommt q als letzter Punkt dazu (das Ende ist bis auf r da, wo der Stift abhob).
     r und L gelten in px auf dem Bildschirm (hineingezoomt kleiner in Client-px), aber nie unter dem Raster des
     Pencils (GLATT_MIN_*). Mehr kostet es nicht: ein paar Rechenschritte je Punkt, gezeichnet wird wie bisher.
     Ausprobiert an echten Strichen (Test/Hallo/Welt, 2,8 x gezoomt und 1 x): kleineres L laesst die Treppe stehen,
     groesseres rundet bei kleiner Schrift Ecken (W, e) sichtbar ab und laesst den Strich der Spitze nachlaufen; ohne
     q am Ende fehlen Haekchen am Strichende (a, l). */
  const GLATT_R = 1, GLATT_L = 4, GLATT_MIN_R = .6, GLATT_MIN_L = 2.25;
  const GLATT_SCHRITT = .3;                                // gespeichert wird erst ab .3 px Bildschirm Abstand   // 11.12.: zuerst .75/2,5/.5/1,5, war zu schwach
  let glatt = null;                                        // {q, f, zuletzt: [x, y] px des Rahmens, r, L, schritt, bewegt}
  function glattAnfang(e, R) {
    const z = zoom(), p = [e.clientX - R.bl, e.clientY - R.bo];
    glatt = {q: p, f: p, r: Math.max(GLATT_R / z, GLATT_MIN_R), L: Math.max(GLATT_L / z, GLATT_MIN_L), bewegt: false,
      schritt: GLATT_SCHRITT / z, zuletzt: p};
  }
  function glaetten(e, R) {                                // -> naechster Punkt des Strichs (relativ) oder null
    const g = glatt, x = e.clientX - R.bl, y = e.clientY - R.bo, d = Math.hypot(x - g.q[0], y - g.q[1]);
    if (d <= g.r) return null;
    const k = 1 - g.r / d, sx = (x - g.q[0]) * k, sy = (y - g.q[1]) * k, a = 1 - Math.exp(-Math.hypot(sx, sy) / g.L);
    g.q = [g.q[0] + sx, g.q[1] + sy];
    g.f = [g.f[0] + a * (g.q[0] - g.f[0]), g.f[1] + a * (g.q[1] - g.f[1])];
    if (Math.hypot(g.f[0] - g.zuletzt[0], g.f[1] - g.zuletzt[1]) < g.schritt) return null;   // winziger Schritt: nichts Neues
    g.bewegt = true; g.zuletzt = g.f;
    return [g.f[0] / R.w, g.f[1] / R.h];
  }
  const glattEnde = R => [glatt.q[0] / R.w, glatt.q[1] / R.h];   // Stiftspitze bis auf r
  // Scrollen: Die Ebenen scrollen mit (streifenSetzen); neu gemalt wird nur, wenn der Streifen nicht mehr reicht, das
  // Lineal (deckt nur den sichtbaren Teil) wenn es nicht mehr reicht; die Auswahl-Leiste liegt im Folienbereich.
  document.addEventListener('scroll', e => {               // auch auf tmp-Folien (scroll steigt nicht auf: capture)
    if (e.target !== window.TafelFolien.scroller()) return;
    if (!streifenPasst()) { malen(); return; }
    if (linealLage() && !linealPasst()) linealMalen();
    leisteSetzen();
  }, true);
  const radius = R => DICKEN.radierer[dicke.radierer] * R.e;
  function radieren(e, R = rahmen(), weg = []) {   // der Weg seit der letzten Meldung (strich.zuletzt) wischt; -> weg
    const p = pos(e, R), vor = strich.zuletzt || p, r = radius(R);
    strich.zuletzt = p;
    const liste = striche(), rest = liste.filter(s => !beruehrt(s, vor, p, r + s.breite * R.w / 2, R) || !weg.push(s));
    if (rest.length !== liste.length) setzen(rest);
    return weg;
  }
  /* Gerade Linie wie in Goodnotes: Bleibt der Stift am Ende eines Strichs liegen (GERADE_MS, dabei hoechstens RUHE_PX
     bewegt), wird der Strich zur geraden Linie vom Anfang bis zur Stiftspitze. Nur wenn er ungefaehr gerade war
     (Abstand zur Verbindungslinie hoechstens 12 % ihrer Laenge, nie weiter als RUECK_MAX zurueck, also nicht hin und
     her) und nicht zu kurz:
     Handschrift mit Pausen bleibt, wie sie ist; nie wird eine Kurve daraus (Goodnotes macht Boegen). Danach zieht der
     Stift das Ende der Linie mit, bis er abgesetzt wird. Stift und Textmarker; Pencil und Maus.
     Einrasten (einrasten): Liegt ein Ende hoechstens ECKE_PX neben dem Ende einer anderen geraden Linie (Strich mit zwei
     Punkten, gleiche Art), geht es genau dorthin – Ecken von Figuren schliessen sich (der Anfang beim Begradigen, das
     Ende immer). Sonst waagrecht/senkrecht, wenn das Ende hoechstens RASTER_PX daneben liegt und hoechstens RASTER_GRAD:
     die Hand weicht in px ab, nicht in Grad – kurze Linien rasten bis 8 Grad ein, eine 300 px lange nur noch bis gut 2,
     leicht schraege Seiten eines Dreiecks bleiben schraeg. Beim Weiterziehen nur noch RASTER_PX_ZIEHEN; bis der Stift
     sich nach dem Begradigen mehr als RUHE_PX bewegt, bleibt das Ende, wie es eingerastet ist (kein Flackern).
     Bisher schiefgegangen: 8 Grad fuer jede Laenge – eine 5-8 Grad schraege Dreiecksseite war nicht zu zeichnen.
     Bisher schiefgegangen: 600 ms Ruhe. Auf dem iPad endet ein ruhender Pencil nach etwa 0,5 s oft mit pointercancel
     (iOS-Langdruck), dann wurde nie etwas gerade. Darum kuerzer, und ein pointercancel nach RUHE_MIN_MS Ruhe zaehlt
     wie abgewartet. Mit ?stift-diagnose in der Adresse zeigt ein Kaestchen unten links, wie der letzte Strich endete.
     Auch schiefgegangen: die Weglaenge (hoechstens 1,25-mal die Verbindungslinie) als Mass fuer hin und her. Der Pencil
     meldet Hunderte leicht verrauschte Punkte (1-2 px), das Rauschen summiert sich: sichtbar gerade Striche kamen auf
     1,3-1,75 (Diagnose vom iPad). Der groesste Rueckweg entlang der Linie summiert nichts, Rauschen bleibt bei ~10 px.
     Der Zustand (ruhe) liegt nicht am Strich: TafelSpeicher und Lasso kopieren Striche mit allen Feldern. */
  const GERADE_MS = 450, RUHE_MIN_MS = 200, RUHE_PX = 6, RASTER_GRAD = 8, RASTER_PX = 12, RASTER_PX_ZIEHEN = 6, ECKE_PX = 15;
  const RUECK_MAX = l => Math.max(20, .15 * l);              // erlaubter Rueckweg in px bei Linienlaenge l
  let ruhe = null;                                         // {pkt: wo der Stift zur Ruhe kam, seit, timer}
  let gerade = null;                                       // der Strich, der gerade zur Linie wurde (bis zum Absetzen)
  let geradeAb = null;                                     // wo der Stift beim Begradigen war (null: zieht schon)
  let rast = '';                                           // wie das Ende zuletzt einrastete (fuer die Diagnose)
  let pruefung = '';                                       // Ergebnis von begradigen (fuer die Diagnose)
  const diagnose = /[?&]stift-diagnose\b/.test(location.search) && document.body.appendChild(Object.assign(
    document.createElement('div'), {style: 'position:fixed;left:8px;bottom:8px;z-index:9999;pointer-events:none;' +
      'background:rgba(0,0,0,.78);color:#fff;font:12px/1.4 ui-monospace,monospace;padding:6px 8px;border-radius:6px;white-space:pre'}));
  /* Diagnose des Lassos (nur mit ?stift-diagnose): Das Kaestchen nennt die Fassung des Codes. Jedes Lasso wird
     aufgezeichnet: alle Meldungen des Stifts (mit den zusammengefassten), die Punkte des Lassos, welche Punkte jeweils
     zusammen gezeichnet wurden (lassoWeiter), wann die Schrift ganz neu gemalt wurde, die Groessen der Flaeche und je
     ein Bild der Schriftflaeche um das Lasso: beim Absetzen (stueckweise gemalt) und fertig (neu gemalt). "Diagnose
     sichern" gibt das letzte Lasso als Datei (iPad: Teilen-Menue). Anlass: Die zweifarbige Linie zerfiel auf dem iPad
     trotz dreier Fixes, Chromium und WebKit unter Linux zeigen es nicht (Dez. 2026). */
  const FASSUNG = 'tinte 2026-12-19 · Lasso: Muster selbst gerechnet, Punkte ab 3 px, doppelte Meldungen weg · Diagnose 2';
  let letztesProtokoll = null;
  const diagnoseKnopf = diagnose && document.body.appendChild(Object.assign(document.createElement('button'), {
    type: 'button', textContent: 'Diagnose sichern', hidden: true,
    style: 'position:fixed;left:8px;bottom:120px;z-index:9999;font:15px system-ui,sans-serif;padding:8px 12px;' +
      'border-radius:8px;border:0;background:#0f3d4a;color:#fff'}));
  if (diagnose) {
    diagnose.textContent = FASSUNG;
    diagnoseKnopf.addEventListener('click', async () => {
      if (!letztesProtokoll) return;
      const name = 'lasso-diagnose-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
      const datei = new File([JSON.stringify(letztesProtokoll)], name, {type: 'application/json'});
      if (navigator.canShare && navigator.canShare({files: [datei]})) {
        try { await navigator.share({files: [datei]}); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(datei), download: name});
      document.body.appendChild(a); a.click(); a.remove();
    });
  }
  function flaecheDaten() {
    const r = schriftFlaeche.getBoundingClientRect(), t = ctx.getTransform();
    return {BW, BH, ST, zr, breite: schriftFlaeche.width, hoehe: schriftFlaeche.height,
      rect: [r.left, r.top, r.width, r.height], transform: [t.a, t.b, t.c, t.d, t.e, t.f], lage: lage(),
      css: getComputedStyle(schriftFlaeche).transform, zoom: zoom(), dpr: window.devicePixelRatio,
      vv: vv ? [vv.scale, vv.offsetLeft, vv.offsetTop, vv.width, vv.height] : null};
  }
  function protokollStart(e) {
    if (!diagnose) return;
    protokoll = {fassung: FASSUNG, zeit: new Date().toISOString(), ua: navigator.userAgent, rahmen: rahmen(),
      flaeche: flaecheDaten(), meldungen: [], stuecke: [], malen: [], bilder: {}, doppelt: 0};
    meldungMerken(e);
  }
  function meldungMerken(e) {
    if (!protokoll) return;
    const l = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    protokoll.meldungen.push({typ: e.type, art: e.pointerType, t: e.timeStamp, x: e.clientX, y: e.clientY,
      c: l.map(c => [c.timeStamp, c.clientX, c.clientY])});
  }
  function schnappschuss(name) {             // Bild der Schriftflaeche um das Lasso (px der Flaeche)
    if (!protokoll || !lasso || !lasso.pfad.length) return;
    const Z = imStreifen(rahmen()), k = lassoPunkte(Z), rand = 12;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    k.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const X0 = Math.max(0, Math.floor((x0 - rand) * zr)), Y0 = Math.max(0, Math.floor((y0 - rand) * zr));
    const X1 = Math.min(schriftFlaeche.width, Math.ceil((x1 + rand) * zr)), Y1 = Math.min(schriftFlaeche.height, Math.ceil((y1 + rand) * zr));
    const w = Math.min(X1 - X0, 3000), h = Math.min(Y1 - Y0, 3000);
    const bild = {x: X0, y: Y0, w, h, flaeche: flaecheDaten(), pfad: lasso.pfad.slice(), auswahl: lasso.auswahl ? lasso.auswahl.length : null};
    if (w > 0 && h > 0) {
      const c = Object.assign(document.createElement('canvas'), {width: w, height: h});
      c.getContext('2d').drawImage(schriftFlaeche, X0, Y0, w, h, 0, 0, w, h);
      try { bild.png = c.toDataURL('image/png'); } catch (e) { bild.fehler = String(e); }
    }
    protokoll.bilder[name] = bild;
  }
  function protokollEnde(e) {
    if (!protokoll) return;
    meldungMerken(e);
    schnappschuss('fertig');
    letztesProtokoll = protokoll; protokoll = null;
    const p = letztesProtokoll, punkte = (p.bilder.gezogen || p.bilder.fertig || {pfad: []}).pfad.length;
    diagnose.textContent = `${FASSUNG}\nLasso: ${p.meldungen.length} Meldungen, ${punkte} Punkte, ` +
      `${p.stuecke.length} Stuecke, ${p.malen.length}x ganz neu gemalt, ${p.doppelt} doppelt`;
    diagnoseKnopf.hidden = false;
  }
  function ruhen(s) {                                      // nach jeder Bewegung des Strichs s
    const p = s.pkte[s.pkte.length - 1], R = rahmen();
    if (ruhe && Math.hypot((p[0] - ruhe.pkt[0]) * R.w, (p[1] - ruhe.pkt[1]) * R.h) <= RUHE_PX) return;   // zittert nur
    ruhig();
    ruhe = {pkt: p, seit: performance.now(), timer: setTimeout(() => { if (strich === s) begradigen(s); }, GERADE_MS)};
  }
  function ruhig() { if (ruhe) clearTimeout(ruhe.timer); ruhe = null; }
  function ecke(p, s, ausser) {                            // naechstes Ende einer anderen geraden Linie (oder null)
    let beste = null, d0 = ECKE_PX;
    const R = rahmen();
    striche().forEach(o => {
      if (o === s || o.bild || o.pkte.length !== 2 || !o.marker !== !s.marker) return;
      o.pkte.forEach(q => {
        const d = Math.hypot((q[0] - p[0]) * R.w, (q[1] - p[1]) * R.h);
        if (d <= d0 && !(ausser && q[0] === ausser[0] && q[1] === ausser[1])) { d0 = d; beste = q; }
      });
    });
    return beste && [beste[0], beste[1]];
  }
  function einrasten(s, a, e, px) {                        // Endpunkt e der Linie ab a: Ecke, waagrecht, senkrecht, frei
    const q = ecke(e, s, a);
    if (q) { rast = 'Ecke'; return q; }
    const R = rahmen(), dx = (e[0] - a[0]) * R.w, dy = (e[1] - a[1]) * R.h;
    const tol = Math.min(px, Math.hypot(dx, dy) * Math.sin(RASTER_GRAD * Math.PI / 180));
    if (Math.abs(dy) <= tol && Math.abs(dy) <= Math.abs(dx)) { rast = 'waagrecht'; return [e[0], a[1]]; }
    if (Math.abs(dx) <= tol) { rast = 'senkrecht'; return [a[0], e[1]]; }
    rast = 'frei'; return [e[0], e[1]];
  }
  function begradigen(s) {
    const R = rahmen(), p = s.pkte, a = p[0], e = s === strich && glatt && glatt.bewegt ? glattEnde(R) : p[p.length - 1];
    const lx = (e[0] - a[0]) * R.w, ly = (e[1] - a[1]) * R.h, l = Math.hypot(lx, ly);
    if (l < 30 * R.e) { pruefung = `zu kurz (${l.toFixed(0)} px)`; return; }   // Punkt oder kurzes Haekchen
    // Abstand quer zur Linie; Rueckweg: wie weit der Stift entlang der Linie hinter seinen weitesten Punkt zurueckging
    let abstand = 0, rueck = 0, weitest = 0;
    for (let i = 1; i < p.length; i++) {
      const dx = (p[i][0] - a[0]) * R.w, dy = (p[i][1] - a[1]) * R.h;
      abstand = Math.max(abstand, Math.abs(lx * dy - ly * dx) / l);
      const t = (lx * dx + ly * dy) / l;
      weitest = Math.max(weitest, t); rueck = Math.max(rueck, weitest - t);
    }
    pruefung = `Abstand ${(100 * abstand / l).toFixed(1)} % (max 12), zurück ${rueck.toFixed(0)} px (max ${RUECK_MAX(l).toFixed(0)})`;
    if (abstand > .12 * l || rueck > RUECK_MAX(l)) { pruefung = 'krumm: ' + pruefung; return; }
    pruefung = 'GERADE: ' + pruefung;
    gerade = s; geradeAb = e;
    const start = ecke(a, s);
    linieZiehen(s, e, RASTER_PX, start);
    if (start) rast = 'Anfang an Ecke, Ende ' + rast;
  }
  function linieZiehen(s, ende, px, start) {              // gerade Linie neu zeichnen, Ende bei ende (start: neuer Anfang)
    const a = start || s.pkte[0];
    linieSetzen(s, [a, einrasten(s, a, ende, px)]);
  }
  function linieSetzen(s, pkte) {                         // Strich s wird zur Linie pkte = [a, b]; nur das Noetige neu malen
    const alt = s.pkte;
    s.pkte = pkte;
    if (!s.marker) { liveZeigen(s, true); return; }        // Stift: auf die Live-Flaeche (einmal die Schrift ohne ihn)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    alt.concat(s.pkte).forEach(([x, y]) => {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    });
    const R = rahmen(), r = s.breite * R.w / 2 + 2;
    markerNeu(R.x0 + x0 * R.w - r, R.y0 + y0 * R.h - r, R.x0 + x1 * R.w + r, R.y0 + y1 * R.h + r, R);
  }
  /* Lineal wie in Goodnotes: ein durchscheinendes Band (laenger als die Folie), Strichskala an beiden Kanten (mm, 5 mm,
     cm), cm-Zahlen von der 0 in der Mitte aus, dort ein Kreis mit dem Winkel (ganzzahlig, 0-180 Grad, gegen den
     Uhrzeigersinn, kein Einrasten). Knopf in der Leiste schaltet es je Folie an/aus.
     Massstab: 1 cm = ein Kaestchen = LINEAL_CM Einheiten der DICKEN; wie viele cm der Rahmen breit ist, sagt der
     Wirt (cmBreite: Seiten und Blaetter quer 36 Kaestchen breit, hoch 26 - nicht die echte Groesse eines PDFs). Eine
     Strecke misst auf iPad, Beamer und im PDF gleich viel; beim Hineinzoomen waechst die Skala mit. Das Band bleibt auf
     dem Bildschirm LINEAL_PX dick (wie in Goodnotes), darum ist alles Uebrige in Bildschirm-px / zoom().
     Je Folie (Map am Folien-Element wie seiten): an/aus, Mitte (relativ zum Rahmen wie die Striche) und Winkel.
     Stift aus: unsichtbar und ohne Wirkung. Nicht im TafelSpeicher (dessen Format teilt sich mit offline.js) und nicht
     im PDF.
     Finger (iPad): Beginnt der erste Finger auf dem Band, gehoert die Geste dem Lineal (touchstart/touchmove mit
     preventDefault, im capture von document: der zweite Finger darf irgendwo landen). Ein Finger verschiebt, zwei
     drehen um ihre Mitte (Winkel aus der Verbindungslinie, keine Skalierung). Blatt-Scrollen und Blaettern lassen
     Gesten mit defaultPrevented in Ruhe. Finger daneben: alles wie bisher. Pencil und Maus verschieben es nie.
     Zeichnen: Setzen Stift oder Textmarker auf dem Band oder hoechstens LINEAL_FANG daneben an, laeuft der Strich an
     der naechsten Kante (aussen anliegend) und kann sie nicht mehr verlassen: eine gerade Linie mit zwei Punkten
     (Radierer, Lasso, Ecken und Speichern wie bei jeder geraden Linie) ueber alle Projektionen des Stifts auf die Kante.
     Projektionen summieren kein Rauschen. Radierer und Lasso arbeiten durch das Lineal hindurch.
     Zustand (linie, geste) nicht am Strich: TafelSpeicher und Lasso kopieren Striche mit allen Feldern. */
  const LINEAL_PX = 152,   /* doppelt so breit wie zuerst (76): mit dem Finger leichter zu fassen */
    LINEAL_FANG = 25, LINEAL_CM = 50;
  // Folien-Element -> {an, x, y, winkel (Grad), anker}. x, y: der Ankerpunkt (relativ wie die Striche): die Mitte der
  // Kante, an der zuletzt gezeichnet wurde (anker -1 oben / +1 unten bezogen auf n), vorher die Mitte des Bands (0).
  // Beim Zoomen wird das Band auf dem Bildschirm gleich dick, in der Folie also schmaler: Die Anker-Kante bleibt liegen,
  // die Linie, die man an ihr gezogen hat, liegt weiter an. Frueher blieb die Mitte liegen und beide Kanten rueckten
  // beim Hineinzoomen nach innen - das Lineal lag nicht mehr an der Linie (Bildschirmaufnahme vom iPad).
  const lineale = new Map();
  const lineal = () => lineale.get(folie());
  let linie = null;                                        // Strich am Lineal: {s, o: Kante (relativ), u, t0, t1, kante, winkel}
  let geste = null;                                        // Finger auf dem Lineal: {ids, basis}
  const grad = w => Math.round(((w % 180) + 180) % 180) % 180;
  function linealMitte(z) {                                // Mitte des Bands in px der Flaeche und halbe Dicke
    const a = z.winkel * Math.PI / 180, n = [Math.sin(a), Math.cos(a)], h = LINEAL_PX / 2 / zoom(), k = z.anker || 0;
    const R = rahmen();
    return {cx: R.x0 + z.x * R.w - n[0] * k * h, cy: R.y0 + z.y * R.h - n[1] * k * h, n, h};
  }
  function mitteSetzen(z, cx, cy) {                        // Mitte in px der Flaeche -> Ankerpunkt (Anker-Kante bleibt)
    const a = z.winkel * Math.PI / 180, n = [Math.sin(a), Math.cos(a)], h = LINEAL_PX / 2 / zoom(), k = z.anker || 0;
    const R = rahmen();
    z.x = (cx + n[0] * k * h - R.x0) / R.w; z.y = (cy + n[1] * k * h - R.y0) / R.h;
  }
  function linealLage() {                                  // sichtbares Lineal der Folie in px der Flaeche, sonst null
    const z = lineal();
    if (!an || !z || !z.an) return null;
    const a = z.winkel * Math.PI / 180, m = linealMitte(z);
    return {cx: m.cx, cy: m.cy, u: [Math.cos(a), -Math.sin(a)], n: m.n, h: m.h};
  }
  const quer = (g, x, y) => (x - g.cx) * g.n[0] + (y - g.cy) * g.n[1];
  // Sichtbarer Ausschnitt in Client-Koordinaten (wie getBoundingClientRect). Nicht vv.offsetLeft - r.left: Auf dem
  // iPad (Safari) passte das gezoomt nicht zusammen, die Linealflaeche lag um den Zoom-Versatz zu weit rechts unten und
  // das Lineal war nur noch in einem Rechteck zu sehen (Bildschirmaufnahme). pageLeft (Dokument) + Lage des Dokuments im
  // Client stimmt in beiden Modellen (Client relativ zum Layout- oder zum sichtbaren Viewport).
  function ausschnitt() {
    if (!vv) return {l: 0, t: 0, w: innerWidth, h: innerHeight};
    const d = document.documentElement.getBoundingClientRect();
    return {l: vv.pageLeft + d.left, t: vv.pageTop + d.top, w: vv.width, h: vv.height};
  }
  function linealSchalten() {
    const z = lineal();
    if (z) z.an = !z.an;
    else {                                                 // zuerst waagrecht in der Mitte des sichtbaren Ausschnitts
      const r = flaeche.getBoundingClientRect();
      const a = ausschnitt(), mx = a.l + a.w / 2, my = a.t + a.h / 2;
      const x = Math.min(W, Math.max(0, (mx - r.left) * W / (r.width || W))), y = Math.min(H, Math.max(0, (my - r.top) * H / (r.height || H)));
      const R = rahmen();
      lineale.set(folie(), {an: true, x: (x - R.x0) / R.w, y: (y - R.y0) / R.h, winkel: 0, anker: 0});
    }
    linealMalen();
  }
  // Die Linealflaeche deckt nur den sichtbaren Ausschnitt ab (beim Pinch-Zoom: visualViewport), dafuer in voller
  // Aufloesung (devicePixelRatio x Zoom): Zahlen und Striche bleiben auch stark gezoomt scharf. Frueher deckte sie die
  // ganze Folie ab; mit der Grenze von ~12 Mio. Pixeln hatte sie gezoomt nur ein Drittel der noetigen Aufloesung.
  function linealPasst() {                  // deckt die Linealflaeche beim Scrollen den sichtbaren Teil noch mit Rand ab?
    if (linealFlaeche.width <= 1) return false;
    const c = linealFlaeche.getBoundingClientRect(), z = schriftFlaeche.getBoundingClientRect();
    const b = bereich.getBoundingClientRect(), a = ausschnitt(), rand = a.h / 10;
    const oben = Math.max(b.top, a.t), unten = Math.min(b.bottom, a.t + a.h);
    return (c.top <= oben - rand || c.top <= z.top + 1) && (c.bottom >= unten + rand || c.bottom >= z.bottom - 1);
  }
  function linealMalen() {
    const g = linealLage(), c = lctx;
    if (!g) { if (linealFlaeche.width > 1) linealFlaeche.width = linealFlaeche.height = 1; return; }   // Speicher frei
    const r = bereich.getBoundingClientRect(), o = lage();
    // sichtbarer Teil der Folienflaeche in ihren px, mit 25 % Rand: beim Zoomen, Verschieben und Scrollen ist schon
    // etwas da, bevor neu gezeichnet wird (linealPasst); nie ueber den Streifen hinaus (er liegt mit ihm im Blatt)
    const a = ausschnitt(), mx = a.w / 4, my = a.h / 4;
    const x0 = Math.max(0, o.x, Math.floor(a.l - mx - r.left)), y0 = Math.max(o.y, Math.floor(a.t - my - r.top));
    const x1 = Math.min(W, o.x + BW, Math.ceil(a.l + a.w + mx - r.left)), y1 = Math.min(o.y + BH, Math.ceil(a.t + a.h + my - r.top));
    if (x1 - x0 < 1 || y1 - y0 < 1) { linealFlaeche.width = linealFlaeche.height = 1; return; }
    const fw = x1 - x0, fh = y1 - y0, rr = Math.min((window.devicePixelRatio || 1) * zoom(), Math.sqrt(12e6 / (fw * fh)));
    const bw = Math.round(fw * rr), bh = Math.round(fh * rr), st = linealFlaeche.style;
    // Lage im Blatt wie der Streifen (der liegt bei 0, ST und hier bei o)
    st.left = x0 - o.x + 'px'; st.top = y0 - o.y + ST + 'px'; st.width = fw + 'px'; st.height = fh + 'px';
    if (linealFlaeche.width !== bw || linealFlaeche.height !== bh) { linealFlaeche.width = bw; linealFlaeche.height = bh; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, bw, bh);
    const w = lineal().winkel, px = 1 / zoom(), h = g.h, cm = rahmen().cm, mm = cm / 10;
    let d = ((w % 180) + 180) % 180;                       // gezeichnet zwischen -90 und 90 Grad: Zahlen nie kopfueber
    if (d > 90) d -= 180;
    const b = d * Math.PI / 180, ux = Math.cos(b), uy = -Math.sin(b), sx = bw / fw, sy = bh / fh;
    c.setTransform(sx, 0, 0, sy, -x0 * sx, -y0 * sy); c.translate(g.cx, g.cy); c.rotate(-b);
    // sichtbarer Teil des (unendlich langen) Bands: die Ecken des Ausschnitts auf seine Laengsrichtung projiziert
    const t = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => (x - g.cx) * ux + (y - g.cy) * uy);
    const t0 = Math.min(...t) - 2, t1 = Math.max(...t) + 2;
    c.fillStyle = 'rgba(226, 228, 233, .6)'; c.fillRect(t0, -h, t1 - t0, 2 * h);
    c.lineWidth = Math.max(px, 1 / rr);                    // 1 Bildschirm-px, aber nie duenner als ein Pixel der Flaeche
    c.strokeStyle = 'rgba(40, 44, 52, .45)';
    c.beginPath(); c.moveTo(t0, -h + px / 2); c.lineTo(t1, -h + px / 2); c.moveTo(t0, h - px / 2); c.lineTo(t1, h - px / 2); c.stroke();
    c.strokeStyle = '#3a3f47'; c.beginPath();
    for (let i = Math.ceil(t0 / mm); i <= t1 / mm; i++) {  // mm kurz, 5 mm mittel, cm lang (mm nur, wenn sie nicht verschwimmen)
      const l = i % 10 === 0 ? 20 : i % 5 === 0 ? 13 : mm / px >= 3 ? 8 : 0;
      if (!l) continue;
      c.moveTo(i * mm, -h); c.lineTo(i * mm, -h + l * px); c.moveTo(i * mm, h); c.lineTo(i * mm, h - l * px);
    }
    c.stroke();
    c.fillStyle = '#2b3038'; c.font = `${13 * px}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let k = Math.ceil(t0 / cm); k <= t1 / cm; k++) c.fillText(String(Math.abs(k)), k * cm, -h + 31 * px);
    c.beginPath(); c.arc(0, 0, 19 * px, 0, 2 * Math.PI);  // Winkel im Kreis unter der 0
    c.fillStyle = 'rgba(255, 255, 255, .92)'; c.fill(); c.stroke();
    c.fillStyle = '#1b1f24'; c.font = `600 ${13 * px}px system-ui, sans-serif`; c.fillText(grad(w) + '°', 0, .5 * px);
  }
  // Zeichnen am Lineal: Kante (relativ, schon um die halbe Strichbreite nach aussen versetzt) und Projektionen darauf
  // (l.w, l.h: Rahmengroesse beim Ansetzen; u ist eine Richtung in px)
  const projektion = (l, p) => (p[0] - l.o[0]) * l.w * l.u[0] + (p[1] - l.o[1]) * l.h * l.u[1];
  const punktAuf = (l, t) => [l.o[0] + l.u[0] * t / l.w, l.o[1] + l.u[1] * t / l.h];
  function amLineal(g, s, p) {                             // setzt s im Fangbereich an? -> Zustand fuer linie, sonst null
    const R = rahmen(), q = quer(g, R.x0 + p[0] * R.w, R.y0 + p[1] * R.h);
    if (Math.abs(q) > g.h + LINEAL_FANG / zoom()) return null;
    const k = q < 0 ? -1 : 1, d = k * (g.h + s.breite * R.w / 2);
    const z = lineal();
    if (z.anker !== k) { z.anker = k; mitteSetzen(z, g.cx, g.cy); }   // diese Kante bleibt beim Zoomen liegen
    const l = {s, o: [(g.cx + g.n[0] * d - R.x0) / R.w, (g.cy + g.n[1] * d - R.y0) / R.h], w: R.w, h: R.h, u: g.u, kante: k,
      winkel: grad(lineal().winkel)};
    l.t0 = l.t1 = projektion(l, p);
    s.pkte = [punktAuf(l, l.t0)];
    return l;
  }
  // Finger verschieben und drehen das Lineal (siehe oben)
  const fingerPx = t => { const r = flaeche.getBoundingClientRect();
    return [(t.clientX - r.left) * W / (r.width || W), (t.clientY - r.top) * H / (r.height || H)]; };
  const fingerVon = (e, id) => [...e.touches].find(t => t.identifier === id);
  function gesteBasis(e) {                                 // Lage beim Aufsetzen/Abheben eines Fingers: neu bezogen
    const z = lineal(), m = linealMitte(z);
    geste.basis = {p: geste.ids.map(id => fingerPx(fingerVon(e, id))), cx: m.cx, cy: m.cy, winkel: z.winkel};
  }
  document.addEventListener('touchstart', e => {
    const neu = [...e.changedTouches].filter(t => t.touchType !== 'stylus');
    if (geste) {
      if (e.cancelable) e.preventDefault();
      if (geste.ids.length < 2 && neu.length) { geste.ids.push(neu[0].identifier); gesteBasis(e); }   // zweiter Finger: drehen
      return;
    }
    const g = linealLage();
    if (!g || !neu.length || e.target !== flaeche || [...e.touches].filter(t => t.touchType !== 'stylus').length !== 1) return;
    const [x, y] = fingerPx(neu[0]);
    if (Math.abs(quer(g, x, y)) > g.h) return;
    if (e.cancelable) e.preventDefault();
    geste = {ids: [neu[0].identifier]};
    gesteBasis(e);
  }, {capture: true, passive: false});
  document.addEventListener('touchmove', e => {
    if (!geste) return;
    if (e.cancelable) e.preventDefault();
    const z = lineal(), t = geste.ids.map(id => fingerVon(e, id));
    if (!z || !linealLage()) { geste = null; return; }
    if (t.some(f => !f)) return;
    const q = t.map(fingerPx), b = geste.basis;
    let cx = b.cx + q[0][0] - b.p[0][0], cy = b.cy + q[0][1] - b.p[0][1], w = b.winkel;
    if (q.length === 2) {                                  // um die Mitte der Finger drehen und mit ihr verschieben
      const m0 = [(b.p[0][0] + b.p[1][0]) / 2, (b.p[0][1] + b.p[1][1]) / 2], m = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
      const dw = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) - Math.atan2(b.p[1][1] - b.p[0][1], b.p[1][0] - b.p[0][0]);
      const rx = b.cx - m0[0], ry = b.cy - m0[1], co = Math.cos(dw), si = Math.sin(dw);
      cx = m[0] + rx * co - ry * si; cy = m[1] + rx * si + ry * co;
      w = b.winkel - dw * 180 / Math.PI;                   // Bildschirm: y nach unten, Winkel gegen den Uhrzeigersinn
    }
    z.winkel = ((w % 360) + 360) % 360;
    mitteSetzen(z, Math.min(W, Math.max(0, cx)), Math.min(H, Math.max(0, cy)));
    linealMalen();
  }, {capture: true, passive: false});
  const gesteEnde = e => {
    if (!geste) return;
    const weg = new Set([...e.changedTouches].map(t => t.identifier));
    geste.ids = geste.ids.filter(id => !weg.has(id));
    if (!geste.ids.length || e.type === 'touchcancel' || !lineal()) { geste = null; return; }
    gesteBasis(e);                                         // von zwei auf einen Finger: weiter verschieben
  };
  document.addEventListener('touchend', gesteEnde, true);
  document.addEventListener('touchcancel', gesteEnde, true);
  // Maus (Rechner/Beamer): Alt + Mausrad dreht das Lineal um seine Mitte (eine Raste = 5 Grad, Trackpad feiner; Rad
  // nach unten = im Uhrzeigersinn). Vor dem Mausrad des Blatts (das sonst scrollt): Ereignis endet hier.
  flaeche.addEventListener('wheel', e => {
    if (!e.altKey || e.ctrlKey || !linealLage()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const d = e.deltaY || e.deltaX, px = e.deltaMode === 1 ? d * 40 : e.deltaMode === 2 ? d * 800 : d;
    const z = lineal(), m = linealMitte(z);
    const w = Math.sign(px) * Math.min(5, Math.abs(px) / 10);   // Raste: je Browser 60-120 px -> immer 5 Grad
    z.winkel = (((z.winkel - w) % 360) + 360) % 360;
    mitteSetzen(z, m.cx, m.cy);
    linealMalen();
  }, {passive: false});

  // Wie in Goodnotes: Nur Apple Pencil (pointerType "pen") und Maus schreiben, markieren und radieren. Finger schreiben
  // nie, sie navigieren: ein oder zwei Finger verschieben, zwei Finger zoomen (touch-action: pan-x pan-y pinch-zoom).
  const schreibt = e => e.pointerType !== 'touch';
  let stiftUnten = false;                                  // Pencil liegt auf (fuer Browser ohne Touch.touchType)
  let tipp = null;                                         // Finger liegt auf, solange eine Auswahl steht (Tipp = abwaehlen)
  // Aufgesetzt auf etwas Anklickbarem (link.js; Finger erledigt link.js selbst): Erst wenn sich der Stift mehr als
  // einen Tipp weit bewegt, beginnt der Strich (ab dem Aufsetzpunkt, mit jedem Werkzeug); hebt er vorher ab, klickt
  // das Abheben es an. Eine Lasso-Auswahl liegt obenauf: Wer in ihr aufsetzt, verschiebt sie.
  // wartet (oben): das pointerdown, solange es noch ein Klick werden kann
  flaeche.addEventListener('pointerdown', e => {
    if (!schreibt(e)) {                                    // Finger: Browser verschiebt/zoomt
      tipp = an && lasso && lasso.auswahl && !tipp ? {id: e.pointerId, x: e.clientX, y: e.clientY} : null;   // 2. Finger: kein Tipp
      return;
    }
    if (!an || e.button > 0) return;
    e.preventDefault();
    if (e.pointerType === 'pen') stiftUnten = true;
    flaeche.setPointerCapture(e.pointerId);
    flaeche.classList.remove('klickbar');
    if (!(werkzeug === 'lasso' && getroffen(pos(e))) && window.TafelLink && TafelLink.unter(e.clientX, e.clientY, false)) {
      wartet = e; return;
    }
    aufsetzen(e);
  });
  /* Safari auf dem iPad liefert manche pointermove-Meldung des Pencils zweimal (gleiche Zeit, gleiche Punkte); die
     zusammengefassten Punkte der zweiten Lieferung beginnen wieder bei den aelteren. Verarbeitet wird darum nur, was
     neuer ist als die zuletzt verarbeitete Meldung (spaeter, oder gleich spaet an anderer Stelle: Tests erzeugen
     synthetische Meldungen schneller, als WebKit die Zeit aufloest).
     Bisher schiefgegangen: alles verarbeitet. Das Lasso lief bei jeder doppelten Meldung zurueck und wieder vor, weisse
     und dunkle Stuecke seiner Linie lagen uebereinander (Lasso-Diagnose vom iPad, Dez. 2026: 126 von 271 Meldungen
     doppelt, 232 Kehrtwenden im Pfad); gemalte Striche bekamen dieselben Rueckspruenge. */
  let zuletzt = null;                                      // {t, x, y}: letzte verarbeitete Meldung des Strichs
  function frisch(c) {
    if (zuletzt && (c.timeStamp < zuletzt.t || (c.timeStamp === zuletzt.t && c.clientX === zuletzt.x && c.clientY === zuletzt.y)))
      return false;
    zuletzt = {t: c.timeStamp, x: c.clientX, y: c.clientY};
    return true;
  }
  function aufsetzen(e) {                                  // der Strich (Lasso, Radierer, ...) beginnt bei e
    zuletzt = {t: e.timeStamp, x: e.clientX, y: e.clientY};
    if (werkzeug === 'lasso') {
      const p = pos(e);
      if (getroffen(p)) { anfassen(p); return; }           // in der Auswahl: verschieben
      // sonst: alte Auswahl weg, neues Lasso; ein Tipp ohne Auswahl (und ohne gerade geschlossenes "Einfügen") zeigt "Einfügen"
      strich = {lasso: true, einfuegen: !(lasso && lasso.auswahl) && einfuegenWeg !== e};
      lasso = {pfad: [p], auswahl: null, laenge: 0};
      flaeche.classList.remove('verschiebbar');
      protokollStart(e);
      malen('stift'); return;
    }
    if (werkzeug === 'radierer') {          // ein Wischen = ein Schritt fuers Rueckgaengigmachen (siehe absetzen)
      strich = {radierer: true, vorher: striche().slice()};
      zeiger = pos(e); stellenMalen(radieren(e)); kreisSetzen(); return;
    }
    pruefung = '';
    const R0 = rahmen(), p0 = pos(e, R0), u = einheiten();
    glattAnfang(e, R0);
    strich = werkzeug === 'marker' ? {farbe, marker: true, breite: DICKEN.marker[dicke.marker] / u, pkte: [p0]}
      : {farbe, breite: DICKEN.stift[dicke.stift] / u, pkte: [p0]};
    const g = linealLage();
    linie = g && amLineal(g, strich, p0);                  // im Fangbereich: der Strich laeuft an der Kante
    merken(striche().slice());
    striche().push(strich);
    weiter(strich, 0);
  }
  flaeche.addEventListener('pointermove', e => {
    if (!schreibt(e)) return;
    if (wartet && wartet.pointerId === e.pointerId) {      // auf Anklickbarem aufgesetzt: Klick oder doch ein Strich?
      if (TafelLink.getippt(wartet, e)) return;
      const e0 = wartet; wartet = null; aufsetzen(e0);
    }
    // Maus ohne Strich: ueber Anklickbarem zeigt der Zeiger, dass ein Klick durchgeht
    if (an && e.pointerType === 'mouse' && !strich && !e.buttons && window.TafelLink)
      flaeche.classList.toggle('klickbar', Boolean(TafelLink.unter(e.clientX, e.clientY, false)));
    if (an && werkzeug === 'radierer') { zeiger = pos(e); if (!strich) { kreisSetzen(); return; } }
    if (an && werkzeug === 'lasso' && !strich && lasso && lasso.auswahl && e.pointerType === 'mouse')
      flaeche.classList.toggle('verschiebbar', getroffen(pos(e)));   // Maus: Zeiger zeigt, wo man anfassen kann
    if (!strich) return;
    if (strich.lasso) meldungMerken(e);
    const alle = e.getCoalescedEvents ? e.getCoalescedEvents() : [], liste = (alle.length ? alle : [e]).filter(frisch);
    if (!liste.length) { if (protokoll) protokoll.doppelt++; return; }   // dieselbe Meldung noch einmal (Safari)
    const R = rahmen();
    if (strich.verschieben) { verschieben(pos(e, R)); return; }
    if (strich.lasso) {
      const p = lasso.pfad, ab = p.length - 1;
      (liste.length ? liste : [e]).forEach(c => {
        const q = pos(c, R), [x, y] = p[p.length - 1];
        if (Math.hypot((q[0] - x) * R.w, (q[1] - y) * R.h) >= LASSO_SCHRITT_PX) p.push(q);
      });
      if (p.length - 1 > ab) lassoWeiter(ab);
      return;
    }
    if (strich.radierer) {                   // alle Meldungen wischen, dann einmal nur die Stellen neu malen
      const weg = [];
      (liste.length ? liste : [e]).forEach(c => radieren(c, R, weg));
      stellenMalen(weg); kreisSetzen(R); return;
    }
    if (linie && linie.s === strich) {       // am Lineal: alle Projektionen auf die Kante, die Linie reicht ueber alle
      (liste.length ? liste : [e]).forEach(c => {
        const t = projektion(linie, pos(c, R));
        linie.t0 = Math.min(linie.t0, t); linie.t1 = Math.max(linie.t1, t);
      });
      if (linie.t1 - linie.t0 >= .5) linieSetzen(strich, [punktAuf(linie, linie.t0), punktAuf(linie, linie.t1)]);
      return;
    }
    if (gerade === strich) {                 // gerade Linie: Stift zieht das Ende (erst, wenn er sich wirklich bewegt)
      const p = pos(e, R);
      if (geradeAb && Math.hypot((p[0] - geradeAb[0]) * R.w, (p[1] - geradeAb[1]) * R.h) <= RUHE_PX) return;
      geradeAb = null; linieZiehen(strich, p, RASTER_PX_ZIEHEN); return;
    }
    const ab = strich.pkte.length - 1;
    (liste.length ? liste : [e]).forEach(c => { const p = glaetten(c, R); if (p) strich.pkte.push(p); });
    weiter(strich, ab);
    ruhen(strich);
  });
  const absetzen = e => {
    if (!schreibt(e)) {                    // Finger-Tipp (kaum bewegt, nicht vom Browser uebernommen) ausserhalb: abwaehlen
      if (tipp && tipp.id === e.pointerId && e.type === 'pointerup' && !geste &&
          Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) < 12 && !getroffen(pos(e))) abwaehlen();
      if (tipp && tipp.id === e.pointerId) tipp = null;
      return;
    }
    if (e.pointerType === 'pen') stiftUnten = false;
    if (wartet && wartet.pointerId === e.pointerId) {      // auf Anklickbarem nur getippt: anklicken
      const el = e.type === 'pointerup' && TafelLink.getippt(wartet, e) && TafelLink.unter(e.clientX, e.clientY, false);
      wartet = null;
      if (el) TafelLink.klicken(el, e.clientX, e.clientY);
      if (e.pointerType !== 'mouse' && zeiger) { zeiger = null; kreisSetzen(); }
      return;
    }
    if (strich && strich.lasso) {            // setzt man vor dem Startpunkt ab, schliesst sich das Lasso von selbst
      const p = lasso.pfad, R = rahmen(), getippt = p.every(([x, y]) => Math.hypot((x - p[0][0]) * R.w, (y - p[0][1]) * R.h) < 8);
      const b = getippt && bildBei(p[0]);
      schnappschuss('gezogen');
      if (b) { lasso = {pfad: rechteck(b.pkte), auswahl: [b], laenge: 0}; malen('stift'); }   // Tipp auf ein Bild
      else {
        auswaehlen();
        if (getippt && strich.einfuegen && ablage) einfuegenZeigen(p[0]);
      }
      protokollEnde(e);
    }
    else if (strich && strich.verschieben) { if (strich.dx || strich.dy) merken(strich.vorher); }
    else if (strich && strich.radierer) { if (strich.vorher.length !== striche().length) merken(strich.vorher); }
    else if (strich && linie && linie.s === strich) {   // am Lineal: steht schon (kein Begradigen, kein Endstueck)
      if (diagnose) diagnose.textContent = `${e.type} (${e.pointerType}), Lineal: Kante ${linie.kante < 0 ? 'oben' : 'unten'}, ` +
        `${linie.winkel}°, ${Math.round(linie.t1 - linie.t0)} px lang`;
    }
    else if (strich) {
      const still = ruhe ? performance.now() - ruhe.seit : 0;
      // iOS bricht einen ruhenden Pencil ab (siehe oben): so gut wie abgewartet
      if (e.type === 'pointercancel' && gerade !== strich && still >= RUHE_MIN_MS) begradigen(strich);
      if (gerade !== strich) {               // Endstueck bis zum Endpunkt (geglaettet: dazu die Spitze, siehe glaetten)
        const ab = strich.pkte.length - 1;
        if (glatt && glatt.bewegt) strich.pkte.push(glattEnde(rahmen()));
        weiter(strich, ab, true);
      }
      if (diagnose) diagnose.textContent = `${e.type} (${e.pointerType}) nach ${still.toFixed(0)} ms Ruhe, ` +
        `${strich.pkte.length} Punkte\n${pruefung || 'nicht geprueft (Ruhe zu kurz)'}` + (gerade === strich ? `\nEnde: ${rast}` : '');
    }
    if (live && live === strich) festschreiben();          // weisser Stift, gerade Linie: auf die Schrift
    if (strich && !strich.lasso) geaendert();
    const verschoben = strich && strich.verschieben;
    strich = null; gerade = null; linie = null; glatt = null; ruhig();
    if (verschoben) leisteSetzen();          // nach dem Verschieben wieder da
    if (e.pointerType !== 'mouse' && zeiger) { zeiger = null; kreisSetzen(); } };
  flaeche.addEventListener('pointerup', absetzen);
  flaeche.addEventListener('pointerleave', e => {
    if (schreibt(e) && !strich) { zeiger = null; flaeche.classList.remove('klickbar'); kreisSetzen(); } });
  flaeche.addEventListener('pointercancel', absetzen);
  flaeche.addEventListener('contextmenu', e => { if (an) e.preventDefault(); });
  ['selectstart', 'dragstart'].forEach(t => flaeche.addEventListener(t, e => { if (an) e.preventDefault(); }));
  // Der Pencil loest nie eine Geste aus (Safari meldet ihn als Touch mit touchType "stylus"); Finger schon.
  const mitStift = e => stiftUnten || [...e.changedTouches].some(t => t.touchType === 'stylus');
  flaeche.addEventListener('touchstart', e => { if (an && e.cancelable && mitStift(e)) e.preventDefault(); }, {passive: false});
  flaeche.addEventListener('touchmove', e => { if (an && e.cancelable && mitStift(e)) e.preventDefault(); }, {passive: false});

  // Hineingezoomt (Pinch-Zoom): Die Werkzeuge (Stift samt Leiste, Laser, Vollbild) schweben oben rechts im sichtbaren
  // Ausschnitt und behalten ihre normale Groesse, damit man Stift, Farbe, Radierer und Laser auch beim Zoomen erreicht.
  /* Beim Zoomen zittert die Leiste auf dem iPad (bis 16 Bildschirm-Pixel je Bild): Safari zoomt in einem eigenen Prozess
     und zeigt das gezoomte Bild, bevor die Seite davon erfaehrt; jede Lage, die die Seite waehrend der Geste setzt, kommt
     ein Bild oder mehr zu spaet. CSS hat nichts, das am sichtbaren Ausschnitt haengt und nicht mitzoomt (sticky und fixed
     haengen am Layout). Versucht und auf dem iPad schlechter (Dez. 2026, Revert im git-Verlauf):
     (1) waehrend der Geste ausblenden: blinkt bei jeder Geste; (2) per CSS-Uebergang auf transform nachgleiten: zittert
     staerker (Uebergang und Safaris Nachfuehren gegeneinander, bis 50 px je Bild); (3) waehrend der Geste nicht anfassen,
     danach hingleiten: steht falsch, erscheint verspaetet. Ganz ruhig ginge es nur mit eigenem Zoom statt Safaris. */
  const gruppe = knopf.closest('.folien-werkzeuge');
  let aufloesungTimer = null, letzterZoom = 1;
  function schweben() {
    const z = zoom(), gross = z > 1.05;
    gruppe.classList.toggle('schwebt', gross);
    if (!gross) { gruppe.style.left = gruppe.style.top = gruppe.style.transform = ''; }
    else {
      const k = 1 / z;
      gruppe.style.transform = `scale(${k})`;
      gruppe.style.left = (vv.offsetLeft + vv.width - gruppe.offsetWidth * k - 10 * k) + 'px';
      gruppe.style.top = (vv.offsetTop + 10 * k) + 'px';
    }
    linealMalen();                           // das Band bleibt auf dem Bildschirm gleich dick
    leisteSetzen();                          // Auswahl-Leiste ebenso
    if (Math.abs(z - letzterZoom) > .2 || (z === 1) !== (letzterZoom === 1)) {   // schaerfer zeichnen, wenn fertig gezoomt
      clearTimeout(aufloesungTimer);
      aufloesungTimer = setTimeout(() => { letzterZoom = zoom(); groesse(); }, 200);
    }
  }
  if (vv) { vv.addEventListener('resize', schweben); vv.addEventListener('scroll', schweben); }
  window.TafelStift.zoom = zoom;

  knopf.addEventListener('click', () => schalten(!an));
  document.addEventListener('keydown', e => {
    if (an && (e.ctrlKey || e.metaKey) && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      const k = e.key.toLowerCase();       // Strg/Cmd+Z, Strg/Cmd+Umschalt+Z, Strg+Y
      if (k === 'z' || k === 'y') { e.preventDefault(); (k === 'y' || e.shiftKey ? wiederholen : rueckgaengig)(); return; }
      if (k === 'x' && lasso && lasso.auswahl) { e.preventDefault(); ausschneiden(); return; }
      if (k === 'c' && lasso && lasso.auswahl) { e.preventDefault(); kopieren(); return; }
      if (k === 'v' && ablage) { e.preventDefault(); einfuegen(); return; }
    }
    if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 's' || e.key === 'S') schalten(!an);
    else if ((e.key === 'm' || e.key === 'M') && an) waehlen('marker');
    else if ((e.key === 'Delete' || e.key === 'Backspace') && an && lasso && lasso.auswahl) { e.preventDefault(); auswahlLoeschen(); }
    else if (e.key === 'Escape' && an) {     // erst das Farbfeld zu, dann die Auswahl weg, dann der Stift aus
      if (feldOffen) feldZu(); else if (einfuegenBei) einfuegenZu(); else if (lasso) abwaehlen(); else schalten(false);
    }
  });
  document.addEventListener('tafel-folie', () => { strich = null; lasso = null; linie = null; geste = null; wartet = null; einfuegenZu(); malen(); verlaufKnoepfe(); markieren(); });
  new ResizeObserver(groesse).observe(bereich);
  markieren();
  verlaufKnoepfe();
  groesse();
}());

/* --- Eigene Folien (art "eigen"): Skripte aus dem Stundenordner melden sich mit
       TafelEigen.registrieren(name, (block, konfig) => { ... }) an; name = Dateiname des Skripts ohne .js.
       konfig = {daten, bilder} aus der .tafel.json (Bilder als data:-URLs). Nach allen Skripten ruft das Tafelbild
       TafelEigen.starten() auf. Fehler landen in der Konsole und damit im Browser-Test. --- */
window.TafelEigen = (function () {
  'use strict';
  const bauer = {};
  return {
    registrieren(name, fn) { bauer[name] = fn; },
    starten() {
      document.querySelectorAll('.block-eigen').forEach(block => {
        const fn = bauer[block.dataset.eigen];
        if (!fn) { console.error(`Eigene Folie "${block.dataset.eigen}": kein Skript registriert.`); return; }
        try { fn(block, JSON.parse(block.querySelector('.eigen-konfig').textContent)); }
        catch (err) { console.error(`Eigene Folie "${block.dataset.eigen}":`, err); }
      });
    },
  };
}());

/* --- Blatt: Knopf "Tabelle erweitern" blendet die vorbereiteten Zeilen/Spalten ein und aus --- */
document.querySelectorAll('.blatt-erweitern').forEach(k => k.addEventListener('click', () => {
  const an = k.previousElementSibling.classList.toggle('erweitert');
  k.parentElement.classList.toggle('erweitert', an);   // erweitert: Tabelle nutzt auch den rechten Rand
  k.textContent = an ? k.dataset.zurueck : k.dataset.knopf;
  k.setAttribute('aria-pressed', String(an));
}));

/* --- Blatt: mehrere Auftraege ("texte") - wischen oder Pfeile, einer sichtbar --- */
document.querySelectorAll('.blatt-texte').forEach(box => {
  const seiten = [...box.querySelectorAll('.blatt-text-seite')], punkte = [...box.querySelectorAll('.blatt-texte-punkt')];
  const zurueck = box.querySelector('.blatt-texte-zurueck'), vor = box.querySelector('.blatt-texte-vor');
  let i = 0, start = null;
  const zeige = n => {
    n = Math.max(0, Math.min(seiten.length - 1, n));
    if (n === i) return;
    seiten.forEach((s, k) => { s.style.setProperty('--von', (k < n ? -2 : 2) + 'em'); });
    seiten[i].classList.remove('aktiv'); seiten[i].setAttribute('aria-hidden', 'true');
    seiten[n].classList.add('aktiv'); seiten[n].setAttribute('aria-hidden', 'false');
    punkte.forEach((p, k) => p.classList.toggle('aktiv', k === n));
    i = n; if (zurueck) zurueck.disabled = i === 0; if (vor) vor.disabled = i === seiten.length - 1;
  };
  if (zurueck) zurueck.addEventListener('click', () => zeige(i - 1));
  if (vor) vor.addEventListener('click', () => zeige(i + 1));
  // Knopf oben rechts: Banner senkrecht einklappen (nur ein schmaler Streifen bleibt) und wieder ausklappen
  const klappe = box.querySelector('.blatt-texte-klappe');
  if (klappe) klappe.addEventListener('click', () => {
    const zu = box.classList.toggle('eingeklappt');
    klappe.setAttribute('aria-expanded', String(!zu));
    klappe.textContent = zu ? '▾' : '▴';
    klappe.title = zu ? 'Auftrag ausklappen' : 'Auftrag einklappen';
    klappe.setAttribute('aria-label', klappe.title);
    window.dispatchEvent(new Event('resize'));   // Inhalte darunter (Simulationen) passen sich an
  });
  box.addEventListener('pointerdown', e => { if (!e.target.closest('button') && !box.classList.contains('eingeklappt')) start = {x: e.clientX, y: e.clientY}; });
  box.addEventListener('pointerup', e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) zeige(i + (dx < 0 ? 1 : -1));
  });
  box.addEventListener('pointercancel', () => { start = null; });
});

/* --- Blatt-Folien (kariert/liniert/leer): nach unten scrollen bis zur dreifachen Hoehe (CSS: .blatt height 300 %).
       Die Scrollleiste erscheint erst, wenn gescrollt ist (Klasse "gescrollt"). Mausrad/Trackpad und Finger scrollen
       auch, wenn Stift oder Laser an sind (deren Flaechen liegen ueber der Folie); Pencil und Maus schreiben weiter.
       Beim Groessenaendern bleibt der Versatz im Verhaeltnis zur Rahmenhoehe (TafelFolien.basis) gleich: Die Striche
       bleiben am Inhalt (Tafelbild: Hoehe des Folienbereichs; myNotes: Hoehe der Seite).
       Immer aktiv und ohne feste Liste: Auch ein Tafelbild ohne Blatt bekommt per Plus-Knopf tmp-Blaetter. --- */
(function () {
  'use strict';
  const aktivesBlatt = () => window.TafelFolien.scroller();
  const hoehe = f => (f.clientHeight ? window.TafelFolien.basis(f).hoehe : 0);   // 0: Blatt nicht zu sehen
  document.addEventListener('scroll', e => {            // scroll steigt nicht auf: capture, gilt auch fuer neue Blaetter
    const f = e.target;
    if (!(f instanceof Element) || !f.classList.contains('folie-blatt')) return;
    f.classList.toggle('gescrollt', f.scrollTop > 0);
    const h = hoehe(f);
    if (h) f._anteil = f.scrollTop / h;
  }, true);
  addEventListener('resize', () => document.querySelectorAll('.folie-blatt').forEach(f => {
    const h = f._anteil && hoehe(f);
    if (h) f.scrollTop = f._anteil * h;
  }));
  // Mausrad ueber Stift- oder Laserflaeche an die Folie weitergeben (Strg+Rad = Zoomen bleibt beim Browser)
  const rad = e => {
    const f = aktivesBlatt();
    if (!f || e.ctrlKey) return;
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? f.clientHeight : 1;
    const vorher = f.scrollTop;
    f.scrollTop += e.deltaY * k;
    if (f.scrollTop !== vorher && e.cancelable) e.preventDefault();
  };
  // Finger: ein Finger senkrecht scrollt das Blatt selbst (nicht der Browser) - immer, auch hineingezoomt, in der
  // Web-App vom Home-Bildschirm und bei Stift/Laser an (deren Flaechen liegen ueber der Folie). Safari scrollt
  // verschachtelte Bereiche je nach Zoom und Modus unterschiedlich zuverlaessig; so ist es ueberall gleich.
  // Ist das Blatt in Wischrichtung schon am Ende (oben/unten), bleibt die Geste beim Browser (gezoomten Ausschnitt
  // verschieben). Waagrecht, zwei Finger (Zoomen) und der Pencil (touchType "stylus") gehoeren immer dem Browser.
  // Nach dem Loslassen laeuft das Blatt mit der letzten Geschwindigkeit aus.
  let finger = null, auslauf = 0;
  const maxScroll = f => f.scrollHeight - f.clientHeight;
  const zustaendig = e => {
    const f = aktivesBlatt();
    if (!f) return null;
    const ziel = e.target;
    return ziel instanceof Element && (f.contains(ziel) || ziel.matches('.stift-flaeche, .laser-flaeche')) ? f : null;
  };
  document.addEventListener('touchstart', e => {
    cancelAnimationFrame(auslauf);
    const t = e.touches[0], f = zustaendig(e);
    // Pencil: scrollt nur, solange weder Stift noch Laser an sind (sonst schreibt bzw. zeigt er)
    const pencilFrei = !(window.TafelStift && window.TafelStift.an()) && !(window.TafelLaser && window.TafelLaser.an());
    finger = !e.defaultPrevented && e.touches.length === 1 && (t.touchType !== 'stylus' || pencilFrei) && f
      ? {f, x: t.clientX, y: t.clientY, modus: null, v: 0, zeit: e.timeStamp} : null;
  }, {passive: false});
  document.addEventListener('touchmove', e => {
    if (!finger) return;
    if (e.touches.length !== 1) { finger = null; return; }
    const t = e.touches[0], dx = t.clientX - finger.x, dy = t.clientY - finger.y;
    if (finger.modus === null) {
      if (!dx && !dy) return;
      const f = finger.f, kann = dy < 0 ? f.scrollTop < maxScroll(f) - 1 : f.scrollTop > 0;
      finger.modus = Math.abs(dy) >= Math.abs(dx) && kann ? 'blatt' : 'browser';
    }
    if (finger.modus !== 'blatt') return;
    if (e.cancelable) e.preventDefault();
    finger.f.scrollTop -= dy;
    const dt = Math.max(1, e.timeStamp - finger.zeit);
    finger.v = .8 * (-dy / dt) + .2 * finger.v;            // px pro ms, geglaettet
    finger.x = t.clientX; finger.y = t.clientY; finger.zeit = e.timeStamp;
  }, {passive: false});
  const ende = e => {
    if (!finger) return;
    const {f, modus} = finger;
    let v = modus === 'blatt' && e.timeStamp - finger.zeit < 80 ? finger.v : 0;
    finger = null;
    let vorher = performance.now();
    const schritt = jetzt => {
      const dt = Math.min(40, jetzt - vorher); vorher = jetzt;
      f.scrollTop += v * dt; v *= Math.pow(.995, dt);
      if (Math.abs(v) > .02 && f.scrollTop > 0 && f.scrollTop < maxScroll(f) - 1) auslauf = requestAnimationFrame(schritt);
    };
    if (Math.abs(v) > .05) auslauf = requestAnimationFrame(schritt);
  };
  document.addEventListener('touchend', ende);
  document.addEventListener('touchcancel', () => { finger = null; });
  document.querySelectorAll('.stift-flaeche, .laser-flaeche').forEach(el => el.addEventListener('wheel', rad, {passive: false}));
  window.TafelBlatt = {aktiv: aktivesBlatt, stopp: () => cancelAnimationFrame(auslauf)};
}());

/* --- Blaettern mit dem Finger wie in Goodnotes: Ist die Seite ganz herausgezoomt, wechselt ein langes waagrechtes
       Wischen mit einem Finger (mindestens ein Drittel der Breite) die Folie: nach links zur naechsten, nach rechts
       zur vorigen. Die Folie folgt dem Finger samt Stiftschrift (verschoben wird main.folien mit den Stift-Ebenen),
       nach dem Loslassen gleitet sie hinaus und die neue herein; zu kurz gewischt federt sie zurueck, an der ersten
       bzw. letzten Folie gibt sie nur ein Stueck nach. Gilt auch mit Stift oder Laser an (Finger schreiben und zeigen
       nie). Nicht: Pencil (touchType "stylus"), zwei Finger, hineingezoomt (dann verschiebt der Finger den Ausschnitt),
       und wo die Geste schon jemandem gehoert: Kopfzeile mit Reitern, Auftrags-Banner (eigenes Wischen), Knoepfe,
       Eingabefelder, Zeitleiste von Videos, Ziehbares in Simulationen (Graph-Canvas, draggable, touch-action ohne
       pan-x wie bei Puzzleteilen), ein Bereich, der in Wischrichtung
       noch waagrecht scrollen kann, und Gesten, die ein anderer Handler per preventDefault uebernommen hat (Blatt
       senkrecht scrollen, Knoten ziehen). Muss nach dem Blatt-Scrollen stehen: dessen touchmove laeuft zuerst. --- */
(function () {
  'use strict';
  const bereich = document.querySelector('main.folien');
  if (!bereich || !window.TafelFolien) return;
  const vv = window.visualViewport;
  const herausgezoomt = () => !vv || vv.scale < 1.01;
  const sanft = matchMedia('(prefers-reduced-motion: reduce)');
  const SPERRE = '.folien-kopf, .folien-werkzeuge, .auswahl-leiste, .auswahl-feld, .blatt-texte, button, a[href], input, select, textarea, audio,'
    + ' [draggable=true], [contenteditable]:not([contenteditable=false]), canvas:not(.stift-flaeche):not(.tinte-ebene)';
  // Darf ein Wischen, das hier beginnt, blaettern? Nicht, wo ein Element waagrechtes Ziehen selbst uebernimmt
  // (touch-action ohne pan-x, z. B. "none" bei Puzzleteilen, die per Pointer-Events gezogen werden), und nicht auf der
  // Zeitleiste eines Videos (unteres Viertel, mindestens 80 px) - der Rest eines Videos fuellt oft die ganze Folie.
  function wischbar(ziel, x, y) {
    if (!(ziel instanceof Element)) return false;
    if (ziel.matches('.laser-flaeche')) {               // Laser an: liegt ueber allem, auch ueber der Kopfzeile
      const b = bereich.getBoundingClientRect();
      return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    }
    if (!bereich.contains(ziel) || ziel.closest(SPERRE)) return false;
    for (let el = ziel; el && el !== bereich; el = el.parentElement) {
      const ta = getComputedStyle(el).touchAction || 'auto';
      if (ta !== 'auto' && ta !== 'manipulation' && !ta.includes('pan-x')) return false;
      if (el.tagName === 'VIDEO') {
        const r = el.getBoundingClientRect();
        if (y > r.bottom - Math.max(80, r.height / 4)) return false;
      }
    }
    return true;
  }
  const ANLAUF = 10;                                      // px, bis die Richtung feststeht
  let wisch = null, laeuft = false, timer = 0;

  function setzen(x, ms) {
    bereich.style.transition = ms ? `transform ${Math.round(ms)}ms cubic-bezier(.25, .8, .3, 1)` : 'none';
    bereich.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
  }
  function danach(ms, f) { clearTimeout(timer); timer = setTimeout(f, ms); }
  function fertig() { bereich.style.transition = ''; bereich.style.transform = ''; laeuft = false; }
  const nachbar = r => { const n = TafelFolien.aktuell() + r; return n >= 0 && n < TafelFolien.anzahl() ? n : null; };
  // Kann ein Bereich zwischen Ziel und Folienflaeche noch in Wischrichtung scrollen (Finger nach links = Inhalt nach rechts)?
  function scrolltSelbst(el, dx) {
    for (; el && el !== bereich; el = el.parentElement) {
      if (el.scrollWidth <= el.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
      if (dx < 0 ? el.scrollLeft < el.scrollWidth - el.clientWidth - 1 : el.scrollLeft > 0) return true;
    }
    return false;
  }
  function zurueck(x) {
    if (!x) { fertig(); return; }
    laeuft = true;
    const ms = sanft.matches ? 0 : 160 + 140 * Math.min(1, Math.abs(x) / bereich.clientWidth);
    setzen(0, ms); danach(ms, fertig);
  }
  let offen = null;                                       // Folie, die gerade hinausgleitet und noch nicht gezeigt ist
  // r = +1 naechste, -1 vorige Folie; x = wie weit der Finger die Folie schon verschoben hat (Pfeil-Knopf: 0).
  // Laeuft noch ein Wechsel (Pfeil schnell mehrmals getippt), wird er sofort beendet - kein Schritt geht verloren.
  function blaettern(r, x = 0) {
    if (laeuft) { clearTimeout(timer); if (offen !== null) TafelFolien.zeige(offen, 'schritt'); offen = null; fertig(); }
    const ziel = TafelFolien.aktuell() + r, breite = bereich.clientWidth;
    if (ziel < 0 || ziel >= TafelFolien.anzahl()) return;
    if (sanft.matches) { TafelFolien.zeige(ziel, 'schritt'); fertig(); return; }
    laeuft = true; offen = ziel;
    const raus = 80 + 140 * (1 - Math.min(1, Math.abs(x) / breite));
    setzen(-r * breite, raus);
    danach(raus, () => {
      offen = null;
      TafelFolien.zeige(ziel, 'schritt');
      setzen(r * breite, 0);
      void bereich.offsetWidth;                           // Startlage uebernehmen, sonst gleitet nichts
      setzen(0, 240);
      danach(240, fertig);
    });
  }

  document.addEventListener('touchstart', e => {
    if (wisch) { const x = wisch.x; wisch = null; zurueck(x); return; }   // zweiter Finger: zoomen, nicht blaettern
    if (laeuft || e.defaultPrevented || e.touches.length !== 1 || !herausgezoomt()) return;   // z. B. Finger auf dem Lineal
    const t = e.touches[0], ziel = e.target;
    if (t.touchType === 'stylus' || !wischbar(ziel, t.clientX, t.clientY)) return;
    wisch = {ziel, x0: t.clientX, y0: t.clientY, x: 0, modus: null};
  }, {passive: true});

  document.addEventListener('touchmove', e => {
    if (!wisch) return;
    if (e.touches.length !== 1 || !herausgezoomt() || e.defaultPrevented) {   // ein anderer Handler hat die Geste
      const x = wisch.x; wisch = null; zurueck(x); return;
    }
    const t = e.touches[0], dx = t.clientX - wisch.x0, dy = t.clientY - wisch.y0;
    if (wisch.modus === null) {
      if (Math.hypot(dx, dy) < ANLAUF) return;
      if (Math.abs(dx) < 1.5 * Math.abs(dy) || scrolltSelbst(wisch.ziel, dx)) { wisch = null; return; }
      wisch.modus = 'blaettern';
    }
    if (e.cancelable) e.preventDefault();
    const r = dx < 0 ? 1 : -1;
    wisch.x = nachbar(r) === null ? dx / 4 : dx;         // keine Folie mehr in dieser Richtung: nur nachgeben
    setzen(wisch.x, 0);
  }, {passive: false});

  const ende = e => {
    if (!wisch) return;
    const {x, modus} = wisch;
    wisch = null;
    if (modus !== 'blaettern') return;
    const r = x < 0 ? 1 : -1;
    if (e.type === 'touchend' && Math.abs(x) >= bereich.clientWidth / 3 && nachbar(r) !== null) blaettern(r, x);
    else zurueck(x);
  };
  document.addEventListener('touchend', ende);
  document.addEventListener('touchcancel', ende);
  window.TafelWischen = {wischbar, blaettern: r => blaettern(r)};   // wischbar: fuer den Test; blaettern: Pfeile der Reiterleiste
}());

/* --- Anklicken durch Stift und Laser hindurch: Sind Stift oder Laser an, liegen ihre Flaechen ueber der Seite (der
       Laser auch ueber der Kopfzeile) und fangen alles ab. Trotzdem bleibt alles Anklickbare darunter bedienbar:
       Links, Knoepfe, Reiter, Felder, Kaestchen, Knoten einer Simulation ... Ein kurzer Tipp - Finger, Pencil oder
       Maus - darauf klickt es an; wer zieht, schreibt bzw. zeigt wie immer, auch quer ueber einen Knopf.
       Anklickbar ist das oberste Element unter dem Punkt (ohne die Flaechen von Stift und Laser), wenn es (in) einem
       Link, Knopf, Reiter, Feld oder Element mit data-tafel-link (dessen click der Wirt behandelt; myNotes: Sprung
       im selben PDF) liegt oder den Mauszeiger "pointer" hat (so zeigt jede Simulation, was man anklicken kann).
       Gesperrte Knoepfe und Felder sind nicht anklickbar. Liegt ueber dem Ziel etwas anderes, passiert nichts.
       Finger (dieses Modul, Touch-Ereignisse): ein Finger, hoechstens TIPP_PX bewegt, hoechstens TIPP_MS lang, kein
       anderer Handler hat die Geste (Lineal: touchstart mit preventDefault). Geklickt wird im touchend: Das ist eine
       Nutzergeste, ein neuer Tab darf sich oeffnen, ein Feld bekommt die Tastatur.
       Pencil und Maus (laser.js, stift.js): Setzt der Stift auf etwas Anklickbarem auf, wartet er, bis er sich mehr
       als TIPP_PX bewegt (dann schreibt er ab dem Aufsetzpunkt); hebt er vorher ab, ist es ein Klick (pointerup:
       ebenfalls Nutzergeste). Der Laser zeigt sofort und klickt beim Abheben, wenn er sich nicht bewegt hat.
       Textfelder (Code-Editor der Python-Folien, SQL-Eingabe, Eingabefelder) nur per Finger (Nutzerwahl 15.12.2026):
       Pencil und Maus setzen dort Punkte, radieren und kreisen ein wie frueher (unter(x, y, false)); sonst waere
       auf einer Folie, die fast ganz Editor ist, jeder Punkt ein Klick und auf dem iPad ginge die Tastatur auf.
       Das Angeklickte leuchtet kurz auf (tinte.css, .tafel-link-tipp). --- */
(function () {
  'use strict';
  const FLAECHEN = '.stift-flaeche, .laser-flaeche';
  const KLICKBAR = 'a[href], button, [role=tab], [role=button], [role=link], [role=checkbox], [role=radio], input, ' +
    'select, textarea, label, summary, [data-tafel-link], [contenteditable=""], [contenteditable=true]';
  const TEXTFELD = 'textarea, [contenteditable=""], [contenteditable=true], input:not([type=button], [type=submit], ' +
    '[type=reset], [type=checkbox], [type=radio], [type=file], [type=color], [type=image], [type=range])';
  const FELD = `select, ${TEXTFELD}`;                    // bekommt beim Anklicken den Fokus statt eines click
  const TIPP_PX = 10, TIPP_MS = 600, LEUCHTEN_MS = 400, DOPPEL_MS = 500;
  let tipp = null, letzter = null;

  // Oberstes Element unter dem Punkt ausser den Flaechen von Stift und Laser - ist es anklickbar? -> Element oder null.
  // textfelder false (Pencil und Maus): ein Textfeld zaehlt nicht als anklickbar
  function unter(x, y, textfelder = true) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.matches(FLAECHEN)) continue;
      const k = el.closest(KLICKBAR);
      if (k) return k.matches(':disabled') || (!textfelder && k.matches(TEXTFELD)) ? null : k;
      return getComputedStyle(el).cursor === 'pointer' ? el : null;
    }
    return null;
  }

  // Klickt el an (x, y: Client-px): Felder bekommen den Fokus (Auswahllisten klappen auf), alles andere einen click
  // - HTML mit el.click() (Links folgen, Kaestchen schalten um; WebKit folgt einem selbst gebauten click auf einen
  // Link nicht), SVG (Knoten, Kanten) mit einem gebauten -, zweimal kurz nacheinander auch einen dblclick.
  function klicken(el, x, y) {
    el.classList.add('tafel-link-tipp');
    setTimeout(() => el.classList.remove('tafel-link-tipp'), LEUCHTEN_MS);
    if (el.matches(FELD)) {
      el.focus();
      if (el.tagName === 'SELECT' && el.showPicker) try { el.showPicker(); } catch (_) { /* ohne Nutzergeste */ }
      return;
    }
    const jetzt = performance.now(), doppelt = letzter && letzter.el === el && jetzt - letzter.zeit < DOPPEL_MS;
    letzter = doppelt ? null : {el, zeit: jetzt};
    const art = {bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, button: 0};
    if (el instanceof HTMLElement) el.click(); else el.dispatchEvent(new MouseEvent('click', {...art, detail: doppelt ? 2 : 1}));
    if (doppelt && el.isConnected) el.dispatchEvent(new MouseEvent('dblclick', {...art, detail: 2}));
  }

  const finger = (liste, id) => [...liste].find(t => t.identifier === id);
  document.addEventListener('touchstart', e => {
    const t = e.touches[0], ziel = e.target;
    tipp = e.touches.length === 1 && !e.defaultPrevented && t.touchType !== 'stylus'
      && ziel instanceof Element && ziel.matches(FLAECHEN)
      ? {id: t.identifier, x: t.clientX, y: t.clientY, zeit: e.timeStamp} : null;
  }, {passive: true});
  document.addEventListener('touchmove', e => {
    if (!tipp) return;
    const t = finger(e.touches, tipp.id);
    if (e.touches.length !== 1 || !t || Math.hypot(t.clientX - tipp.x, t.clientY - tipp.y) > TIPP_PX) tipp = null;
  }, {passive: true});
  document.addEventListener('touchend', e => {
    const t = tipp;
    tipp = null;
    if (!t || e.touches.length || e.timeStamp - t.zeit > TIPP_MS) return;
    const c = finger(e.changedTouches, t.id);
    if (!c || Math.hypot(c.clientX - t.x, c.clientY - t.y) > TIPP_PX) return;
    const el = unter(c.clientX, c.clientY);
    if (!el) return;
    if (e.cancelable) e.preventDefault();          // kein nachgestellter Klick auf die Flaeche
    klicken(el, c.clientX, c.clientY);
  }, {passive: false});
  document.addEventListener('touchcancel', () => { tipp = null; });

  /* Fokus weg beim Tippen daneben: Hat ein Textfeld den Fokus (Code-Editor, SQL, Eingabezeile), zeigt das iPad eine
     Leiste dazu - mit Hardware-Tastatur schwebt sie unten ueber der Seite (Kurzbefehle B I U, Sprache, Diktat) und
     verdeckt etwa die Abspiel-Knoepfe der Turtle. Sie bleibt, bis das Feld den Fokus verliert; ein Tipp auf
     Nicht-Anklickbares (Buehne, Aufgabentext, Flaechen von Stift und Laser, Lineal) nimmt ihn ihm auf dem iPad aber
     nicht. Darum hier: Landet ein Tipp neben dem Feld auf nichts Anklickbarem, verliert es den Fokus (wie am Rechner).
     Finger: erst beim Abheben und nur bei einem Tipp (wer wischt, scrollt nur). Pencil und Maus: gleich beim Aufsetzen,
     auch ueber einem Textfeld (dort schreiben sie, s. o.). Knoepfe, Links, Reiter behalten den Fokus im Feld
     (Ausfuehren, Leiste des Editors), ein anderes Feld nimmt ihn sich selbst. */
  const fokusFeld = () => {
    const f = document.activeElement;
    return f instanceof HTMLElement && f.matches(TEXTFELD) ? f : null;
  };
  function daneben(e) {                                  // liegt der Zeiger auf nichts Anklickbarem neben dem Feld?
    const feld = fokusFeld();
    if (!feld) return null;
    const ueberFlaeche = e.target instanceof Element && e.target.matches(FLAECHEN);
    const el = unter(e.clientX, e.clientY, e.pointerType === 'touch' || !ueberFlaeche);
    return el ? null : feld;
  }
  let fingerTipp = null;
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      fingerTipp = e.isPrimary && fokusFeld() ? {id: e.pointerId, clientX: e.clientX, clientY: e.clientY, zeit: e.timeStamp} : null;
      return;
    }
    const feld = daneben(e);
    if (feld) feld.blur();
  }, true);
  window.addEventListener('pointerup', e => {
    const t = fingerTipp;
    if (!t || t.id !== e.pointerId) return;
    fingerTipp = null;
    if (e.timeStamp - t.zeit > TIPP_MS || Math.hypot(e.clientX - t.clientX, e.clientY - t.clientY) > TIPP_PX) return;
    const feld = daneben(e);
    if (feld) feld.blur();
  }, true);
  window.addEventListener('pointercancel', e => { if (fingerTipp && fingerTipp.id === e.pointerId) fingerTipp = null; }, true);

  // fuer laser.js und stift.js: unter(x, y, textfelder), klicken(el, x, y), getippt(a, b): blieb der Zeiger von a bis
  // b ein Tipp?
  window.TafelLink = {unter, klicken, getippt: (a, b) => Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) <= TIPP_PX};
}());

/* --- Plus-Knopf (TafelPlus): Ein Tipp oeffnet ein kleines Menue unter dem Knopf mit "Hochformat" und "Querformat"
       (darunter haengt bild.js "Bild als neue Seite" an);
       die Wahl fuegt nach der aktuellen Seite eine karierte Seite in diesem Format ein (TafelFolien.einfuegen({format})).
       Tafelbild: tmp-Folie (quer: Seiten so hoch wie der Folienbereich, hoch: A4 hoch ueber die Breite);
       myNotes: Plus-Seite A4 quer oder hoch. Schliesst bei einem Tipp daneben, mit Esc und nach der Wahl.
       Das Menue liegt in .folien-werkzeuge (schwebt gezoomt mit) und ueber der Laser-Flaeche. --- */
(function () {
  'use strict';
  const plus = document.querySelector('.folien-neu'), werkzeuge = plus && plus.closest('.folien-werkzeuge');
  if (!plus || !werkzeuge || !window.TafelFolien) return;
  const SEITE = (w, h) => `<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><rect x="${14 - w / 2}" ` +
    `y="${14 - h / 2}" width="${w}" height="${h}" rx="1.5" fill="#fff" stroke="currentColor" stroke-width="1.8"/>` +
    `<path d="M${14 - w / 2} 14h${w}M14 ${14 - h / 2}v${h}" stroke="#9fb6c4" stroke-width="1"/></svg>`;
  const FORMATE = [['hoch', 'Hochformat', SEITE(17, 24)], ['quer', 'Querformat', SEITE(24, 17)]];
  const menue = document.createElement('div');
  menue.className = 'plus-menue'; menue.hidden = true;
  menue.setAttribute('role', 'menu'); menue.setAttribute('aria-label', plus.getAttribute('aria-label') || 'Neue Seite');
  menue.innerHTML = FORMATE.map(([f, name, bild]) =>
    `<button type="button" role="menuitem" data-format="${f}">${bild}<span>${name}</span></button>`).join('');
  werkzeuge.appendChild(menue);
  plus.setAttribute('aria-haspopup', 'menu');
  plus.setAttribute('aria-expanded', 'false');
  const knoepfe = () => [...menue.querySelectorAll('[role=menuitem]')];

  function auf(fokus) {
    menue.hidden = false;
    // unter dem Plus-Knopf, rechts buendig mit ihm (Lage in der Leiste: offsetLeft gilt auch gezoomt/schwebend)
    const rechts = plus.offsetLeft + plus.offsetWidth;
    menue.style.left = Math.max(0, rechts - menue.offsetWidth) + 'px';
    menue.style.top = plus.offsetTop + plus.offsetHeight + 6 + 'px';
    plus.setAttribute('aria-expanded', 'true');
    plus.classList.add('offen');
    if (fokus) knoepfe()[0].focus();
  }
  function zu(fokus) {
    if (menue.hidden) return;
    menue.hidden = true;
    plus.setAttribute('aria-expanded', 'false');
    plus.classList.remove('offen');
    if (fokus) plus.focus();
  }
  plus.addEventListener('click', e => (menue.hidden ? auf(e.detail === 0) : zu(false)));
  menue.addEventListener('click', e => {
    const k = e.target.closest('[data-format]');
    if (!k) return;
    zu(false);
    window.TafelFolien.einfuegen({format: k.dataset.format});
  });
  // Tipp daneben schliesst (capture: auch auf der Stift- oder Laser-Flaeche, die den Tipp sonst schluckt)
  document.addEventListener('pointerdown', e => {
    if (!menue.hidden && !menue.contains(e.target) && !plus.contains(e.target)) zu(false);
  }, true);
  document.addEventListener('keydown', e => {
    if (menue.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zu(true); return; }
    const k = knoepfe(), i = k.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      k[(i + (e.key === 'ArrowDown' ? 1 : k.length - 1)) % k.length].focus();
    }
  }, true);
  document.addEventListener('tafel-folie', () => zu(false));
  window.TafelPlus = {offen: () => !menue.hidden, auf: () => auf(false), zu: () => zu(false)};
}());

/* --- Auf dem Geraet merken (TafelSpeicher): Stiftschrift und Textmarker je Folie, tmp-Folien und die zuletzt
       gezeigte Folie. Wer das Tafelbild schliesst (auch die Web-App auf dem iPad) und wieder oeffnet, findet alles so vor.
       IndexedDB statt localStorage: localStorage hat in Safari ~5 MB fuer die ganze Domain (alle Sites zusammen), der
       Pencil liefert ~240 Punkte/s. Datenbank "tafelbild-notizen", Schluessel = Pfad der Seite (ohne index.html):
         kurz: {zeit, striche, tmp}       klein, fuer die Uebersicht (websiten/gemeinsam/offline.js: Knopf "Notizen loeschen")
         voll: {zeit, folie, folien: [{id, titel, tmp, hoch?, nach, striche: [{farbe, breite, marker, pkte: Float32Array}]}]}
               (hoch: tmp-Folie im Hochformat; offline.js liest voll nicht, nur kurz)
         Bilder (tinte/bild.js; in den Strichen {bild: id, breite: 0, pkte: [oben links, unten rechts]}): auch in voll,
         Schluessel [Pfad, id] (Array: stoert die Eintraege mit Pfad als Schluessel nicht, keine neue Datenbank-Version)
         -> {typ, daten (ArrayBuffer), breite, hoehe}. Weg mit ihrem Tafelbild (abgelaufen, "Notizen loeschen") und
         beim Laden, wenn keine Folie sie mehr braucht.
       Aufbau (Name, Version, Speicher, HALTBAR) steht genauso in offline.js - nur gemeinsam aendern.
       Nach HALTBAR ohne Benutzung (jede Aenderung und jeder Folienwechsel zaehlt) wird der Eintrag geloescht.
       Gespeichert wird kurz nach jeder Aenderung und sofort, wenn die Seite in den Hintergrund geht.
       Wird das Tafelbild neu gebaut, landet Schrift nur auf einer Folie mit derselben id und demselben Reitertitel;
       Schrift fuer eine Folie, die es nicht mehr gibt, faellt weg. Rueckgaengig-Verlauf und Simulationen: nicht gemerkt. --- */
window.TafelSpeicher = (function () {
  'use strict';
  const NAME = 'tafelbild-notizen', VERSION = 1, HALTBAR = 14 * 864e5;
  const F = window.TafelFolien, S = window.TafelStift;
  const leer = {bereit: Promise.resolve(), speichern: () => Promise.resolve(), vergessen: () => Promise.resolve()};
  if (!F || !S || !window.indexedDB) return leer;
  const seite = decodeURIComponent(location.pathname).replace(/index\.html$/, '');
  const warte = r => new Promise((ok, f) => { r.onsuccess = () => ok(r.result); r.onerror = () => f(r.error); });
  const fertig = tx => new Promise((ok, f) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => f(tx.error); });
  let db;
  try {
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => ['kurz', 'voll'].forEach(n => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); });
    db = warte(r);
  } catch (e) { return leer; }                           // z. B. Datei ohne Herkunft, privater Modus

  const bilderVon = s => IDBKeyRange.bound([s], [s, []]);   // alle Schluessel [s, id]
  async function aufraeumen() {                          // Abgelaufenes (aller Tafelbilder) loeschen, auch ihre Bilder
    const tx = (await db).transaction(['kurz', 'voll'], 'readwrite'), grenze = Date.now() - HALTBAR, da = new Set();
    tx.objectStore('kurz').openCursor().onsuccess = e => {
      const c = e.target.result;
      if (c) {
        if (!(c.value && c.value.zeit > grenze)) { c.delete(); tx.objectStore('voll').delete(c.key); }
        else da.add(c.key);
        c.continue();
        return;
      }
      // Bilder ohne ihr Tafelbild (abgelaufen, in der Uebersicht geloescht); die eigene Seite zaehlt immer
      tx.objectStore('voll').openKeyCursor(IDBKeyRange.lowerBound([])).onsuccess = ev => {
        const k = ev.target.result;
        if (!k) return;
        if (Array.isArray(k.key) && k.key[0] !== seite && !da.has(k.key[0])) tx.objectStore('voll').delete(k.key);
        k.continue();
      };
    };
    return fertig(tx);
  }
  async function bilderAufraeumen(v) {                   // Bilder dieser Seite, die keine Folie mehr braucht
    const gebraucht = new Set();
    for (const e of (v && v.folien) || []) for (const s of e.striche) if (s.bild) gebraucht.add(s.bild);
    const tx = (await db).transaction('voll', 'readwrite');
    tx.objectStore('voll').openKeyCursor(bilderVon(seite)).onsuccess = e => {
      const k = e.target.result;
      if (!k) return;
      if (!gebraucht.has(k.key[1])) tx.objectStore('voll').delete(k.key);
      k.continue();
    };
    return fertig(tx);
  }
  // Ablage fuer tinte/bild.js (laeuft danach)
  F.bildAblage = {
    async speichern({id, ...b}) {
      const tx = (await db).transaction('voll', 'readwrite');
      tx.objectStore('voll').put(b, [seite, id]);
      return fertig(tx);
    },
    async holen(id) { return warte((await db).transaction('voll').objectStore('voll').get([seite, id])); },
  };

  const packen = s => { const p = new Float32Array(s.pkte.length * 2);
    s.pkte.forEach(([x, y], i) => { p[2 * i] = x; p[2 * i + 1] = y; }); return {...s, pkte: p}; };
  const entpacken = s => { const p = []; for (let i = 0; i + 1 < s.pkte.length; i += 2) p.push([s.pkte[i], s.pkte[i + 1]]);
    return {...s, pkte: p}; };

  function zustand() {
    const liste = F.folien(), schrift = new Map(S.alle());
    const T = window.TafelSchrift;                     // erkannte Handschrift (nur zu den jetzigen Zeilen)
    const folien = liste.map((f, i) => ({id: f.id, titel: F.titel(f), tmp: f.classList.contains('folie-tmp'),
      hoch: f.classList.contains('blatt-hoch') || undefined,
      nach: i ? liste[i - 1].id : null, striche: (schrift.get(f) || []).map(packen),
      ocr: T && schrift.has(f) ? T.sichern(f) : undefined})).filter(e => e.tmp || e.striche.length);
    return {zeit: Date.now(), folie: F.folie().id, folien};
  }

  let bereit = false, offen = false, uhr = null, gespeichert = false;
  async function speichern() {
    clearTimeout(uhr); uhr = null;
    if (!bereit) { offen = true; return; }
    try {
      const v = zustand(), tx = (await db).transaction(['kurz', 'voll'], 'readwrite');
      tx.objectStore('voll').put(v, seite);
      tx.objectStore('kurz').put({zeit: v.zeit, striche: v.folien.reduce((n, e) => n + e.striche.length, 0),
        tmp: v.folien.filter(e => e.tmp).length}, seite);
      await fertig(tx);
      gespeichert = true;
    } catch (e) { console.warn('Tafelbild: Notizen nicht gespeichert', e); }
  }
  const planen = () => { clearTimeout(uhr); uhr = setTimeout(speichern, 400); };
  document.addEventListener('tafel-schrift', planen);
  document.addEventListener('tafel-folie', planen);
  document.addEventListener('tafel-ocr', planen);
  const jetzt = () => { if (uhr) speichern(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') jetzt(); });
  addEventListener('pagehide', jetzt);

  async function lesen() {
    const tx = (await db).transaction('voll');
    return warte(tx.objectStore('voll').get(seite));
  }

  function anwenden(v) {
    for (const e of v.folien || []) {
      let f = document.getElementById(e.id);
      if (e.tmp) {
        if (!f) {
          const alle = F.folien(), vor = document.getElementById(e.nach) || alle[alle.length - 1];
          f = F.einfuegen({nach: vor, nummer: Number(e.id.replace('folie-tmp-', '')) || undefined, zeigen: false,
            format: e.hoch ? 'hoch' : 'quer'});
        }
      } else if (!f || F.titel(f) !== e.titel) continue;   // Tafelbild neu gebaut: Folie gibt es so nicht mehr
      if (e.striche.length) S.laden(f, e.striche.map(entpacken));
      if (e.ocr && window.TafelSchrift) window.TafelSchrift.laden(f, e.ocr);
    }
    // Zuletzt gezeigte Folie - ausser die Adresse nennt eine andere (Link auf eine Folie) oder man hat schon geblaettert
    const ziel = document.getElementById(v.folie), alle = F.folien();
    if (!ziel || F.folie() !== startFolie) return;
    const echt = alle.slice(0, alle.indexOf(ziel) + 1).reverse().find(f => !f.classList.contains('folie-tmp'));
    if (!F.adresse || (echt && F.adresse === echt.id)) F.zeige(alle.indexOf(ziel));
  }

  const startFolie = F.folie();                        // Element: eingefuegte tmp-Folien verschieben die Nummern
  const fertigGeladen = (async () => {
    try {
      await aufraeumen();
      const v = await lesen();
      if (v) anwenden(v);
      await bilderAufraeumen(v);
    } catch (e) { console.warn('Tafelbild: gemerkte Notizen nicht geladen', e); }
    bereit = true;
    if (offen) speichern();
  })();

  // Aus dem Zwischenspeicher des Browsers zurueck (Zurueck-Taste), inzwischen in der Uebersicht geloescht: neu laden
  addEventListener('pageshow', e => {
    if (e.persisted && gespeichert) lesen().then(v => { if (!v) location.reload(); }).catch(() => {});
  });

  return {
    bereit: fertigGeladen, speichern,
    async vergessen() {                                  // wie "Notizen loeschen" in der Uebersicht (Tests)
      const tx = (await db).transaction(['kurz', 'voll'], 'readwrite');
      tx.objectStore('kurz').delete(seite); tx.objectStore('voll').delete(seite);
      tx.objectStore('voll').delete(bilderVon(seite));
      return fertig(tx);
    },
  };
}());

/* --- Bild einfuegen (TafelBild), in myNotes und den Tafelbildern: Knopf "Bild einfügen" in der Kopfzeile zwischen
       Laser und Plus, dazu im Plus-Menue (plus.js) der Eintrag "Bild als neue Seite".
       - Ein Tipp holt das Bild aus der Zwischenablage (iPad: Screenshot-Vorschau antippen -> Teilen -> Kopieren;
         iPadOS fragt dabei mit "Einsetzen"). Kein Bild darin (oder kein Zugriff): ein kleines Menue unter dem Knopf
         mit "Foto oder Datei wählen" (iPad: Fotomediathek - der neueste Screenshot steht vorn -, Kamera, Dateien).
         Eine Web-App kann die Fotos nicht selbst lesen, den letzten Screenshot also nicht ungefragt holen.
       - Auch: ein Bild auf die Seite ziehen (iPad: die Screenshot-Vorschau), Strg/Cmd+V mit einem Bild.
       - Aufs Blatt: mitten in den sichtbaren Teil der aktuellen Seite (oder an die Stelle, wo es abgelegt wurde).
         Als neue Seite: TafelFolien.einfuegen({format}) legt nach der aktuellen eine karierte Seite an (quer bei
         breiten Bildern, sonst hoch), das Bild fuellt sie mit 1 cm Rand. Danach Stift an, Lasso, das Bild
         ausgewaehlt: verschieben, an der Ecke groesser/kleiner ziehen, loeschen (TafelStift.bildEinfuegen).
       Grosse Bilder werden verkleinert (laengere Seite hoechstens MAX_PX), andere Formate als PNG/JPEG umgewandelt;
       id = SHA-256 der Bilddatei.
       Ablage: der Wirt setzt vorher TafelFolien.bildAblage = {speichern({id, typ, daten, breite, hoehe}) -> Promise,
       holen(id) -> Promise<{typ, daten, breite, hoehe} | undefined>} (myNotes: js/bilder.js, Tafelbild: folien/
       speicher.js); ohne nur im Speicher der Seite. Pixel fuer die Zeichenflaeche: TafelFolien.bild(id) ->
       dekodiertes Bild oder null (dann laedt es, TafelStift.malen() zeichnet danach neu); TafelBild.laden(id) ->
       Promise des Bilds (Export). Die letzten CACHE Bilder bleiben dekodiert. --- */
window.TafelBild = (function () {
  'use strict';
  const F = window.TafelFolien, laser = document.querySelector('.folien-laser');
  if (!F || !window.TafelStift || !laser) return null;
  const MAX_PX = 3000, CACHE = 12;
  const T = window.TafelStift, werkzeuge = laser.closest('.folien-werkzeuge');
  const speicher = new Map();                              // ohne Ablage des Wirts
  const ablage = F.bildAblage || {speichern: async ({id, ...b}) => { speicher.set(id, b); }, holen: async id => speicher.get(id)};
  const fertig = new Map();        // id -> dekodiertes Bild (Reihenfolge = zuletzt benutzt zuletzt)
  const laedt = new Map();         // id -> Promise
  // Nur, solange die Kopfzeile zu sehen ist (myNotes: nicht auf der Startseite) und es eine Seite gibt
  const bereit = () => !!F.folie() && werkzeuge.getClientRects().length > 0;

  async function sha256(daten) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', daten));
    return Array.from(h, b => b.toString(16).padStart(2, '0')).join('');
  }

  async function dekodieren(blob) {                        // Blob -> ImageBitmap, sonst <img>
    if (window.createImageBitmap) {
      try { return await createImageBitmap(blob); } catch (_) { /* unten mit <img> */ }
    }
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
  const masse = b => [b.width || b.naturalWidth, b.height || b.naturalHeight];

  function merken(id, bild) {
    fertig.delete(id);
    fertig.set(id, bild);
    while (fertig.size > CACHE) {
      const [alt, b] = fertig.entries().next().value;
      fertig.delete(alt);
      if (b.close) b.close();
    }
  }

  function laden(id) {                                     // -> Promise des dekodierten Bilds oder null
    if (fertig.has(id)) { const b = fertig.get(id); merken(id, b); return Promise.resolve(b); }
    if (!laedt.has(id)) {
      laedt.set(id, ablage.holen(id).then(async e => {
        if (!e) return null;
        const b = await dekodieren(new Blob([e.daten], {type: e.typ}));
        merken(id, b);
        return b;
      }).catch(err => { console.warn('Bild nicht geladen', err); return null; }).finally(() => laedt.delete(id)));
    }
    return laedt.get(id);
  }

  // Pixel eines Bilds fuer TafelStift (Wirt-Vertrag TafelFolien.bild)
  F.bild = id => {
    const b = fertig.get(id);
    if (b) { merken(id, b); return b; }
    if (!laedt.has(id)) laden(id).then(x => { if (x) T.malen(); });
    return null;
  };

  // Datei/Blob -> {id, typ, daten, breite, hoehe, bild}: PNG und JPEG bis MAX_PX bleiben, wie sie sind
  async function vorbereiten(blob) {
    let bild = await dekodieren(blob).catch(() => null);
    if (!bild) throw new Error('Das ist kein Bild, das sich öffnen lässt.');
    let [b, h] = masse(bild), typ = blob.type;
    if (!['image/png', 'image/jpeg'].includes(typ) || Math.max(b, h) > MAX_PX) {
      const k = Math.min(1, MAX_PX / Math.max(b, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(b * k)); c.height = Math.max(1, Math.round(h * k));
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bild, 0, 0, c.width, c.height);
      typ = typ === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const neu = await new Promise(ok => c.toBlob(ok, typ, .9));
      c.width = c.height = 0;
      if (!neu) throw new Error('Das Bild lässt sich nicht umwandeln.');
      if (bild.close) bild.close();
      blob = neu;
      bild = await dekodieren(blob);
      [b, h] = masse(bild);
    }
    const daten = await blob.arrayBuffer();
    return {id: await sha256(daten), typ, daten, breite: b, hoehe: h, bild};
  }

  // Ein Bild auf die aktuelle Seite (bei: [clientX, clientY], wenn abgelegt) oder mit seite: true als neue Seite
  async function einfuegen(blob, bei = null, seite = false) {
    if (!bereit()) return false;
    try {
      const v = await vorbereiten(blob);
      await ablage.speichern({id: v.id, typ: v.typ, daten: v.daten, breite: v.breite, hoehe: v.hoehe});
      merken(v.id, v.bild);
      if (seite) {
        const vorher = F.anzahl();
        await F.einfuegen({format: v.breite > v.hoehe ? 'quer' : 'hoch'});
        if (F.anzahl() !== vorher + 1) return false;
      }
      return T.bildEinfuegen({id: v.id, breite: v.breite, hoehe: v.hoehe, bei, seite});
    } catch (err) {
      auf(seite, `Bild nicht eingefügt: ${err.message || err}`);
      return false;
    }
  }

  /* ------------------------------------------------------------ Knopf und Menue */
  const BILD_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" ' +
    'stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="4.5" width="18" height="15" rx="2"/>' +
    '<circle cx="8.5" cy="9.5" r="1.7"/><path d="m4 18 5.5-5.5 3.5 3.5 2.5-2.5L20 18"/></g></svg>';
  const SEITE_SVG = '<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><g fill="none" stroke="currentColor" ' +
    'stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="5.5" y="2" width="17" height="24" rx="1.5" ' +
    'fill="#fff"/><rect x="8.5" y="8" width="11" height="10" rx="1"/><path d="m9 17 3.2-3.2 2.3 2.3 1.5-1.5 3 3"/></g></svg>';
  const LEER = 'Kein Bild in der Zwischenablage.';

  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'folien-bild';
  knopf.title = 'Bild einfügen: aus der Zwischenablage (z. B. ein kopierter Screenshot), sonst Foto oder Datei wählen';
  knopf.setAttribute('aria-label', 'Bild einfügen');
  knopf.setAttribute('aria-haspopup', 'menu');
  knopf.setAttribute('aria-expanded', 'false');
  knopf.innerHTML = BILD_SVG;
  laser.after(knopf);
  const menue = document.createElement('div');
  menue.className = 'bild-menue';
  menue.hidden = true;
  menue.setAttribute('role', 'menu');
  menue.innerHTML = `<p class="bild-hinweis">${LEER}</p>` +
    `<label class="bild-waehlen" role="menuitem">${BILD_SVG}<span>Foto oder Datei wählen</span>` +
    '<input type="file" accept="image/*"></label>' +
    '<p class="bild-tipp">Screenshot: Vorschau antippen, Teilen, Kopieren – dann hier einfügen.</p>';
  werkzeuge.appendChild(menue);
  const eingabe = menue.querySelector('input'), hinweis = menue.querySelector('.bild-hinweis');
  let anker = knopf, alsSeite = false;

  // Bild aus der Zwischenablage (Blob) oder null: leer, nur Text, kein Zugriff, abgelehnt
  async function ausZwischenablage() {
    if (!navigator.clipboard || !navigator.clipboard.read) return null;
    try {
      for (const it of await navigator.clipboard.read()) {
        const typ = it.types.find(t => t.startsWith('image/'));
        if (typ) return await it.getType(typ);
      }
    } catch (_) { /* kein Zugriff oder abgelehnt */ }
    return null;
  }

  // Menue unter dem Bild-Knopf (aufs Blatt) oder unter dem Plus-Knopf (seite: als neue Seite)
  function auf(seite = false, text = LEER) {
    zu();
    alsSeite = seite;
    anker = (seite && document.querySelector('.folien-neu')) || knopf;
    hinweis.textContent = text;
    hinweis.classList.toggle('fehler', text !== LEER);
    menue.setAttribute('aria-label', seite ? 'Bild als neue Seite' : 'Bild einfügen');
    menue.hidden = false;
    menue.style.left = '0px';                // erst messen, wenn es Platz hat (der Hinweis bricht sonst schmal um)
    // rechtsbuendig unter dem Knopf, nie ueber den Fensterrand (Bildschirmkoordinaten: die Leiste kann schweben)
    const k = anker.getBoundingClientRect(), bezug = (menue.offsetParent || document.body).getBoundingClientRect();
    const z = bezug.width && menue.offsetParent ? menue.offsetParent.offsetWidth / bezug.width : 1;   // gezoomt
    const rechts = Math.min(k.right, innerWidth - 6);
    menue.style.left = (Math.max(6, rechts - menue.offsetWidth / z) - bezug.left) * z + 'px';
    menue.style.top = (k.bottom + 6 - bezug.top) * z + 'px';
    anker.setAttribute('aria-expanded', 'true');
    anker.classList.add('offen');
  }
  function zu() {
    if (menue.hidden) return;
    menue.hidden = true;
    anker.setAttribute('aria-expanded', 'false');
    anker.classList.remove('offen');
  }

  let laeuft = false;
  async function klick(seite = false) {
    if (!menue.hidden && alsSeite === seite) { zu(); return; }
    zu();
    if (laeuft || !bereit()) return;
    laeuft = true;
    try {
      const blob = await ausZwischenablage();
      if (blob) await einfuegen(blob, null, seite);
      else auf(seite);
    } finally { laeuft = false; }
  }
  knopf.addEventListener('click', () => { klick(false); });
  eingabe.addEventListener('change', () => {
    const datei = eingabe.files[0], seite = alsSeite;
    eingabe.value = '';                      // dasselbe Bild gleich noch einmal waehlbar
    zu();
    if (datei) einfuegen(datei, null, seite);
  });

  // Eintrag "Bild als neue Seite" im Plus-Menue (die Pfeiltasten dort finden ihn ueber role=menuitem)
  const pm = werkzeuge.querySelector('.plus-menue');
  if (pm) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'plus-bild';
    b.setAttribute('role', 'menuitem');
    b.innerHTML = `${SEITE_SVG}<span>Bild als neue Seite</span>`;
    pm.appendChild(b);
    b.addEventListener('click', () => {
      if (window.TafelPlus) window.TafelPlus.zu();
      klick(true);
    });
  }

  // Tipp daneben und Esc schliessen (capture: auch auf der Stift- oder Laser-Flaeche)
  document.addEventListener('pointerdown', e => {
    if (!menue.hidden && !menue.contains(e.target) && !anker.contains(e.target)) zu();
  }, true);
  document.addEventListener('keydown', e => {
    if (!menue.hidden && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const a = anker; zu(); a.focus(); }
  }, true);
  document.addEventListener('tafel-folie', zu);

  // Strg/Cmd+V mit einem Bild (Tastatur am iPad, Rechner); nicht in Eingabefeldern
  document.addEventListener('paste', e => {
    const z = e.target;
    if (!bereit() || (z instanceof Element && (/INPUT|TEXTAREA|SELECT/.test(z.tagName) || z.isContentEditable))) return;
    const datei = [...(e.clipboardData ? e.clipboardData.files : [])].find(f => f.type.startsWith('image/'));
    if (!datei) return;
    e.preventDefault();
    einfuegen(datei);
  });
  // Bild auf die Seite ziehen (iPad: Screenshot-Vorschau, Fotos; Rechner: Datei)
  const bereich = document.querySelector('main.folien');
  const mitBild = ev => bereit() && ev.dataTransfer && [...ev.dataTransfer.types].includes('Files');
  if (bereich) {
    bereich.addEventListener('dragover', ev => { if (mitBild(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } });
    bereich.addEventListener('drop', ev => {
      if (!mitBild(ev)) return;
      const datei = [...ev.dataTransfer.files].find(f => f.type.startsWith('image/'));
      if (!datei) return;
      ev.preventDefault();
      einfuegen(datei, [ev.clientX, ev.clientY]);
    });
  }

  return {einfuegen, laden, vorbereiten};
}());

/* --- Export-Dialog (TafelDialog): Knopf rechts neben Plus (von hier eingesetzt, damit veroeffentlichte Tafelbilder ihn
       schon durch das Austauschen der Skripte bekommen), Dialog darunter, Schleier ueber den Seiten waehrend des
       Erstellens, Weitergabe der fertigen Datei. Was es zu exportieren gibt, meldet der Wirt an (anmelden):
       knoepfe() -> [[umfang, Beschriftung als HTML]] (Tafelbild: "Alle Folien", "Nur diese Folie") und
       erstellen(umfang) -> File. Danach "Teilen ..." (iPad: Teilen-Menue mit "In Dateien sichern", Nextcloud,
       AirDrop ...), am Rechner "Speichern ..." (Speicherort waehlen) oder Herunterladen. Zwei Tipps, weil Safari das
       Teilen-Menue nur direkt nach einem Tipp oeffnet - das Erzeugen dauert zu lange dafuer.
       TafelSchrift haengt seine Zeile an die Wahl und richtet sich im Dialog ein (zeigeDialog, wahl). --- */
window.TafelDialog = (function () {
  'use strict';
  const plus = document.querySelector('.folien-neu'), bereich = document.querySelector('main.folien');
  if (!plus || !bereich) return null;
  const knopf = document.createElement('button');
  knopf.type = 'button'; knopf.className = 'folien-export';
  knopf.title = 'Als PDF exportieren (mit Stiftschrift)'; knopf.setAttribute('aria-label', 'Als PDF exportieren');
  knopf.setAttribute('aria-haspopup', 'dialog'); knopf.setAttribute('aria-expanded', 'false');
  knopf.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" ' +
    'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="m7.5 8 4.5-4.5L16.5 8"/>' +
    '<path d="M8.5 11H6.5a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5h-2"/></g></svg>';
  plus.after(knopf);
  const dialog = document.createElement('div');
  dialog.className = 'export-dialog'; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-label', 'PDF exportieren');
  dialog.hidden = true;
  document.body.appendChild(dialog);
  const schleier = document.createElement('div');
  schleier.className = 'export-schleier'; schleier.hidden = true;
  document.body.appendChild(schleier);
  let laeuft = false, ergebnis = null, auftrag = null;

  const ZU = '<button type="button" class="export-zu" aria-label="Schließen" title="Schließen">✕</button>';
  function zeigeDialog(html) {
    dialog.innerHTML = '<div class="export-kopf"><strong>PDF exportieren</strong>' + ZU + '</div>' + html;
    dialog.hidden = false; knopf.setAttribute('aria-expanded', 'true');
    lage();
    const k = dialog.querySelector('.export-start, .export-weiter'); if (k) k.focus({preventScroll: true});
  }
  // Hineingezoomt (Pinch-Zoom): position: fixed haengt am Layout-Ausschnitt, der Dialog waere mitvergroessert und
  // halb draussen. Darum wie die schwebenden Werkzeuge (TafelStift, schweben): in normaler Groesse oben rechts im
  // sichtbaren Ausschnitt, gleich unter den Werkzeugen, und beim Verschieben/Zoomen mit.
  const vv = window.visualViewport;
  function lage() {
    if (dialog.hidden) return;
    const z = vv && vv.scale > 1.05 ? vv.scale : 1;
    if (z === 1) { dialog.style.left = dialog.style.top = dialog.style.right = dialog.style.transform = ''; return; }
    const k = 1 / z, gruppe = knopf.closest('.folien-werkzeuge');
    const unter = vv.offsetTop + (10 + (gruppe ? gruppe.offsetHeight : 40) + 8) * k;
    Object.assign(dialog.style, {right: 'auto', transform: `scale(${k})`, top: unter + 'px',
      left: (vv.offsetLeft + vv.width - (dialog.offsetWidth + 10) * k) + 'px'});
  }
  if (vv) { vv.addEventListener('resize', lage); vv.addEventListener('scroll', lage); }
  function wahl() {
    if (!auftrag) return;
    zeigeDialog(auftrag.knoepfe().map(([umfang, html]) =>
      `<button type="button" class="export-start" data-umfang="${umfang}">${html}</button>`).join('') +
      (window.TafelSchrift ? `<div class="export-schrift">${window.TafelSchrift.zeile()}</div>` : ''));
  }
  function schliessen() {
    if (laeuft) return;
    dialog.hidden = true; knopf.setAttribute('aria-expanded', 'false'); ergebnis = null;
  }
  const e = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  // Beschriftung passend zu weitergeben (gleiche Reihenfolge)
  const weg = datei => (window.showSaveFilePicker ? 'Speichern …'
    : navigator.canShare && navigator.canShare({files: [datei]}) ? 'Teilen …' : 'Herunterladen');
  // Schleier ueber dem Bereich der Seiten mit einer Meldung (der Wirt zeigt darunter Seite fuer Seite); null: weg
  function verdecken(text) {
    if (text === null) { schleier.hidden = true; return; }
    if (schleier.hidden) {
      const r = bereich.getBoundingClientRect();
      Object.assign(schleier.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'});
      schleier.hidden = false;
    }
    schleier.textContent = text;
  }

  knopf.addEventListener('click', () => { if (laeuft) return; if (dialog.hidden) wahl(); else schliessen(); });
  dialog.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.classList.contains('export-zu')) schliessen();
    else if (b.classList.contains('export-start') && auftrag) {
      laeuft = true;
      try {
        ergebnis = await auftrag.erstellen(b.dataset.umfang);
        const text = weg(ergebnis);
        zeigeDialog(`<p class="export-datei">${e(ergebnis.name)} · ${(ergebnis.size / 1e6).toLocaleString('de-DE', {maximumFractionDigits: 1})} MB</p>` +
          `<button type="button" class="export-weiter">${text}</button>`);
      } catch (err) {
        console.error('PDF-Export fehlgeschlagen', err);
        zeigeDialog(`<p class="export-fehler">Export fehlgeschlagen: ${e(err && err.message || err)}</p>`);
      } finally { laeuft = false; schleier.hidden = true; }
    } else if (b.classList.contains('export-weiter') && ergebnis) {
      try { if (await weitergeben(ergebnis)) schliessen(); }
      catch (err) { if (err && err.name !== 'AbortError') zeigeDialog(`<p class="export-fehler">${e(err.message || err)}</p>`); }
    }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !dialog.hidden) { ev.stopPropagation(); schliessen(); } }, true);

  // Rechner (Chrome/Edge): Speicherort waehlen; iPad/iPhone: Teilen-Menue; sonst herunterladen. -> true = erledigt
  async function weitergeben(datei) {
    if (window.showSaveFilePicker) {
      const h = await window.showSaveFilePicker({suggestedName: datei.name, types: [{description: 'PDF', accept: {'application/pdf': ['.pdf']}}]});
      const w = await h.createWritable(); await w.write(datei); await w.close();
      return true;
    }
    if (navigator.canShare && navigator.canShare({files: [datei]})) {
      // nur die Datei: ein title kaeme bei Nextcloud & Co. als zweite Datei an ("Shared item 2.txt" mit dem Titel)
      await navigator.share({files: [datei]});
      return true;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(datei); a.download = datei.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return true;
  }

  return {anmelden: a => { auftrag = a; }, zeigeDialog, wahl, schliessen, offen: () => !dialog.hidden, verdecken,
    weitergeben, dialog, e};
}());

/* --- Stiftschrift als PDF (TafelPdf): Operatoren fuer Inhaltsstroeme, gemeinsam fuer den PDF-Export der Tafelbilder
       (eigener PDF-Schreiber, TafelExport) und myNotes (pdf-lib). Nur Text, keine Objekte: Jeder Schreiber legt Seiten,
       Ressourcen und die Schrift-Objekte selbst an, mit den Bausteinen von hier.
       - Striche: quadratische Kurven durch die Mittelpunkte wie TafelStift (zeichne), als kubische; Linienenden rund.
         X, Y bilden einen Punkt (relativ, wie die Striche) auf pt ab, b eine relative Strichbreite auf pt.
       - Textmarker: deckend in der aufgehellten Farbe (TafelStift.markerFarbe); in myNotes je Farbe in einer
         Transparenzgruppe, die mit /BM /Multiply auf die Seite kommt (wie die Markerflaechen am Bildschirm).
       - Unsichtbare Textebene (wie OCR-PDFs): Schrift "GlyphLessFont" ohne sichtbare Zeichen (CID = UTF-16,
         ToUnicode identisch), Breite per Tz auf die Wortbreite gestreckt - Suchen, Markieren und Kopieren
         funktionieren. Bausteine der Schrift: ttf(), karte() (CIDToGIDMap), cmap() (ToUnicode). --- */
window.TafelPdf = (function () {
  'use strict';
  // GlyphLessFont: TrueType mit einer leeren Glyphe (Breite 500/1000), erzeugt mit fontTools (FontBuilder)
  const SCHRIFT = 'AAEAAAAKAIAAAwAgT1MvMkUAQ7AAAAEoAAAAYGNtYXAADABzAAABkAAAADRnbHlmAAAAAAAAAcwAAAABaGVhZC2HeZYAAACsAAAANmhoZWEDIgEuAAAA5AAAACRobXR4AfQAAAAAAYgAAAAGbG9jYQAAAAAAAAHEAAAABm1heHAAAwACAAABCAAAACBuYW1lGZ8ZNAAAAdAAAABycG9zdGZrdmwAAAJEAAAAKwABAAAAAQAAtin/5V8PPPUAAwPoAAAAAOc4nFsAAAAA5zicWwAAAAAAAAAAAAAAAwACAAAAAAAAAAEAAAMg/zgAAAH0AAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAwH0AZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACAAIAMg/zgAAAMgAMgAAAAAAAAAAAAAAAAAAAAgAAAB9AAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAABAAAAIP//AAAAIP///+EAAQAAAAAAAAAAAAAAAAAAAAAAAAAEADYAAQAAAAAAAQANAAAAAQAAAAAAAgAHAA0AAwABBAkAAQAaABQAAwABBAkAAgAOAC5HbHlwaExlc3NGb250UmVndWxhcgBHAGwAeQBwAGgATABlAHMAcwBGAG8AbgB0AFIAZQBnAHUAbABhAHIAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAECBGxlZXIA';
  const zahl = x => (Math.round(x * 100) / 100).toString();
  // Farbe als PDF-Operanden: '#rrggbb' oder 'rgb(r, g, b)' (wie TafelStift.markerFarbe)
  function rgb(farbe) {
    let k;
    if (farbe[0] === '#') { const n = parseInt(farbe.slice(1), 16); k = [n >> 16, (n >> 8) & 255, n & 255]; }
    else k = (farbe.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    return k.map(v => zahl(v / 255)).join(' ');
  }
  // Pfad eines Strichs ohne Malbefehl (der Aufrufer haengt " S" an); X, Y liefern fertige Zahlen (zahl)
  function pfad(p, X, Y) {
    let o = `${X(p[0][0])} ${Y(p[0][1])} m\n`;
    if (p.length === 1) return o + `${X(p[0][0])} ${Y(p[0][1])} l`;
    let a = p[0];
    for (let i = 1; i < p.length - 1; i++) {
      const q = p[i], e = [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
      o += `${X(a[0] + 2 / 3 * (q[0] - a[0]))} ${Y(a[1] + 2 / 3 * (q[1] - a[1]))} ` +
        `${X(e[0] + 2 / 3 * (q[0] - e[0]))} ${Y(e[1] + 2 / 3 * (q[1] - e[1]))} ${X(e[0])} ${Y(e[1])} c\n`;
      a = e;
    }
    return o + `${X(p[p.length - 1][0])} ${Y(p[p.length - 1][1])} l`;
  }
  // Striche als Operatoren (ohne "1 J 1 j", das setzt der Aufrufer einmal je Strom). farbe: Strich -> Farbe
  // (Stift: s.farbe; Textmarker: TafelStift.markerFarbe(s.farbe))
  function striche(liste, X, Y, b, farbe = s => s.farbe) {
    let o = '';
    for (const s of liste) {
      if (!s.pkte.length || s.bild) continue;           // Bilder legt der Schreiber selbst an (myNotes: export.js)
      o += `${rgb(farbe(s))} RG ${zahl(s.breite * b)} w\n${pfad(s.pkte, X, Y)} S\n`;
    }
    return o;
  }
  // Unsichtbarer Text: texte [{s, x, y, w, h}] (y oben, h Zeilenhoehe, in Einheiten des Aufrufers), schrift: Name der
  // Ressource; k: Einheit -> pt, x(v), y(v): Lage -> pt (y nach oben). Hoehe = Zeilenrechteck, Grundlinie 20 % darueber.
  function text(texte, schrift, k, x, y) {
    if (!texte.length) return '';
    let o = 'BT 3 Tr\n';
    for (const t of texte) {
      const codes = [...t.s].map(ch => { const c = ch.codePointAt(0); return c > 0xFFFF ? 0x3F : c; });
      const fs = t.h * k;
      o += `/${schrift} ${zahl(fs)} Tf ${zahl(100 * t.w * k / (codes.length * .5 * fs))} Tz 1 0 0 1 ${zahl(x(t.x))} ` +
        `${zahl(y(t.y + t.h) + .2 * fs)} Tm <${codes.map(c => c.toString(16).padStart(4, '0')).join('')}> Tj\n`;
    }
    return o + 'ET\n';
  }
  const ttf = () => Uint8Array.from(atob(SCHRIFT), c => c.charCodeAt(0));
  function karte() {                                     // CIDToGIDMap: jede CID -> Glyphe 1
    const k = new Uint8Array(131072);
    for (let i = 1; i < k.length; i += 2) k[i] = 1;
    return k;
  }
  function cmap() {                                      // ToUnicode: CID = UTF-16-Code (ohne Ersatzzeichen-Haelften)
    const bereiche = [];
    for (let hb = 0; hb < 256; hb++) if (hb < 0xD8 || hb > 0xDF) { const x = hb.toString(16).padStart(2, '0'); bereiche.push(`<${x}00> <${x}ff> <${x}00>`); }
    let c = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n' +
      '/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n';
    for (let i = 0; i < bereiche.length; i += 100) {
      const b = bereiche.slice(i, i + 100); c += `${b.length} beginbfrange\n${b.join('\n')}\nendbfrange\n`;
    }
    return c + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
  }
  return {zahl, rgb, pfad, striche, text, ttf, karte, cmap};
}());

/* --- PDF-Export der Tafelbilder (TafelExport). Knopf, Dialog und Weitergabe: TafelDialog (tinte/dialog.js), hier
       angemeldet mit "Alle Folien" oder "Nur diese Folie". Stiftschrift und Textebene als PDF-Operatoren: TafelPdf
       (tinte/pdf-tinte.js).
       Je Folie eine Seite, nur der Folienbereich (nie die Kopfzeile), im Seitenverhaeltnis des Bildschirms (1 px = 0,75 pt):
       - Bild: die Folie in ihrem jetzigen Zustand (auch Simulationen), ueber SVG-foreignObject gerendert (Kopie der
         Folie mit allen Stylesheets der Seite in einem fensterGROSSEN Bild, damit vw/vh stimmen; dann der Folienbereich
         ausgeschnitten). Textmarker werden wie am Bildschirm hineingemischt (multiply je Farbe). JPEG, ~2-fach.
       - Eingefuegte Bilder (tinte/bild.js) ins Bild der Folie gemalt, unter dem Textmarker.
       - Stiftschrift als Vektor (Kurven wie in zeichne), bleibt beim Zoomen scharf.
       - Unsichtbare Textebene (wie OCR-PDFs): jedes Wort der Folie an seiner Stelle, Schrift "GlyphLessFont" ohne
         sichtbare Zeichen (CID = UTF-16, ToUnicode identisch), Breite per Tz auf die Wortbreite gestreckt - Suchen,
         Markieren und Kopieren funktionieren.
       Blatt-Folien (kariert/liniert, auch tmp) werden in bis zu 3 Seiten geteilt, je eine Seitenhoehe
       (TafelFolien.seitenHoehe: der Folienbereich, im Hochformat A4 hoch ueber seine Breite); leere Seiten am Ende
       fallen weg. Beim Schreiben (Stift an) zeigen Marken am Rand, wo die naechste Seite beginnt (.blatt-seitenende,
       top: 100 %/200 % der Folie = dieselbe Einheit wie die Stiftschrift, im Hochformat Vielfache von --seite-hoch). --- */
window.TafelExport = (function () {
  'use strict';
  const F = window.TafelFolien, S = window.TafelStift, D = window.TafelDialog, P = window.TafelPdf;
  const bereich = document.querySelector('main.folien');
  if (!F || !S || !D || !P || !bereich) return null;
  const PT = .75, SEITEN_MAX = 3, PIXEL_MAX = 8e6, JPEG = .88;

  /* Seitenenden auf Blaettern: Marken am linken und rechten Rand, nur bei Stift an (CSS: body.stift-an) */
  function marken() {
    document.querySelectorAll('.folie-blatt').forEach(f => {
      if (f.querySelector(':scope > .blatt-seitenende')) return;
      for (let k = 1; k < SEITEN_MAX; k++) {
        const m = document.createElement('div');
        m.className = 'blatt-seitenende'; m.setAttribute('aria-hidden', 'true');
        m.style.top = f.classList.contains('blatt-hoch') ? `calc(${k} * var(--seite-hoch))` : k * 100 + '%';
        m.innerHTML = `<span>PDF-Seite ${k + 1}</span>`;
        f.appendChild(m);
      }
    });
  }
  marken();
  document.addEventListener('tafel-folie', marken);      // auch neue tmp-Folien

  /* --- Im Export-Dialog angemeldet --- */
  D.anmelden({
    knoepfe: () => [['alle', `Alle Folien <small>(${F.anzahl()})</small>`],
      ['diese', `Nur diese Folie <small>(${D.e(F.titel(F.folie()) || '')})</small>`]],
    erstellen: async umfang => new File([await erstellen(umfang)], dateiname(), {type: 'application/pdf'})});

  function dateiname() {
    const d = new Date(), z = n => String(n).padStart(2, '0');
    const titel = (document.title || 'Tafelbild').replace(/\s*[\\/:*?"<>|]+\s*/g, ' - ').trim();
    return `${titel} ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.pdf`;
  }

  /* --- Aufnehmen: Folie fuer Folie zeigen (unter dem Schleier), Bild, Schrift und Text einsammeln --- */
  const bild = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
  async function erstellen(umfang) {
    const start = F.folie(), liste = umfang === 'diese' ? [start] : F.folien(), seiten = [];
    D.verdecken('');
    D.dialog.querySelectorAll('.export-start').forEach(b => { b.disabled = true; });
    if (window.TafelSchrift) await window.TafelSchrift.nachholen(liste, D.verdecken);
    try {
      for (let i = 0; i < liste.length; i++) {
        D.verdecken(`PDF wird erstellt … Folie ${i + 1} von ${liste.length}`);
        D.dialog.querySelectorAll('.export-start').forEach(b => { b.disabled = true; });
        F.zeige(F.folien().indexOf(liste[i]));
        await bild();
        seiten.push(...await aufnehmen(liste[i]));
      }
    } finally { F.zeige(F.folien().indexOf(start)); }
    const blob = await pdf(seiten, document.title || 'Tafelbild');
    blob.plan = seiten.map(s => ({folie: F.folien().indexOf(s.f), k: s.k}));   // Seite -> Folie, Teilseite (Tests)
    return blob;
  }

  // Seiten einer Folie: {W, H (Folienbereich), PH (Seitenhoehe = Rahmenhoehe der Stiftschrift, TafelFolien.basis),
  // k (Teilseite)}, alles in px. Stiftschrift: y in Seiten (0..3 auf Blaettern)
  async function aufnehmen(f) {
    const W = bereich.clientWidth, H = bereich.clientHeight, blatt = f.classList.contains('folie-blatt');
    const PH = F.basis(f).hoehe;
    const striche = new Map(S.alle()).get(f) || [];
    const texte = textSammeln(f, W, H).concat(window.TafelSchrift ? window.TafelSchrift.texte(f, W, PH) : []);
    let n = 1;
    if (blatt) {                                         // so viele Seiten, wie beschrieben sind
      let unten = 0;
      striche.forEach(s => s.pkte.forEach(([, y]) => { unten = Math.max(unten, y * PH); }));
      texte.forEach(t => { unten = Math.max(unten, t.y + t.h); });
      const b = f.getBoundingClientRect();
      f.querySelectorAll('img, svg, table, video, canvas:not(.tinte-ebene)').forEach(x => {
        const q = x.getBoundingClientRect(); if (q.height) unten = Math.max(unten, q.bottom - b.top + f.scrollTop);
      });
      n = Math.max(1, Math.min(SEITEN_MAX, Math.ceil(unten / PH - .001)));
    }
    const out = [];
    for (let k = 0; k < n; k++) {
      out.push({f, W, H, PH, k, bild: await rastern(f, k, W, PH, striche),
        striche: striche.filter(s => !s.marker && s.pkte.some(([, y]) => y > k - .05 && y < k + 1.05)),
        texte: texte.filter(t => t.y + t.h / 2 >= k * PH && t.y + t.h / 2 < (k + 1) * PH)});
    }
    return out;
  }

  // Woerter mit ihrem Rechteck (px im Folienbereich; auf Blaettern in Inhaltskoordinaten: + Scrollversatz), zu Zeilen-
  // stuecken zusammengefasst. Unsichtbares (display none, visibility hidden, opacity 0) faellt weg.
  function textSammeln(f, W, H) {
    const B = bereich.getBoundingClientRect(), blatt = f.classList.contains('folie-blatt'), st = blatt ? f.scrollTop : 0;
    const woerter = [], r = document.createRange();
    const sichtbar = el => { const cs = getComputedStyle(el); return cs.visibility === 'visible' && Number(cs.opacity) > 0; };
    // Rahmen der Vorfahren, die ihren Inhalt beschneiden (Scrollbereiche innerhalb der Folie, z. B. SQL-Ergebnisse):
    // Text ausserhalb ist auch im Bild nicht zu sehen
    const rahmen = new Map();
    const beschnitten = el => {
      if (!el || el === f) return [];
      if (!rahmen.has(el)) {
        const o = getComputedStyle(el), clip = /hidden|auto|scroll|clip/.test(o.overflowX + o.overflowY);
        rahmen.set(el, (clip ? [el.getBoundingClientRect()] : []).concat(beschnitten(el.parentElement)));
      }
      return rahmen.get(el);
    };
    const dazu = (s, q, el) => {
      const x = q.left - B.left, y = q.top - B.top + st;
      if (q.width <= 0 || q.height <= 0 || x + q.width < 0 || x > W || (!blatt && (y + q.height < 0 || y > H))) return;
      const mx = q.left + q.width / 2, my = q.top + q.height / 2;
      if (beschnitten(el).some(b => mx < b.left || mx > b.right || my < b.top || my > b.bottom)) return;
      woerter.push({s, x, y, w: q.width, h: q.height, el});
    };
    const w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest('script, style, template, .blatt-seitenende, .opt-konfig, .eigen-konfig') || !sichtbar(el)) continue;
      const re = /\S+/g;
      for (let m = re.exec(n.data); m; m = re.exec(n.data)) {
        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const q = [...r.getClientRects()].find(x => x.width > 0 && x.height > 0);
        if (q) dazu(m[0], q, el);
      }
    }
    f.querySelectorAll('input, textarea').forEach(el => {     // Eingetipptes (z. B. SQL-Abfragen)
      if (!el.value || /checkbox|radio|range|button|submit|hidden|color/.test(el.type) || !sichtbar(el)) return;
      const q = el.getBoundingClientRect(), cs = getComputedStyle(el), fs = parseFloat(cs.fontSize) || 16;
      const pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0;
      el.value.split('\n').forEach((zeile, i) => {
        const h = fs * 1.2, top = el.tagName === 'TEXTAREA' ? q.top + pt + i * h - el.scrollTop : q.top + (q.height - h) / 2;
        if (zeile.trim()) dazu(zeile.trim(), {left: q.left + pl, top, width: Math.min(q.width - 2 * pl, zeile.length * fs * .55), height: h}, el);
      });
    });
    // Zeilenstuecke: gleiche Hoehe und Zeile, Abstand hoechstens ~ eine Zeilenhoehe
    woerter.sort((a, b) => a.y - b.y || a.x - b.x);
    const zeilen = [];
    for (const wd of woerter) {
      const z = zeilen.find(z => Math.abs(z.y - wd.y) < z.h * .4 && Math.abs(z.h - wd.h) < z.h * .4 &&
        wd.x >= z.x + z.w - 2 && wd.x - (z.x + z.w) < z.h * 1.2);
      if (z) { z.s += (wd.x - (z.x + z.w) > z.h * .12 ? ' ' : '') + wd.s; z.w = wd.x + wd.w - z.x; }   // Woerter ohne Abstand
                                                                                       // (z. B. <b>x</b>: ) ohne Leerzeichen
      else zeilen.push({s: wd.s, x: wd.x, y: wd.y, w: wd.w, h: wd.h});
    }
    return zeilen;
  }

  // Folie als Bild (JPEG) fuer PDF-Seite k (PH hoch): Kopie der Folie (mit dem, was cloneNode nicht mitnimmt) in einem
  // SVG in Fenstergroesse; Kopfzeile nur als Platzhalter, ausgeschnitten wird der Folienbereich. Ist die Seite hoeher
  // als das Fenster (Hochformat), wird das Bild entsprechend hoeher.
  async function rastern(f, k, W, PH, striche) {
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    const B = bereich.getBoundingClientRect(), sh = Math.max(vh, Math.ceil(B.top + PH));
    const z = Math.max(1, Math.min(2, Math.sqrt(PIXEL_MAX / (W * PH))));
    const html = document.documentElement.cloneNode(false), kopf = document.createElement('head');
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach(s => {
      if (s.tagName === 'STYLE') { kopf.appendChild(s.cloneNode(true)); return; }
      // Geteilte Stile (veroeffentlicht, <link>): als <style> mitnehmen - ein SVG-Bild laedt keine Dateien nach
      try {
        const st = document.createElement('style');
        st.textContent = [...s.sheet.cssRules].map(r => r.cssText).join('\n');
        kopf.appendChild(st);
      } catch (e) { /* noch nicht geladen oder fremde Herkunft */ }
    });
    const body = document.body.cloneNode(false), platz = document.createElement('div'), main = bereich.cloneNode(false);
    // Feste Groessen: WebKit loest height: 100 % am kopierten html im foreignObject nicht auf
    html.style.width = vw + 'px'; html.style.height = sh + 'px';
    body.style.width = vw + 'px'; body.style.height = sh + 'px';
    platz.style.cssText = `flex: none; height: ${B.top}px`;
    main.style.flex = 'none'; main.style.height = PH + 'px'; main.style.width = W + 'px'; main.style.marginLeft = B.left + 'px';
    body.classList.remove('stift-an', 'laser-an');
    const kopie = f.cloneNode(true);
    if (sh !== vh) {                                     // vh gilt im hoeheren Bild anders: Rand und Blatt in px
      kopie.style.padding = getComputedStyle(f).padding;
      [...f.children].forEach((c, i) => { if (c.classList.contains('blatt')) kopie.children[i].style.height = c.offsetHeight + 'px'; });
    }
    zustand(f, kopie);
    kaestchenFest(f, kopie);
    musterStreifen(f, kopie);                            // nach zustand: das paart Original und Kopie nach Reihenfolge
    kopie.querySelectorAll('script, .blatt-seitenende, .tinte-ebene').forEach(x => x.remove());   // Stift-Ebenen (Streifen): Striche malt der Export selbst
    if (k) { kopie.style.overflow = 'hidden'; [...kopie.children].forEach(c => { c.style.transform = `translateY(${-k * PH}px)`; }); }
    main.appendChild(kopie); body.append(platz, main); html.append(kopf, body);
    // SVG genau in Fenstergroesse (vw/vh und Media Queries beziehen sich darauf); schaerfer erst beim Zeichnen
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${sh}">` +
      `<foreignObject x="0" y="0" width="${vw}" height="${sh}">${new XMLSerializer().serializeToString(html)}</foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(W * z); c.height = Math.round(PH * z);
    const ctx = c.getContext('2d');
    const malen = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, B.left, B.top, W, PH, 0, 0, c.width, c.height); };
    malen(); await bild(); malen();                      // Safari: Bilder im foreignObject erst beim zweiten Mal sicher
    for (const s of striche) {                           // eingefuegte Bilder (Seite k), unter dem Textmarker
      if (!s.bild || !window.TafelBild) continue;
      const [[x0, y0], [x1, y1]] = s.pkte;
      if (y1 <= k || y0 >= k + 1) continue;
      const b = await window.TafelBild.laden(s.bild);
      if (!b) continue;
      ctx.save(); ctx.setTransform(z, 0, 0, z, 0, -k * PH * z); ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(b, x0 * W, y0 * PH, (x1 - x0) * W, (y1 - y0) * PH);
      ctx.restore();
    }
    const farben = [...new Set(striche.filter(s => s.marker).map(s => s.farbe))];
    for (const fb of farben) {                           // Textmarker wie am Bildschirm: je Farbe deckend, multipliziert
      const ebene = document.createElement('canvas'); ebene.width = c.width; ebene.height = c.height;
      const m = ebene.getContext('2d');
      m.setTransform(z, 0, 0, z, 0, -k * PH * z); m.lineCap = m.lineJoin = 'round';
      m.strokeStyle = m.fillStyle = S.markerFarbe(fb);
      striche.filter(s => s.marker && s.farbe === fb).forEach(s => {
        const p = s.pkte; m.lineWidth = s.breite * W;
        if (p.length === 1) { m.beginPath(); m.arc(p[0][0] * W, p[0][1] * PH, m.lineWidth / 2, 0, 2 * Math.PI); m.fill(); return; }
        m.beginPath(); m.moveTo(p[0][0] * W, p[0][1] * PH);
        for (let i = 1; i < p.length - 1; i++) m.quadraticCurveTo(p[i][0] * W, p[i][1] * PH, (p[i][0] + p[i + 1][0]) / 2 * W, (p[i][1] + p[i + 1][1]) / 2 * PH);
        m.lineTo(p[p.length - 1][0] * W, p[p.length - 1][1] * PH); m.stroke();
      });
      ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(ebene, 0, 0); ctx.globalCompositeOperation = 'source-over';
    }
    const blob = await new Promise((ok, f_) => c.toBlob(b => (b ? ok(b) : f_(new Error('Bild nicht erzeugt'))), 'image/jpeg', JPEG));
    return {daten: new Uint8Array(await blob.arrayBuffer()), breite: c.width, hoehe: c.height};
  }
  // Kaestchen der Blaetter in der Kopie in px wie am Bildschirm: folien.css rechnet sie aus der Breite der Folie
  // (100cqw / 36 bzw. / 26), die Kopie im foreignObject ist aber anders breit (Scrollleiste, overflow: hidden ab Seite 2).
  function kaestchenFest(f, kopie) {
    [...f.children].forEach((c, i) => {
      if (!c.classList.contains('blatt')) return;
      const probe = document.createElement('div');
      probe.style.cssText = 'position: absolute; visibility: hidden; width: var(--kaestchen, 0px)';
      c.appendChild(probe);
      const k = probe.getBoundingClientRect().width;
      probe.remove();
      if (k > 0) kopie.children[i].style.setProperty('--kaestchen', k + 'px');
    });
  }
  // Karos und Linien der Blaetter in der Kopie als SVG mit einzelnen Linien statt als Verlauf (folien.css): WebKit
  // (Safari) malte die Verlaeufe im foreignObject nicht zuverlaessig - ueber ~2000 px hoch gar nicht, und von den
  // senkrechten Linien eines wiederholten Verlaufs mit krummer Breite (32,1 px) nur einzelne Gruppen. Lage wie dort:
  // jede Linie 1 px am Ende ihres Kaestchens bzw. Rasters, keine am oberen und linken Rand; Farbe #c5d6e3.
  function musterStreifen(f, kopie) {
    const NS = 'http://www.w3.org/2000/svg', z = P.zahl;
    [...f.children].forEach((c, i) => {
      const kariert = c.classList.contains('blatt-kariert'), liniert = c.classList.contains('blatt-liniert');
      if (!c.classList.contains('blatt') || !(kariert || liniert)) return;
      const messen = v => {
        const probe = document.createElement('div');
        probe.style.cssText = `position: absolute; visibility: hidden; width: var(${v}, 0px)`;
        c.appendChild(probe);
        const x = probe.getBoundingClientRect().width;
        probe.remove();
        return x;
      };
      const k = messen('--kaestchen'), r = messen('--raster'), w = c.clientWidth, h = c.clientHeight;
      if (!(k > 1 && r > 1)) return;
      let pfad = '';
      if (kariert) for (let x = k; x <= w + .01; x += k) pfad += `M${z(x - .5)} 0V${z(h)}`;
      for (let y = r; y <= h + .01; y += r) pfad += `M0 ${z(y - .5)}H${z(w)}`;
      const svg = document.createElementNS(NS, 'svg'), weg = document.createElementNS(NS, 'path');
      svg.setAttribute('width', w); svg.setAttribute('height', h);
      svg.style.cssText = 'position: absolute; left: 0; top: 0; z-index: -1; pointer-events: none; overflow: visible';
      weg.setAttribute('d', pfad); weg.setAttribute('fill', 'none'); weg.setAttribute('stroke', '#c5d6e3');
      weg.setAttribute('stroke-width', '1');
      svg.appendChild(weg);
      const d = kopie.children[i];
      d.style.backgroundImage = 'none'; d.style.zIndex = '0';         // eigener Stapel: Linien unter dem Inhalt
      d.prepend(svg);
    });
  }
  // Was cloneNode nicht mitnimmt: Canvas-Inhalt, Videobild, Eingaben, Auswahl
  function zustand(orig, kopie) {
    const o = orig.querySelectorAll('*'), c = kopie.querySelectorAll('*');
    o.forEach((el, i) => {
      const d = c[i];
      if (!d || el.classList.contains('tinte-ebene')) return;   // Ebenen des Stifts im Blatt: fallen weg (rastern)
      if (el instanceof HTMLCanvasElement || el instanceof HTMLVideoElement) {
        try {
          let quelle = el;
          if (el instanceof HTMLVideoElement) {
            quelle = document.createElement('canvas'); quelle.width = el.videoWidth || 1; quelle.height = el.videoHeight || 1;
            if (el.videoWidth) quelle.getContext('2d').drawImage(el, 0, 0);
          }
          const b = document.createElement('img');
          b.src = quelle.toDataURL(); b.className = el.className;
          b.style.cssText = el.style.cssText + `;width:${el.offsetWidth}px;height:${el.offsetHeight}px;object-fit:contain`;
          d.replaceWith(b);
        } catch (_) { /* Inhalt nicht lesbar: leer lassen */ }
      } else if (el instanceof HTMLInputElement) {
        if (el.type === 'checkbox' || el.type === 'radio') d.toggleAttribute('checked', el.checked);
        else d.setAttribute('value', el.value);
      } else if (el instanceof HTMLTextAreaElement) d.textContent = el.value;
      else if (el instanceof HTMLSelectElement) [...d.options].forEach((op, j) => op.toggleAttribute('selected', j === el.selectedIndex));
      if ((el.scrollTop || el.scrollLeft) && !(el instanceof HTMLTextAreaElement)) {
        // gescrollter Bereich (z. B. SQL-Ergebnis): Kopie zeigt sonst den Anfang - Inhalt verschieben wie gescrollt
        d.style.overflow = 'hidden';
        [...d.children].forEach(k => { k.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`; });
      }
    });
  }

  /* --- PDF schreiben --- */
  const zahl = P.zahl;
  function inhalt(s, w, h) {                             // Inhaltsstrom einer Seite (pt, Ursprung unten links)
    const X = x => zahl(x * s.W * PT), Y = y => zahl(h - (y - s.k) * s.PH * PT);
    return `q ${zahl(w)} 0 0 ${zahl(h)} 0 0 cm /Im Do Q\n1 J 1 j\n` + P.striche(s.striche, X, Y, s.W * PT) +
      P.text(s.texte, 'F1', PT, x => x * PT, y => h - (y - s.k * s.PH) * PT);
  }
  async function packen(bytes) {                         // FlateDecode (zlib), wenn der Browser es kann
    if (!window.CompressionStream) return null;
    try {
      const strom = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
      return new Uint8Array(await new Response(strom).arrayBuffer());
    } catch (_) { return null; }
  }
  async function pdf(seiten, titel) {
    const enc = new TextEncoder(), teile = [], lagen = [];
    let laenge = 0;
    const schreib = x => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); laenge += b.length; };
    const obj = (n, d) => { lagen[n] = laenge; schreib(`${n} 0 obj\n${d}\nendobj\n`); };
    const strom = async (n, d, daten, gepackt = true) => {
      const roh = typeof daten === 'string' ? enc.encode(daten) : daten, z = gepackt ? await packen(roh) : null;
      lagen[n] = laenge;
      schreib(`${n} 0 obj\n<< ${d}${z ? ' /Filter /FlateDecode' : ''} /Length ${(z || roh).length} >>\nstream\n`);
      schreib(z || roh); schreib('\nendstream\nendobj\n');
    };
    const utf16 = s => '<FEFF' + [...s].map(ch => { const c = ch.codePointAt(0); return (c > 0xFFFF ? 0x3F : c).toString(16).padStart(4, '0'); }).join('') + '>';
    schreib('%PDF-1.7\n%âãÏÓ\n');
    const ERSTE = 10, kinder = seiten.map((_, i) => `${ERSTE + 3 * i} 0 R`);
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${kinder.join(' ')}] /Count ${seiten.length} >>`);
    obj(3, '<< /Type /Font /Subtype /Type0 /BaseFont /GlyphLessFont /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 8 0 R >>');
    obj(4, '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /GlyphLessFont /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> ' +
      '/FontDescriptor 5 0 R /DW 500 /CIDToGIDMap 7 0 R >>');
    obj(5, '<< /Type /FontDescriptor /FontName /GlyphLessFont /Flags 5 /FontBBox [0 -200 500 800] /ItalicAngle 0 /Ascent 800 ' +
      '/Descent -200 /CapHeight 800 /StemV 80 /FontFile2 6 0 R >>');
    const ttf = P.ttf();
    await strom(6, `/Length1 ${ttf.length}`, ttf, false);
    await strom(7, '', P.karte());
    await strom(8, '', P.cmap());
    const d = new Date(), z2 = n => String(n).padStart(2, '0');
    obj(9, `<< /Title ${utf16(titel)} /Producer (tafelbild) /CreationDate (D:${d.getFullYear()}${z2(d.getMonth() + 1)}${z2(d.getDate())}` +
      `${z2(d.getHours())}${z2(d.getMinutes())}${z2(d.getSeconds())}) >>`);
    for (let i = 0; i < seiten.length; i++) {
      const s = seiten[i], n = ERSTE + 3 * i, w = s.W * PT, h = s.PH * PT;
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${zahl(w)} ${zahl(h)}] /Resources << /Font << /F1 3 0 R >> ` +
        `/XObject << /Im ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
      await strom(n + 1, '', inhalt(s, w, h));
      await strom(n + 2, `/Type /XObject /Subtype /Image /Width ${s.bild.breite} /Height ${s.bild.hoehe} /ColorSpace /DeviceRGB ` +
        '/BitsPerComponent 8 /Filter /DCTDecode', s.bild.daten, false);
    }
    const anzahl = ERSTE + 3 * seiten.length, xref = laenge;
    let x = `xref\n0 ${anzahl}\n0000000000 65535 f \n`;
    for (let n = 1; n < anzahl; n++) x += lagen[n] === undefined ? '0000000000 65535 f \n' : `${String(lagen[n]).padStart(10, '0')} 00000 n \n`;
    schreib(x + `trailer\n<< /Size ${anzahl} /Root 1 0 R /Info 9 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(teile, {type: 'application/pdf'});
  }

  return {erstellen, dateiname, offen: D.offen};
}());

/* --- Handschrift-Erkennung (TafelSchrift; Hintergrund: tafelbild_via_claude/ocr/PLAN.md). Nur mit Einrichtungs-Code
       (Export-Dialog, TafelDialog: "Handschrift erkennen: einrichten"; Code = Adresse des NAS + Schluessel, von der Seite
       /ocr/ der Schul-Website), sonst schickt das Tafelbild nie etwas - die Tafelbilder sind oeffentlich, auch Schueler
       schreiben darin. Gespeichert im localStorage (gilt fuer alle Tafelbilder der Site; die Home-Bildschirm-App auf dem
       iPad hat einen eigenen Speicher und wird dort eingerichtet).
       - Zeilen: die Striche einer Folie (ohne Textmarker) wie tafelbild_via_claude/ocr/messen.py gruppiert - in
         Zeitfolge, ein Strich gehoert zur Zeile, deren Mittelband er trifft und die hoechstens 2,5 Buchstabenhoehen
         entfernt ist; Punkte, Umlaute und Querstriche (auch ein T-Balken vor dem Stamm) zur Zeile darunter.
       - Erkannt wird beim Schreiben: Ruht die Schrift 2 s (die zuletzt beschriebene Zeile 6 s), beim Stift-Aus und beim
         Folienwechsel geht jede unbekannte Zeile als PNG ans NAS - schwarz auf weiss, einheitlich gross, nur die Tinte.
         Hoechstens eine Anfrage gleichzeitig, keine waehrend eines Strichs. Nicht erreichbar: 1 min Pause, ohne Meldung.
       - Ergebnis je Zeile unter dem Fingerabdruck ihrer Form (relativ zur Zeile: Verschieben mit dem Lasso behaelt ihn,
         Radieren oder Dazuschreiben nicht); TafelSpeicher merkt es mit der Schrift (Ablauf, "Notizen loeschen").
       - Export: Fehlendes hoechstens 3 s lang nachholen, dann ohne; der Text liegt unsichtbar ueber der Zeile, wortweise,
         wenn die Zahl der Woerter zu den Luecken der Schrift passt. --- */
window.TafelSchrift = (function () {
  'use strict';
  const F = window.TafelFolien, S = window.TafelStift, X = window.TafelDialog;
  const bereich = document.querySelector('main.folien');
  if (!F || !S || !bereich) return null;
  const SPEICHER = 'tafelbild-handschrift', RUHE = 2000, RUHE_AKTIV = 6000, PAUSE = 60000;
  const JE_ANFRAGE = 6, WARTEN = 30000, EXPORT_WARTEN = 3000;
  // WORT: Luecke zwischen Woertern ab 0,7 Buchstabenhoehen (Druckschrift: Buchstaben stehen einzeln; auf den Testdaten
  // passt so in 12 von 16 Zeilen die Zahl der Stuecke zur Zahl der Woerter, sonst eine Box fuer die ganze Zeile)
  const WORT = .7, LUECKE = 2.5, KLEIN = .4, BAND_PX = 40, STRICH_PX = 3.5, RAND_PX = 12, MAX_B = 3800, MAX_H = 560;

  /* --- Zeilen bilden (wie messen.py; Masse in px, W x H = Folienbereich) --- */
  const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const ueberlapp = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  function strich(s, i, W, H) {
    const p = s.pkte.map(([x, y]) => [x * W, y * H]);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    p.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    return {s, i, p, x0, x1, y0, y1, h: y1 - y0, w: x1 - x0, cy: (y0 + y1) / 2};
  }
  class Zeile {
    constructor(st) { this.st = [st]; this.b = null; }
    dazu(st) { this.st.push(st); this.b = null; }
    get x0() { return Math.min(...this.st.map(s => s.x0)); }
    get x1() { return Math.max(...this.st.map(s => s.x1)); }
    get y0() { return Math.min(...this.st.map(s => s.y0)); }
    get y1() { return Math.max(...this.st.map(s => s.y1)); }
    band() {                                             // Mittelband: Median der Ober-/Unterkanten der hohen Striche
      if (!this.b) {
        const mh = Math.max(...this.st.map(s => s.h)), hohe = this.st.filter(s => s.h >= .45 * mh);
        const o = median(hohe.map(s => s.y0)), u = median(hohe.map(s => s.y1));
        this.b = [o, u, Math.max(u - o, 1)];
      }
      return this.b;
    }
  }
  const luecke = (a, b) => Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1));
  function passt(z, s) {                                 // Abstandsmass Strich -> Zeile, oder null
    const [o, u, lh] = z.band(), klein = s.h < KLEIN * lh, skala = klein ? lh : Math.max(lh, s.h), l = luecke(z, s);
    if (l > (klein ? .8 : LUECKE) * skala) return null;
    if (klein) { if (!(o - .9 * lh <= s.cy && s.cy <= u + .5 * lh)) return null; }
    else if (ueberlapp(o, u, s.y0, s.y1) < .4 * Math.min(lh, Math.max(s.h, 1))) return null;
    return l / skala + Math.abs(s.cy - (o + u) / 2) / lh;
  }
  function gehoertZu(gross, klein) {
    const [o, u, l] = gross.band(), cy = (klein.y0 + klein.y1) / 2;
    return o - .9 * l <= cy && cy <= u + .5 * l && luecke(gross, klein) < .8 * l;
  }
  function gleicheZeile(a, b) {
    const [oa, ua, la] = a.band(), [ob, ub, lb] = b.band();
    return luecke(a, b) <= LUECKE * Math.max(la, lb) && ueberlapp(oa, ua, ob, ub) >= .5 * Math.min(la, lb);
  }
  function zeilen(liste, W, H) {                          // Striche (folien.js-Format) -> Zeilen in Lesereihenfolge
    const zs = [];
    let letzte = -1;
    liste.forEach((roh, i) => {
      if (roh.marker || roh.bild || !roh.pkte.length) return;   // Textmarker und Bilder sind keine Schrift
      const s = strich(roh, i, W, H);
      let best = null;
      zs.forEach((z, k) => {
        const d = passt(z, s);
        if (d !== null && (best === null || d - (k === letzte ? .5 : 0) < best[0])) best = [d - (k === letzte ? .5 : 0), k];
      });
      if (best) { zs[best[1]].dazu(s); letzte = best[1]; } else { zs.push(new Zeile(s)); letzte = zs.length - 1; }
    });
    for (let geaendert = true; geaendert;) {             // Nachgetragenes und getrennt Begonnenes zusammenlegen
      geaendert = false;
      aussen: for (let a = 0; a < zs.length; a++) for (let b = 0; b < zs.length; b++) {
        if (a === b) continue;
        const la = zs[a].band()[2], lb = zs[b].band()[2];
        let ok;
        if (lb < KLEIN * la) ok = gehoertZu(zs[a], zs[b]);
        else if (la < KLEIN * lb) continue;
        else ok = gleicheZeile(zs[a], zs[b]);
        if (ok) {
          zs[a].st = zs[a].st.concat(zs[b].st).sort((p, q) => p.i - q.i); zs[a].b = null;
          zs.splice(b, 1); geaendert = true; break aussen;
        }
      }
    }
    const mitte = z => { const [o, u] = z.band(); return (o + u) / 2; };
    zs.sort((a, b) => mitte(a) - mitte(b) || a.x0 - b.x0);
    const out = [];
    for (const z of zs) {                                // gleiche Hoehe (Mittelbaender decken sich): links zuerst
      if (out.length) {
        const v = out[out.length - 1], [o1, u1, l1] = v.band(), [o2, u2, l2] = z.band();
        if (ueberlapp(o1, u1, o2, u2) > .5 * Math.min(l1, l2) && z.x0 < v.x0) { out.splice(out.length - 1, 0, z); continue; }
      }
      out.push(z);
    }
    return out;
  }
  function fingerabdruck(z) {                            // Form relativ zur Zeile (FNV-1a ueber gerundete Punkte)
    let h = 0x811c9dc5;
    const x0 = Math.min(...z.st.map(s => Math.min(...s.s.pkte.map(p => p[0])))),
      y0 = Math.min(...z.st.map(s => Math.min(...s.s.pkte.map(p => p[1]))));
    const dazu = n => { h ^= n & 0xffff; h = Math.imul(h, 16777619); h ^= n >>> 16; h = Math.imul(h, 16777619); };
    z.st.forEach(s => {
      dazu(Math.round(s.s.breite * 1e5)); dazu(s.s.pkte.length);
      s.s.pkte.forEach(([x, y]) => { dazu(Math.round((x - x0) * 2000)); dazu(Math.round((y - y0) * 2000)); });
    });
    return (h >>> 0).toString(36) + z.st.length.toString(36);
  }

  /* --- Zeile als Bild: schwarz auf weiss, Mittelband 40 px, Strich 3,5 px --- */
  function rendern(z) {
    let f = BAND_PX / z.band()[2];
    const bw = z.x1 - z.x0, bh = z.y1 - z.y0;
    f = Math.min(f, (MAX_B - 2 * RAND_PX) / Math.max(bw, 1), (MAX_H - 2 * RAND_PX) / Math.max(bh, 1));
    const c = document.createElement('canvas');
    c.width = Math.ceil(bw * f + 2 * RAND_PX); c.height = Math.ceil(bh * f + 2 * RAND_PX);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = ctx.fillStyle = '#000'; ctx.lineWidth = STRICH_PX; ctx.lineCap = ctx.lineJoin = 'round';
    const P = ([x, y]) => [(x - z.x0) * f + RAND_PX, (y - z.y0) * f + RAND_PX];
    z.st.forEach(s => {
      const p = s.p.map(P);
      if (p.length === 1 || (s.w * f < 1 && s.h * f < 1)) {
        ctx.beginPath(); ctx.arc(p[0][0], p[0][1], STRICH_PX / 2, 0, 2 * Math.PI); ctx.fill(); return;
      }
      ctx.beginPath(); ctx.moveTo(...p[0]); p.slice(1).forEach(q => ctx.lineTo(...q)); ctx.stroke();
    });
    return c.toDataURL('image/png').split(',')[1];
  }

  /* --- Einrichtungs-Code --- */
  function lesen(text) {                                 // "https://host/api/ocr#SCHLUESSEL" -> {basis, schluessel} | null
    try {
      const u = new URL(String(text).trim()), k = decodeURIComponent(u.hash.slice(1));
      const ok = u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname));
      return ok && /^[\w-]{20,}$/.test(k) ? {basis: u.origin + u.pathname.replace(/\/+$/, ''), schluessel: k} : null;
    } catch (_) { return null; }
  }
  let code = null;
  try { code = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); } catch (_) { code = null; }
  if (code && !(code.basis && code.schluessel)) code = null;

  async function anfrage(pfad, body, signal) {           // -> {status, daten}; wirft bei Netzfehler/Abbruch
    const r = await fetch(code.basis + pfad, {method: body ? 'POST' : 'GET', signal, cache: 'no-store', credentials: 'omit',
      headers: Object.assign({Authorization: 'Bearer ' + code.schluessel}, body ? {'Content-Type': 'application/json'} : {}),
      body: body ? JSON.stringify(body) : undefined});
    let daten = null;
    try { daten = await r.json(); } catch (_) { /* leer */ }
    return {status: r.status, daten, warten: Number(r.headers.get('Retry-After')) || 0};
  }
  const mitFrist = (ms, aussen) => {                     // AbortSignal nach ms (oder wenn aussen abbricht)
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    if (aussen) aussen.addEventListener('abort', () => c.abort());
    return {signal: c.signal, fertig: () => clearTimeout(t)};
  };

  /* --- Ergebnisse --- */
  const ergebnisse = new Map();                          // Folien-Element -> Map(Fingerabdruck -> Text)
  const unterwegs = new Set();
  const groesse = f => { const b = F.basis(f); return [b.breite || 1, b.hoehe || 1]; };   // Rahmen der Striche
  const strichListe = f => new Map(S.alle()).get(f) || [];
  function fehlend(f, ohneAktive) {                      // [{f, z, fp}] der Zeilen ohne Ergebnis
    const liste = strichListe(f), bekannt = ergebnisse.get(f) || new Map();
    const [W, H] = groesse(f), out = [];
    const letzter = liste.length - 1;
    for (const z of zeilen(liste, W, H)) {
      const fp = fingerabdruck(z);
      if (bekannt.has(fp) || unterwegs.has(fp)) continue;
      if (ohneAktive && z.st.some(s => s.i === letzter)) continue;
      out.push({f, z, fp});
    }
    return out;
  }
  function merken(f, fp, text) {
    if (!ergebnisse.has(f)) ergebnisse.set(f, new Map());
    ergebnisse.get(f).set(fp, String(text || ''));
  }
  const gemerkt = () => document.dispatchEvent(new Event('tafel-ocr'));   // TafelSpeicher speichert dann

  async function senden(stuecke, signal) {               // -> true, wenn beantwortet; Zustand je Antwort
    stuecke.forEach(t => unterwegs.add(t.fp));
    try {
      const zeilen_ = [];
      for (const t of stuecke) {
        zeilen_.push({id: t.fp, png: rendern(t.z)});
        await new Promise(ok => setTimeout(ok, 0));      // Bilder nacheinander, der Stift bleibt fluessig
      }
      const a = await anfrage('/lines', {lines: zeilen_}, signal);
      if (a.daten && Array.isArray(a.daten.lines)) {
        const von = new Map(stuecke.map(t => [t.fp, t.f]));
        a.daten.lines.forEach(l => { if (von.has(l.id)) merken(von.get(l.id), l.id, l.text); });
        if (a.daten.lines.length) gemerkt();
      }
      if (a.status === 200) { nas = 'ok'; return true; }
      if (a.status === 401) nas = 'falsch';
      else { nas = 'aus'; pauseBis = Date.now() + (a.status === 429 ? Math.max(a.warten, 1) * 1000 : PAUSE); }
      return false;
    } catch (_) {
      if (!signal || !signal.aborted || nas !== 'ok') { nas = 'aus'; pauseBis = Date.now() + PAUSE; }
      return false;
    } finally { stuecke.forEach(t => unterwegs.delete(t.fp)); }
  }

  /* --- Im Hintergrund beim Schreiben --- */
  let nas = 'unbekannt', pauseBis = 0, laeuft = false, uhr = null, letzterStrich = 0, unten = false;
  const planen = ms => { clearTimeout(uhr); uhr = code ? setTimeout(lauf, Math.max(0, ms)) : null; };
  async function lauf() {
    uhr = null;
    if (!code || nas === 'falsch' || laeuft || document.hidden) return;
    const jetzt = Date.now();
    if (jetzt < pauseBis) { planen(pauseBis - jetzt); return; }
    if (unten || (S.an() && jetzt - letzterStrich < RUHE)) { planen(RUHE - (jetzt - letzterStrich) + 50); return; }
    if (navigator.onLine === false) { planen(PAUSE); return; }
    const aktiv = F.folie(), ruhig = jetzt - letzterStrich >= RUHE_AKTIV || !S.an();
    let offen = fehlend(aktiv, !ruhig);
    for (const [f] of S.alle()) if (f !== aktiv && offen.length < JE_ANFRAGE) offen = offen.concat(fehlend(f, false));
    if (!offen.length) { if (!ruhig) planen(RUHE_AKTIV - (jetzt - letzterStrich) + 50); return; }
    laeuft = true;
    const frist = mitFrist(WARTEN);
    const ok = await senden(offen.slice(0, JE_ANFRAGE), frist.signal);
    frist.fertig(); laeuft = false;
    if (ok) planen(0);                                   // weiter, bis nichts mehr fehlt
    else if (nas !== 'falsch') planen(pauseBis - Date.now());
  }
  document.addEventListener('tafel-schrift', () => { letzterStrich = Date.now(); planen(RUHE); });
  document.addEventListener('tafel-folie', () => planen(0));
  new MutationObserver(() => { if (!S.an()) planen(0); }).observe(document.body, {attributes: true, attributeFilter: ['class']});
  // Waehrend ein Stift/eine Maus aufliegt, nichts rendern oder schicken
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') unten = true; }, true);
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => { if (e.pointerType !== 'touch') unten = false; }, true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) planen(RUHE); });
  addEventListener('online', () => { pauseBis = 0; planen(RUHE); });

  /* --- Export --- */
  async function nachholen(liste, melden) {             // Fehlendes der Folien parallel, insgesamt hoechstens 3 s
    if (!code || nas === 'falsch' || navigator.onLine === false) return;
    const offen = liste.flatMap(f => fehlend(f, false));
    if (!offen.length) return;
    if (melden) melden(`Handschrift wird erkannt … (${offen.length} Zeile${offen.length === 1 ? '' : 'n'})`);
    const frist = mitFrist(EXPORT_WARTEN);
    const teile = [];
    for (let i = 0; i < offen.length; i += JE_ANFRAGE) teile.push(senden(offen.slice(i, i + JE_ANFRAGE), frist.signal));
    await Promise.race([Promise.allSettled(teile), new Promise(ok => frist.signal.addEventListener('abort', ok))]);
    frist.fertig();
    planen(RUHE);                                        // was nicht fertig wurde, holt der Hintergrund nach
  }
  // Unsichtbarer Text fuer den Export: {s, x, y, w, h} in px des Rahmens, also relativ mal W x H (TafelFolien.basis;
  // Tafelbild-Blaetter: Inhaltskoordinaten wie textSammeln in TafelExport)
  function texte(f, W, H) {
    const bekannt = ergebnisse.get(f), out = [];
    if (!bekannt) return out;
    for (const z of zeilen(strichListe(f), W, H)) {
      const text = (bekannt.get(fingerabdruck(z)) || '').trim();
      if (!text) continue;
      const woerter = text.split(/\s+/), lh = z.band()[2];
      const gross = z.st.filter(s => s.h >= KLEIN * lh).sort((a, b) => a.x0 - b.x0), stuecke = [];
      gross.forEach(s => {
        const l = stuecke[stuecke.length - 1];
        if (l && s.x0 <= l[1] + WORT * lh) l[1] = Math.max(l[1], s.x1); else stuecke.push([s.x0, s.x1]);
      });
      const y = z.y0, h = Math.max(z.y1 - z.y0, 1);
      if (stuecke.length === woerter.length && woerter.length > 1)
        woerter.forEach((s, i) => out.push({s, x: stuecke[i][0], y, w: Math.max(stuecke[i][1] - stuecke[i][0], 1), h}));
      else out.push({s: text, x: z.x0, y, w: Math.max(z.x1 - z.x0, 1), h});
    }
    return out;
  }

  /* --- Speichern mit der Schrift (TafelSpeicher): nur Ergebnisse der jetzigen Zeilen --- */
  function sichern(f) {
    const bekannt = ergebnisse.get(f);
    if (!bekannt || !bekannt.size) return undefined;
    const [W, H] = groesse(f), fps = new Set(zeilen(strichListe(f), W, H).map(fingerabdruck));
    const liste = [...bekannt].filter(([fp]) => fps.has(fp));
    return liste.length ? liste : undefined;
  }
  function laden(f, liste) {
    if (Array.isArray(liste)) liste.forEach(([fp, text]) => merken(f, fp, text));
  }

  /* --- Im Export-Dialog: Zeile unter den Knoepfen, Einrichten --- */
  const e = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const ZUSTAND = {ok: 'verbunden', aus: 'Server nicht erreichbar', falsch: 'Code gilt nicht mehr', bereit: 'Erkennung startet noch'};
  function zeile() {
    if (!code) return '<button type="button" class="schrift-einrichten">Handschrift erkennen: einrichten</button>';
    return '<p class="schrift-zeile">Handschrift-Erkennung: <span class="schrift-zustand">prüfe …</span> ' +
      '<button type="button" class="schrift-einrichten">ändern</button></p>';
  }
  async function pruefen(c = code) {                     // -> 'ok' | 'bereit' (Modell laedt) | 'aus' | 'falsch'
    const alt = code; code = c;
    const frist = mitFrist(5000);
    try {
      const a = await anfrage('/status', null, frist.signal);
      return a.status === 200 ? (a.daten && a.daten.ready === false ? 'bereit' : 'ok') : a.status === 401 ? 'falsch' : 'aus';
    } catch (_) { return 'aus'; } finally { frist.fertig(); code = alt; }
  }
  const dialog = document.querySelector('.export-dialog');
  async function zustandZeigen() {
    const el = dialog && dialog.querySelector('.schrift-zustand');
    if (!el) return;
    const z = await pruefen();
    if (z === 'ok' || z === 'falsch') nas = z;
    if (z === 'ok') pauseBis = 0;
    el.textContent = ZUSTAND[z]; el.dataset.zustand = z;
  }
  function einrichten(meldung = '') {
    X.zeigeDialog('<p class="schrift-hilfe">Einrichtungs-Code von der Seite <em>Handschrift-Erkennung</em> der ' +
      'Schul-Website einfügen. Danach werden ruhende Zeilen deiner Stiftschrift dort erkannt und unsichtbar ins PDF ' +
      'gelegt.</p><textarea class="schrift-code" rows="3" aria-label="Einrichtungs-Code" autocapitalize="off" ' +
      'autocomplete="off" spellcheck="false"></textarea>' +
      `<p class="schrift-meldung"${meldung ? '' : ' hidden'}>${e(meldung)}</p>` +
      '<div class="schrift-knoepfe"><button type="button" class="schrift-speichern export-weiter">Speichern</button>' +
      (code ? '<button type="button" class="schrift-entfernen">Entfernen</button>' : '') +
      '<button type="button" class="schrift-zurueck">Zurück</button></div>');
    const t = dialog.querySelector('.schrift-code'); if (t) t.focus({preventScroll: true});
  }
  if (dialog && X) {
    new MutationObserver(() => { if (dialog.querySelector('.schrift-zustand:not([data-zustand])')) zustandZeigen(); })
      .observe(dialog, {childList: true, subtree: true});
    dialog.addEventListener('click', async ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.classList.contains('schrift-einrichten')) einrichten();
      else if (b.classList.contains('schrift-zurueck')) X.wahl();
      else if (b.classList.contains('schrift-entfernen')) { await setzen(null); X.wahl(); } else if (b.classList.contains('schrift-speichern')) {
        const text = dialog.querySelector('.schrift-code').value;
        if (!lesen(text)) { einrichten(MELDUNG.ungueltig); return; }
        b.disabled = true; b.textContent = 'Prüfe …';
        const z = await setzen(text);
        if (z === 'falsch') { einrichten(MELDUNG.falsch); return; }
        X.wahl();
      }
    });
  }
  planen(RUHE);

  /* --- Einrichten von aussen (myNotes: Einstellungen der Startseite) --- */
  const MELDUNG = {ungueltig: 'Das ist kein Einrichtungs-Code (er beginnt mit https:// und endet mit # und dem Schlüssel).',
    falsch: 'Dieser Code gilt nicht (mehr). Auf der Seite Handschrift-Erkennung den aktuellen kopieren.'};
  // Code pruefen und speichern (null: entfernen). -> 'ok' | 'bereit' | 'aus' (gespeichert; der Server kann spaeter
  // erreichbar sein), 'falsch' | 'ungueltig' (nicht gespeichert), 'entfernt'. Ereignis 'tafel-geraetecode', wenn
  // sich der Code geaendert hat (myNotes: die Sicherung nutzt denselben Code)
  const gewechselt = () => document.dispatchEvent(new CustomEvent('tafel-geraetecode'));
  async function setzen(text) {
    if (text === null) {
      code = null; nas = 'unbekannt'; clearTimeout(uhr);
      try { localStorage.removeItem(SPEICHER); } catch (_) { /* privater Modus */ }
      gewechselt();
      return 'entfernt';
    }
    const neu = lesen(text);
    if (!neu) return 'ungueltig';
    const z = await pruefen(neu);
    if (z === 'falsch') return z;
    code = neu; nas = z === 'ok' ? 'ok' : 'unbekannt'; pauseBis = 0;
    try { localStorage.setItem(SPEICHER, JSON.stringify(code)); } catch (_) { /* privater Modus: nur fuer diese Sitzung */ }
    planen(RUHE);
    gewechselt();
    return z;
  }

  return {zeilen, fingerabdruck, rendern, lesen, nachholen, texte, sichern, laden, zeile, setzen, MELDUNG,
    pruefen: () => (code ? pruefen() : Promise.resolve('keiner')),
    eingerichtet: () => Boolean(code), zustand: () => nas, ergebnisse: f => [...(ergebnisse.get(f) || [])],
    zugang: () => (code ? {basis: code.basis, schluessel: code.schluessel} : null)};   // fuer andere Dienste des NAS
}());
