
/* Informatisches Problemloesen: Eingabe und Anzeige fuer den Blocktyp "optimierung" (_optimierung.html).
 * Zwischenstaende rechnet OptimierungCore, gepruefte Rueckmeldungen kommen vom Server (optimierung.py).
 */
(function () {
  'use strict';
  const C = window.OptimierungCore;
  const FARBEN = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316'];
  const FARBNAMEN = ['Rot', 'Blau', 'Grün', 'Gelb', 'Lila', 'Orange'];
  // Affenpuzzle: wie AFFE_KOPF/AFFE_KOERPER/AFFEN_FELL in optimierung.py (obere Kante, {f} = Fellfarbe)
  const AFFENFARBE = {"rot": "#b91c1c", "blau": "#2563eb", "gruen": "#15803d", "gelb": "#d97706"};
  const AFFE_KOPF = [
    "<rect x=\"45\" y=\"0\" width=\"10\" height=\"9\" fill=\"{f}\"/>",
    "<circle cx=\"36\" cy=\"24\" r=\"6.5\" fill=\"{f}\" stroke=\"#44403c\" stroke-width=\"1\"/>",
    "<circle cx=\"36\" cy=\"24\" r=\"3.5\" fill=\"#f3c9a0\"/>",
    "<circle cx=\"64\" cy=\"24\" r=\"6.5\" fill=\"{f}\" stroke=\"#44403c\" stroke-width=\"1\"/>",
    "<circle cx=\"64\" cy=\"24\" r=\"3.5\" fill=\"#f3c9a0\"/>",
    "<circle cx=\"50\" cy=\"21\" r=\"13.5\" fill=\"{f}\" stroke=\"#44403c\" stroke-width=\"1\"/>",
    "<path d=\"M45 33 Q50 39 55 33 Z\" fill=\"{f}\"/>",
    "<ellipse cx=\"50\" cy=\"18\" rx=\"10.5\" ry=\"9.5\" fill=\"#f3c9a0\"/>",
    "<ellipse cx=\"50\" cy=\"12.5\" rx=\"7\" ry=\"5\" fill=\"#f8dcc0\"/>",
    "<circle cx=\"45.5\" cy=\"21.5\" r=\"1.9\" fill=\"#1c1917\"/>",
    "<circle cx=\"54.5\" cy=\"21.5\" r=\"1.9\" fill=\"#1c1917\"/>",
    "<circle cx=\"48.3\" cy=\"14\" r=\".8\" fill=\"#78350f\"/>",
    "<circle cx=\"51.7\" cy=\"14\" r=\".8\" fill=\"#78350f\"/>",
    "<path d=\"M46.5 10.5 Q50 8 53.5 10.5\" stroke=\"#7c2d12\" stroke-width=\"1\" fill=\"none\" stroke-linecap=\"round\"/>",
  ].join('');
  const AFFE_KOERPER = [
    "<path d=\"M57 23 Q72 30 68 17\" stroke=\"{f}\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>",
    "<path d=\"M45 21 Q42 29 40 31\" stroke=\"{f}\" stroke-width=\"5.5\" fill=\"none\" stroke-linecap=\"round\"/>",
    "<path d=\"M55 21 Q58 29 60 31\" stroke=\"{f}\" stroke-width=\"5.5\" fill=\"none\" stroke-linecap=\"round\"/>",
    "<path d=\"M41 4 Q30 7 31 17\" stroke=\"{f}\" stroke-width=\"5.5\" fill=\"none\" stroke-linecap=\"round\"/>",
    "<path d=\"M59 4 Q70 7 69 17\" stroke=\"{f}\" stroke-width=\"5.5\" fill=\"none\" stroke-linecap=\"round\"/>",
    "<ellipse cx=\"50\" cy=\"12\" rx=\"11\" ry=\"13\" fill=\"{f}\" stroke=\"#44403c\" stroke-width=\"1\"/>",
    "<ellipse cx=\"50\" cy=\"13.5\" rx=\"6.5\" ry=\"8.5\" fill=\"#f3c9a0\"/>",
    "<circle cx=\"31\" cy=\"18.5\" r=\"3.2\" fill=\"#f3c9a0\"/>",
    "<circle cx=\"69\" cy=\"18.5\" r=\"3.2\" fill=\"#f3c9a0\"/>",
    "<ellipse cx=\"39\" cy=\"32.5\" rx=\"4.2\" ry=\"2.6\" fill=\"#f3c9a0\"/>",
    "<ellipse cx=\"61\" cy=\"32.5\" rx=\"4.2\" ry=\"2.6\" fill=\"#f3c9a0\"/>",
  ].join('');
  const SVGNS = 'http://www.w3.org/2000/svg';

  function endpunkt(mode) {
    return mode === 'student' ? '/schueler/antwort' : mode === 'preview' ? '/lehrer/vorschau/pruefen' : '/erkunden/pruefen';
  }

  function el(tag, attrs, text) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'class') e.className = v; else if (k in e && k !== 'style') e[k] = v; else e.setAttribute(k, v);
    });
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function svgEl(tag, attrs) {
    const e = document.createElementNS(SVGNS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    return e;
  }

  function zahl(w) { return w === Infinity || w === undefined || w === null ? '∞' : String(w); }

  function aufbauen(root) {
    const konfig = JSON.parse(root.querySelector('.opt-konfig').textContent);
    const art = konfig.art;
    const graph = konfig.graph;
    const werkzeug = root.querySelector('.opt-werkzeug');
    const feld = root.querySelector('.opt-feld');
    const standEl = root.querySelector('.opt-stand');
    const svg = root.querySelector('.opt-figur svg');
    const knopfZurueck = root.querySelector('[data-action="zurueck"]');
    let gespeichert = null;
    try {
      const roh = JSON.parse(root.querySelector('.graph-task-saved').textContent);
      gespeichert = roh ? JSON.parse(roh) : null;
    } catch (e) { gespeichert = null; }

    function melden(text, klasse) {
      const box = root.querySelector('.graph-task-feedback');
      box.innerHTML = '';
      if (text) box.appendChild(el('div', {class: 'feedback ' + klasse}, text));
    }

    const knotenG = id => svg && svg.querySelector(`.gsvg-knoten-g[data-knoten="${CSS.escape(id)}"]`);
    const kanteEls = i => svg ? [...svg.querySelectorAll(`.gsvg-kante[data-kante="${i}"]`)] : [];
    const labelVon = id => (graph.knoten.find(k => k.id === id) || {label: id}).label;

    function aufKnoten(fn) {
      if (!svg) return;
      svg.querySelectorAll('.gsvg-knoten-g').forEach(g => {
        g.classList.add('opt-klickbar');
        g.addEventListener('click', () => fn(g.dataset.knoten));
      });
    }

    function aufKanten(fn) {
      if (!svg) return;
      svg.querySelectorAll('.gsvg-treffer, .gsvg-kante, .gsvg-gewicht').forEach(k => {
        k.classList.add('opt-klickbar');
        k.addEventListener('click', () => fn(Number(k.dataset.kante)));
      });
    }

    let wert = () => ({});
    let zeichnen = () => {};
    let zuruecksetzen = () => {};

    // ------------------------------------------------------------- Faerben
    if (art === 'faerben') {
      let farben = (gespeichert && gespeichert.farben) || {};
      let aktiv = 0;
      const anzahl = konfig.farben || 4;
      const leiste = el('div', {class: 'opt-palette', role: 'group', 'aria-label': 'Farbe wählen'});
      for (let f = 0; f < anzahl; f++) {
        const b = el('button', {type: 'button', class: 'opt-farbe', title: FARBNAMEN[f]});
        b.style.background = FARBEN[f];
        b.textContent = String(f + 1);
        b.addEventListener('click', () => { aktiv = f; zeichnen(); });
        leiste.appendChild(b);
      }
      const radierer = el('button', {type: 'button', class: 'opt-farbe opt-radierer', title: 'Farbe entfernen'}, '⌫');
      radierer.addEventListener('click', () => { aktiv = null; zeichnen(); });
      leiste.appendChild(radierer);
      werkzeug.appendChild(leiste);
      if (konfig.reihenfolge) {
        werkzeug.appendChild(el('p', {class: 'opt-reihenfolge'},
          'Reihenfolge: ' + konfig.reihenfolge.map(labelVon).join(' → ')));
      }
      aufKnoten(id => {
        if (aktiv === null || farben[id] === aktiv) delete farben[id]; else farben[id] = aktiv;
        zeichnen();
      });
      wert = () => ({farben});
      zuruecksetzen = () => { farben = {}; };
      zeichnen = () => {
        leiste.querySelectorAll('.opt-farbe').forEach((b, i) =>
          b.classList.toggle('aktiv', i === aktiv || (aktiv === null && b === radierer)));
        graph.knoten.forEach(k => {
          const g = knotenG(k.id);
          if (!g) return;
          const kreis = g.querySelector('.gsvg-kreis');
          const f = farben[k.id];
          kreis.style.fill = f === undefined ? '' : FARBEN[f];
        });
        const konflikte = new Set(C.farbKonflikte(graph, farben));
        graph.kanten.forEach((_, i) => kanteEls(i).forEach(k => k.classList.toggle('opt-konflikt', konflikte.has(i))));
        standEl.textContent = `Benutzte Farben: ${C.benutzteFarben(farben)} · Konflikte: ${konflikte.size}`;
      };
    }

    // ------------------------------------------------------------- Spannbaum
    if (art === 'spannbaum') {
      let auswahl = new Set((gespeichert && gespeichert.kanten) || []);
      aufKanten(i => { if (auswahl.has(i)) auswahl.delete(i); else auswahl.add(i); zeichnen(); });
      wert = () => ({kanten: [...auswahl]});
      zuruecksetzen = () => { auswahl = new Set(); };
      zeichnen = () => {
        graph.kanten.forEach((_, i) => kanteEls(i).forEach(k => k.classList.toggle('opt-gewaehlt', auswahl.has(i))));
        const s = C.spannbaumStand(graph, [...auswahl]);
        standEl.textContent = `Ausgewählte Kanten: ${auswahl.size} · Gesamtlänge: ${s.gewicht}`;
      };
    }

    // ------------------------------------------------------------- Knotenueberdeckung
    if (art === 'ueberdeckung') {
      let auswahl = new Set((gespeichert && gespeichert.knoten) || []);
      // Greedy-Idee (ziel 'greedy'): Reihenfolge zaehlt - falsche Wahl sofort melden, zuruecknehmen nur von hinten
      const greedy = konfig.ziel === 'greedy';
      if (greedy) {
        knopfZurueck.hidden = false;
        knopfZurueck.addEventListener('click', () => { auswahl.delete([...auswahl].pop()); melden(''); zeichnen(); });
      }
      aufKnoten(id => {
        if (greedy) {
          if (auswahl.has(id)) { melden('Hier steht schon eine Kamera. Mit „Schritt zurück“ nimmst du die letzte weg.', 'incorrect'); return; }
          if (!C.greedyKamera(graph, [...auswahl], id)) {
            melden(`An ${labelVon(id)} kommen gerade nicht die meisten unbewachten Wege zusammen.`, 'incorrect'); return;
          }
          melden('');
          auswahl.add(id);
        } else if (auswahl.has(id)) auswahl.delete(id); else auswahl.add(id);
        zeichnen();
      });
      wert = () => ({knoten: [...auswahl]});
      zuruecksetzen = () => { auswahl = new Set(); };
      zeichnen = () => {
        graph.knoten.forEach(k => { const g = knotenG(k.id); if (g) g.classList.toggle('opt-kamera', auswahl.has(k.id)); });
        const offen = new Set(C.offeneKanten(graph, [...auswahl]));
        graph.kanten.forEach((_, i) => kanteEls(i).forEach(k => {
          k.classList.toggle('opt-offen', offen.has(i));
          k.classList.toggle('opt-gewaehlt', !offen.has(i));
        }));
        standEl.textContent = `Kameras: ${auswahl.size} · nicht überwachte Kanten: ${offen.size}`;
      };
    }

    // ------------------------------------------------------------- Rundreise
    if (art === 'rundreise') {
      let route = (gespeichert && gespeichert.route) || [];
      const nb = C.nachbarn(graph);
      knopfZurueck.hidden = false;
      knopfZurueck.addEventListener('click', () => { route.pop(); zeichnen(); });
      aufKnoten(id => {
        if (!route.length) {
          if (id !== konfig.start) { melden(`Die Rundreise beginnt in ${labelVon(konfig.start)}.`, 'incorrect'); return; }
        } else {
          const letzter = route[route.length - 1];
          if (nb[letzter][id] === undefined) { melden('Dorthin gibt es keine direkte Verbindung.', 'incorrect'); return; }
          if (route.includes(id) && !(id === konfig.start && route.length === graph.knoten.length)) {
            melden('Diesen Ort hast du schon besucht.', 'incorrect'); return;
          }
          if (route.length === graph.knoten.length + 1) return;
        }
        melden('');
        route.push(id);
        zeichnen();
      });
      wert = () => ({route});
      zuruecksetzen = () => { route = []; };
      zeichnen = () => {
        const paare = new Set(route.slice(1).map((b, i) => [route[i], b].sort().join('|')));
        graph.kanten.forEach(([a, b], i) =>
          kanteEls(i).forEach(k => k.classList.toggle('opt-gewaehlt', paare.has([a, b].sort().join('|')))));
        graph.knoten.forEach(k => {
          const g = knotenG(k.id);
          if (g) g.classList.toggle('opt-besucht', route.includes(k.id));
        });
        const laenge = C.routeLaenge(graph, route);
        standEl.textContent = route.length
          ? `Route: ${route.map(labelVon).join(' → ')} · Länge: ${laenge === null ? '–' : laenge}`
          : `Klicke die Orte der Reihe nach an, beginnend in ${labelVon(konfig.start)}.`;
      };
    }

    // ------------------------------------------------------------- Dijkstra (ohne Pseudocode, Werte am Knoten)
    if (art === 'dijkstra') {
      const gefuehrt = konfig.modus !== 'ueben';
      let fest, werte, verlauf, offenerSchritt;
      const beginnen = () => {
        fest = []; werte = {}; verlauf = {}; offenerSchritt = null;
        graph.knoten.forEach(k => { werte[k.id] = Infinity; verlauf[k.id] = []; });
        werte[konfig.start] = 0;
      };
      beginnen();
      if (gespeichert && gespeichert.fest) {
        fest = gespeichert.fest.slice();
        Object.entries(gespeichert.abstand || {}).forEach(([k, v]) => { werte[k] = v === null ? Infinity : v; });
      }
      const schilder = {};
      if (svg) {
        const ebene = svgEl('g', {class: 'opt-dijkstra-werte'});
        svg.appendChild(ebene);
        graph.knoten.forEach(k => {
          const g = knotenG(k.id);
          const c = g && g.querySelector('circle');
          if (!c) return;
          const x = Number(c.getAttribute('cx')), y = Number(c.getAttribute('cy'));
          const t = svgEl('text', {x: x, y: y - 27, 'text-anchor': 'middle', class: 'opt-wert'});
          ebene.appendChild(t);
          schilder[k.id] = t;
        });
      }
      const eingabe = el('div', {class: 'opt-dijkstra-eingabe', hidden: true});
      feld.appendChild(eingabe);
      knopfZurueck.hidden = true;

      // Gefuehrte Einfuehrung (Option "anleitung" = Zahl der Knoten): sagt genau, wo man klickt und was man eintraegt -
      // neuer Wert statt ∞, kleinerer Wert ueberschreibt, groesserer bleibt. Danach allein weiter, Hilfe wieder einblendbar.
      const anleitungBis = Number(konfig.anleitung) || 0;
      // 'auto': bis anleitungBis Knoten festgelegt sind; true: wieder eingeblendet; false: aus
      let anleitungAn = anleitungBis ? 'auto' : false;
      const anleitungEl = el('div', {class: 'opt-anleitung', hidden: true});
      if (anleitungBis) feld.insertBefore(anleitungEl, feld.firstChild);
      const gewicht = C.nachbarn(graph);
      function anleitungZeigen() {
        if (!anleitungBis) return;
        if (svg) svg.querySelectorAll('.opt-tipp').forEach(g => g.classList.remove('opt-tipp'));
        anleitungEl.innerHTML = '';
        anleitungEl.hidden = fest.length === graph.knoten.length && !offenerSchritt;
        if (anleitungEl.hidden) return;
        const knopf = (text, an) => {
          const b = el('button', {type: 'button', class: 'btn btn-hint btn-sm'}, text);
          b.addEventListener('click', () => { anleitungAn = an; anleitungZeigen(); });
          return b;
        };
        if (anleitungAn === false || (anleitungAn === 'auto' && fest.length >= anleitungBis && !offenerSchritt)) {
          anleitungEl.appendChild(el('p', {}, fest.length >= anleitungBis
            ? `Die ersten ${anleitungBis} Knoten hast du mit Anleitung festgelegt. Mach jetzt allein weiter.`
            : 'Die Anleitung ist ausgeblendet.'));
          anleitungEl.appendChild(knopf('💡 Anleitung wieder einblenden', true));
          return;
        }
        const liste = el('ol', {});
        if (!offenerSchritt) {
          const k = C.kleinsterOffener(graph, fest, werte);
          const g = knotenG(k);
          if (g) g.classList.add('opt-tipp');
          liste.appendChild(el('li', {}, fest.length
            ? `Unter den noch nicht festgelegten Knoten hat ${labelVon(k)} den kleinsten vorläufigen Abstand ` +
              `(${zahl(werte[k])}). Klicke auf ${labelVon(k)}, um ihn festzulegen.`
            : `Der Start ${labelVon(k)} hat den Abstand 0, alle anderen ∞. Klicke auf ${labelVon(k)}, um ihn festzulegen.`));
        } else {
          const k = offenerSchritt.knoten;
          liste.appendChild(el('li', {}, `${labelVon(k)} ist festgelegt (Abstand ${zahl(werte[k])}). ` +
            'Rechne für jeden noch offenen Nachbarn: Abstand von ' + labelVon(k) + ' + Kantengewicht.'));
          offenerSchritt.offen.forEach(n => {
            const neu = werte[k] + gewicht[k][n];
            const bisher = werte[n];
            let text = `${labelVon(n)}: ${zahl(werte[k])} + ${gewicht[k][n]} = ${neu}. `;
            if (bisher === Infinity) text += `Bisher steht dort ∞ – trage ${neu} ein.`;
            else if (neu < bisher) text += `${neu} ist kleiner als der bisherige Wert ${bisher}. Der Weg über ` +
              `${labelVon(k)} ist kürzer: Überschreibe die ${bisher} im Feld mit ${neu}.`;
            else text += `${neu} ist nicht kleiner als der bisherige Wert ${bisher}. Der Weg über ${labelVon(k)} ` +
              `ist kein Gewinn: Nicht überschreiben – lass ${bisher} im Feld stehen.`;
            liste.appendChild(el('li', {}, text));
          });
          liste.appendChild(el('li', {}, 'Klicke dann auf „Werte übernehmen“.'));
        }
        anleitungEl.appendChild(el('p', {class: 'opt-anleitung-kopf'}, '🧭 Anleitung'));
        anleitungEl.appendChild(liste);
        anleitungEl.appendChild(knopf('Anleitung ausblenden', false));
      }

      function festlegen(id) {
        if (offenerSchritt) { melden('Trage zuerst die neuen Werte der Nachbarn ein.', 'incorrect'); return; }
        if (fest.includes(id)) return;
        if (werte[id] === Infinity) { melden('Dieser Knoten hat noch keinen vorläufigen Abstand.', 'incorrect'); return; }
        if (gefuehrt && !C.darfFestlegen(graph, fest, werte, id)) {
          melden('Dieser Knoten hat nicht den kleinsten vorläufigen Abstand.', 'incorrect'); return;
        }
        melden('');
        fest.push(id);
        const offen = C.offeneNachbarn(graph, fest, id);
        if (offen.length) {
          offenerSchritt = {knoten: id, offen};
          eingabe.innerHTML = '';
          eingabe.appendChild(el('p', {}, `${labelVon(id)} ist festgelegt (Abstand ${zahl(werte[id])}). ` +
            'Trage für die noch offenen Nachbarn den neuen vorläufigen Abstand ein:'));
          offen.forEach(n => {
            const zeile = el('label', {class: 'opt-dijkstra-zeile'});
            zeile.appendChild(el('span', {}, `${labelVon(n)} (bisher ${zahl(werte[n])}): `));
            const inp = el('input', {type: 'number', step: 'any', 'data-knoten': n, class: 'form-control'});
            if (werte[n] !== Infinity) inp.value = werte[n];
            zeile.appendChild(inp);
            eingabe.appendChild(zeile);
          });
          const ok = el('button', {type: 'button', class: 'btn btn-primary btn-sm'}, 'Werte übernehmen');
          ok.addEventListener('click', uebernehmen);
          eingabe.appendChild(ok);
          eingabe.hidden = false;
        }
        zeichnen();
      }

      function uebernehmen() {
        const neu = {};
        let leer = false;
        eingabe.querySelectorAll('input[data-knoten]').forEach(inp => {
          if (inp.value === '') leer = true; else neu[inp.dataset.knoten] = Number(inp.value);
        });
        if (leer) { melden('Trage bei jedem Nachbarn einen Wert ein (bleibt er gleich, den bisherigen).', 'incorrect'); return; }
        if (gefuehrt) {
          const soll = C.nachFestlegen(graph, fest.slice(0, -1), werte, offenerSchritt.knoten);
          const falsch = Object.keys(neu).filter(n => neu[n] !== soll[n]).length;
          if (falsch) { melden(`${falsch} Wert(e) stimmen nicht.`, 'incorrect'); return; }
        }
        Object.entries(neu).forEach(([n, w]) => {
          if (w !== werte[n]) { if (werte[n] !== Infinity) verlauf[n].push(werte[n]); werte[n] = w; }
        });
        offenerSchritt = null;
        eingabe.hidden = true;
        melden('');
        zeichnen();
      }

      aufKnoten(festlegen);
      wert = () => {
        const abstand = {};
        fest.forEach(k => { abstand[k] = werte[k] === Infinity ? null : werte[k]; });
        return {fest, abstand};
      };
      zuruecksetzen = () => { beginnen(); eingabe.hidden = true; anleitungAn = anleitungBis ? 'auto' : false; };
      zeichnen = () => {
        graph.knoten.forEach(k => {
          const g = knotenG(k.id);
          if (g) g.classList.toggle('opt-fest', fest.includes(k.id));
          const t = schilder[k.id];
          if (!t) return;
          t.textContent = '';
          verlauf[k.id].forEach(alt => {
            const s = svgEl('tspan', {class: 'opt-wert-alt'});
            s.textContent = alt + ' ';
            t.appendChild(s);
          });
          const s = svgEl('tspan', {class: fest.includes(k.id) ? 'opt-wert-fest' : ''});
          s.textContent = zahl(werte[k.id]);
          t.appendChild(s);
        });
        standEl.textContent = fest.length
          ? `Festgelegt: ${fest.map(labelVon).join(', ')}`
          : `Start: ${labelVon(konfig.start)}. Klicke den Knoten an, den du als Nächstes festlegst.`;
        anleitungZeigen();
      };
    }

    // ------------------------------------------------------------- Rucksack
    if (art === 'rucksack') {
      let auswahl = new Set((gespeichert && gespeichert.auswahl) || []);
      const anzeige = el('div', {class: 'opt-rucksack-anzeige'});
      const balken = el('div', {class: 'opt-balken'});
      const fuellung = el('div', {class: 'opt-balken-fuellung'});
      balken.appendChild(fuellung);
      anzeige.appendChild(balken);
      feld.appendChild(anzeige);
      const liste = el('div', {class: 'opt-gegenstaende'});
      konfig.gegenstaende.forEach(g => {
        const karte = el('button', {type: 'button', class: 'opt-gegenstand', 'data-id': g.id});
        karte.appendChild(el('span', {class: 'opt-symbol'}, g.symbol || '📦'));
        karte.appendChild(el('strong', {}, g.name));
        karte.appendChild(el('span', {}, `${g.gewicht} kg · Wert ${g.wert}`));
        karte.addEventListener('click', () => { if (auswahl.has(g.id)) auswahl.delete(g.id); else auswahl.add(g.id); zeichnen(); });
        liste.appendChild(karte);
      });
      feld.appendChild(liste);
      wert = () => ({auswahl: [...auswahl]});
      zuruecksetzen = () => { auswahl = new Set(); };
      zeichnen = () => {
        liste.querySelectorAll('.opt-gegenstand').forEach(k => {
          k.classList.toggle('eingepackt', auswahl.has(k.dataset.id));
          k.setAttribute('aria-pressed', auswahl.has(k.dataset.id));
        });
        const s = C.rucksackStand(konfig.gegenstaende, [...auswahl]);
        fuellung.style.width = Math.min(100, 100 * s.gewicht / konfig.kapazitaet) + '%';
        balken.classList.toggle('zu-schwer', s.gewicht > konfig.kapazitaet);
        standEl.textContent = `Gewicht: ${s.gewicht} von ${konfig.kapazitaet} kg · Wert: ${s.wert}`;
      };
    }

    // ------------------------------------------------------------- Damen
    if (art === 'damen') {
      const n = konfig.n || 8;
      let damen = (gespeichert && gespeichert.damen) || [];
      const brett = el('div', {class: 'opt-brett', role: 'grid'});
      brett.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
      brett.style.maxWidth = Math.min(26, n * 3.4) + 'rem';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const f = el('button', {type: 'button', class: 'opt-feld-schach ' + ((r + c) % 2 ? 'dunkel' : 'hell'),
            'aria-label': `Zeile ${r + 1}, Spalte ${c + 1}`});
          f.addEventListener('click', () => {
            const i = damen.findIndex(([a, b]) => a === r && b === c);
            if (i >= 0) damen.splice(i, 1); else damen.push([r, c]);
            zeichnen();
          });
          f.dataset.r = r; f.dataset.c = c;
          brett.appendChild(f);
        }
      }
      feld.appendChild(brett);
      wert = () => ({damen});
      zuruecksetzen = () => { damen = []; };
      zeichnen = () => {
        const k = C.damenKonflikte(damen);
        const bedroht = new Set(k.betroffen.map(i => damen[i].join(',')));
        brett.querySelectorAll('.opt-feld-schach').forEach(f => {
          const schluessel = f.dataset.r + ',' + f.dataset.c;
          const da = damen.some(d => d.join(',') === schluessel);
          f.textContent = da ? '♛' : '';
          f.classList.toggle('bedroht', da && bedroht.has(schluessel));
        });
        standEl.textContent = `Damen: ${damen.length} von ${n} · Paare, die sich bedrohen: ${k.paare}`;
      };
    }

    // ------------------------------------------------------------- Affenpuzzle
    if (art === 'affen') {
      const groesse = konfig.groesse || 3;
      const kacheln = konfig.kacheln;
      let lage = (gespeichert && gespeichert.lage) || new Array(groesse * groesse).fill(null);
      let gewaehlt = null;
      let zurueck = false;   // Zuruecklegen per Knopf statt Doppelklick (Tablets kennen keinen Doppelklick)
      const brett = el('div', {class: 'opt-affen-brett'});
      brett.style.gridTemplateColumns = `repeat(${groesse}, 1fr)`;
      const ablage = el('div', {class: 'opt-affen-ablage'});
      feld.appendChild(el('p', {class: 'material-note'},
        'Wähle unten eine Kachel und tippe ein Feld an. Tippen auf eine gelegte Kachel dreht sie. Mit ' +
        '„Zurücklegen“ nimmst du Kacheln wieder vom Brett.'));
      const zurueckKnopf = el('button', {type: 'button', class: 'btn btn-secondary btn-sm opt-affen-zurueck',
        'aria-pressed': 'false'}, '↩ Zurücklegen');
      zurueckKnopf.addEventListener('click', () => { zurueck = !zurueck; gewaehlt = null; zeichnen(); });
      feld.appendChild(zurueckKnopf);
      feld.appendChild(brett);
      feld.appendChild(ablage);

      function kachelSvg(seiten) {
        const s = svgEl('svg', {viewBox: '0 0 100 100', class: 'opt-kachel-svg'});
        s.appendChild(svgEl('rect', {x: 0, y: 0, width: 100, height: 100, fill: '#ffffff', stroke: '#a8a29e'}));
        seiten.forEach(([farbe, haelfte], i) => {
          const g = svgEl('g', {transform: `rotate(${90 * i} 50 50)`});
          g.innerHTML = (haelfte === 'K' ? AFFE_KOPF : AFFE_KOERPER).split('{f}').join(AFFENFARBE[farbe] || '#999');
          s.appendChild(g);
        });
        return s;
      }

      for (let pos = 0; pos < groesse * groesse; pos++) {
        const f = el('button', {type: 'button', class: 'opt-affen-feld', 'aria-label': `Feld ${pos + 1}`});
        f.addEventListener('click', () => {
          if (zurueck) {
            lage[pos] = null;
          } else if (gewaehlt !== null) {
            if (lage[pos]) return;
            lage[pos] = [gewaehlt, 0];
            gewaehlt = null;
          } else if (lage[pos]) {
            lage[pos] = [lage[pos][0], (lage[pos][1] + 1) % 4];
          }
          zeichnen();
        });
        f.addEventListener('dblclick', () => { lage[pos] = null; zeichnen(); });
        brett.appendChild(f);
      }
      wert = () => ({lage});
      zuruecksetzen = () => { lage = new Array(groesse * groesse).fill(null); gewaehlt = null; };
      zeichnen = () => {
        const fehler = C.affenFehler(kacheln, lage, groesse);
        const mitFehler = new Set();
        fehler.forEach(({pos, seite}) => {
          mitFehler.add(pos);
          mitFehler.add(seite === 1 ? pos + 1 : pos + groesse);
        });
        brett.querySelectorAll('.opt-affen-feld').forEach((f, pos) => {
          f.innerHTML = '';
          if (lage[pos]) f.appendChild(kachelSvg(C.affenSeiten(kacheln[lage[pos][0]], lage[pos][1])));
          f.classList.toggle('passt-nicht', mitFehler.has(pos));
        });
        ablage.innerHTML = '';
        const gelegt = new Set(lage.filter(Boolean).map(e => e[0]));
        kacheln.forEach((k, i) => {
          if (gelegt.has(i)) return;
          const b = el('button', {type: 'button', class: 'opt-affen-kachel' + (gewaehlt === i ? ' aktiv' : ''),
            'aria-label': `Kachel ${i + 1}`});
          b.appendChild(kachelSvg(k));
          b.addEventListener('click', () => { zurueck = false; gewaehlt = gewaehlt === i ? null : i; zeichnen(); });
          ablage.appendChild(b);
        });
        zurueckKnopf.setAttribute('aria-pressed', String(zurueck));
        zurueckKnopf.classList.toggle('aktiv', zurueck);
        brett.classList.toggle('zuruecklegen', zurueck);
        standEl.textContent = `Gelegt: ${gelegt.size} von ${kacheln.length} · Stellen, die nicht passen: ${fehler.length}`;
      };
    }

    root.querySelector('[data-action="neu"]').addEventListener('click', () => {
      zuruecksetzen(); melden(''); zeichnen();
    });
    root.querySelector('[data-action="pruefen"]').addEventListener('click', async () => {
      try {
        const response = await fetch(endpunkt(root.dataset.mode), {
          method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({block_id: Number(root.dataset.block), value: wert()})
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Prüfen hat nicht geklappt.');
        const d = data.details || {};
        melden(d.meldung || (data.is_correct ? 'Richtig!' : 'Noch nicht richtig.'), data.is_correct ? 'correct' : 'incorrect');
        if (data.is_correct) root.dataset.geloest = 'ja';
      } catch (e) {
        melden(e.message, 'incorrect');
      }
    });
    zeichnen();
  }

  document.querySelectorAll('.optimierung').forEach(aufbauen);
}());

