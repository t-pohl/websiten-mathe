
/* Informatisches Problemloesen: Rechenkern ohne DOM fuer den Blocktyp "optimierung".
 * Rechnet Zwischenstaende genauso wie app/optimierung.py (Konflikte, Laengen, Abstaende); bewertet wird auf dem Server.
 * Graph: {knoten: [{id, label}], kanten: [[a, b, gewicht]], directed}.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.OptimierungCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function nachbarn(graph) {
    const nb = {};
    graph.knoten.forEach(k => { nb[k.id] = {}; });
    graph.kanten.forEach(([a, b, w]) => {
      nb[a][b] = Math.min(w, nb[a][b] === undefined ? Infinity : nb[a][b]);
      nb[b][a] = Math.min(w, nb[b][a] === undefined ? Infinity : nb[b][a]);
    });
    return nb;
  }

  // --- Faerben: Indizes der Kanten zwischen gleich gefaerbten Knoten
  function farbKonflikte(graph, farben) {
    const erg = [];
    graph.kanten.forEach(([a, b], i) => {
      if (a !== b && farben[a] !== undefined && farben[a] !== null && farben[a] === farben[b]) erg.push(i);
    });
    return erg;
  }

  function benutzteFarben(farben) {
    return new Set(Object.values(farben).filter(f => f !== null && f !== undefined)).size;
  }

  // --- Spannbaum: Kreis? wie viele Teile? Gesamtgewicht
  function spannbaumStand(graph, auswahl) {
    const eltern = {};
    graph.knoten.forEach(k => { eltern[k.id] = k.id; });
    const wurzel = k => { while (eltern[k] !== k) { eltern[k] = eltern[eltern[k]]; k = eltern[k]; } return k; };
    let kreis = false, gewicht = 0;
    [...new Set(auswahl)].sort((x, y) => x - y).forEach(i => {
      const e = graph.kanten[i];
      if (!e) return;
      const ra = wurzel(e[0]), rb = wurzel(e[1]);
      if (ra === rb) kreis = true;
      eltern[ra] = rb;
      gewicht += e[2];
    });
    const teile = new Set(graph.knoten.map(k => wurzel(k.id))).size;
    return {kreis, teile, gewicht};
  }

  // --- Knotenueberdeckung: Kanten ohne ausgewaehlten Endknoten
  function offeneKanten(graph, auswahl) {
    const s = new Set(auswahl);
    const erg = [];
    graph.kanten.forEach(([a, b], i) => { if (!s.has(a) && !s.has(b)) erg.push(i); });
    return erg;
  }

  // Greedy-Idee: Steht eine neue Kamera dort, wo gerade die meisten unbewachten Kanten zusammenkommen? (wie optimierung.py)
  function greedyKamera(graph, auswahl, knoten) {
    const grad = {};
    offeneKanten(graph, auswahl).forEach(i => {
      const [a, b] = graph.kanten[i];
      grad[a] = (grad[a] || 0) + 1;
      grad[b] = (grad[b] || 0) + 1;
    });
    const max = Math.max(0, ...Object.values(grad));
    return max > 0 && (grad[knoten] || 0) === max;
  }

  // --- Rucksack
  function rucksackStand(gegenstaende, auswahl) {
    const s = new Set(auswahl);
    let gewicht = 0, wert = 0;
    gegenstaende.forEach(g => { if (s.has(g.id)) { gewicht += g.gewicht; wert += g.wert; } });
    return {gewicht, wert};
  }

  // --- Damen: Paare, die sich bedrohen, und welche Damen betroffen sind
  function damenKonflikte(damen) {
    let paare = 0;
    const betroffen = new Set();
    for (let i = 0; i < damen.length; i++) {
      for (let j = i + 1; j < damen.length; j++) {
        const [r1, c1] = damen[i], [r2, c2] = damen[j];
        if (r1 === r2 || c1 === c2 || Math.abs(r1 - r2) === Math.abs(c1 - c2)) {
          paare++; betroffen.add(i); betroffen.add(j);
        }
      }
    }
    return {paare, betroffen: [...betroffen]};
  }

  // --- Affenpuzzle: Seiten (oben, rechts, unten, links) nach d Vierteldrehungen im Uhrzeigersinn
  function affenSeiten(kachel, drehung) {
    const d = ((drehung % 4) + 4) % 4;
    return d ? kachel.slice(4 - d).concat(kachel.slice(0, 4 - d)) : kachel.slice();
  }

  // Innere Kanten, die nicht passen: [{pos, seite}] je Kante einmal (vom linken/oberen Feld aus)
  function affenFehler(kacheln, lage, groesse) {
    const seiten = pos => (lage[pos] ? affenSeiten(kacheln[lage[pos][0]], lage[pos][1]) : null);
    const fehler = [];
    for (let r = 0; r < groesse; r++) {
      for (let c = 0; c < groesse; c++) {
        const hier = seiten(r * groesse + c);
        [[0, 1, 1, 3], [1, 0, 2, 0]].forEach(([dr, dc, s, t]) => {
          if (r + dr >= groesse || c + dc >= groesse) return;
          const dort = seiten((r + dr) * groesse + c + dc);
          if (!hier || !dort) return;   // leere Felder zeigt die Seite nicht als Fehler an
          if (hier[s][0] !== dort[t][0] || hier[s][1] === dort[t][1]) fehler.push({pos: r * groesse + c, seite: s});
        });
      }
    }
    return fehler;
  }

  // --- Dijkstra: Was ein Schritt bewirken muss (fuer die gefuehrte Variante)
  function kleinsterOffener(graph, fest, wert) {
    let bester = null;
    graph.knoten.forEach(k => {
      if (fest.includes(k.id) || wert[k.id] === undefined || wert[k.id] === Infinity) return;
      if (bester === null || wert[k.id] < wert[bester]) bester = k.id;
    });
    return bester;
  }

  function darfFestlegen(graph, fest, wert, knoten) {
    if (fest.includes(knoten) || wert[knoten] === undefined || wert[knoten] === Infinity) return false;
    const min = kleinsterOffener(graph, fest, wert);
    return min !== null && wert[knoten] === wert[min];
  }

  // Neue vorlaeufige Werte der offenen Nachbarn, nachdem "knoten" festgelegt wurde
  function nachFestlegen(graph, fest, wert, knoten) {
    const nb = nachbarn(graph)[knoten];
    const neu = {};
    Object.keys(nb).forEach(n => {
      if (fest.includes(n) || n === knoten) return;
      const bisher = wert[n] === undefined ? Infinity : wert[n];
      neu[n] = Math.min(bisher, wert[knoten] + nb[n]);
    });
    return neu;
  }

  function offeneNachbarn(graph, fest, knoten) {
    const nb = nachbarn(graph)[knoten];
    return Object.keys(nb).filter(n => !fest.includes(n) && n !== knoten);
  }

  // --- Rundreise
  function routeLaenge(graph, route) {
    const nb = nachbarn(graph);
    let summe = 0;
    for (let i = 0; i + 1 < route.length; i++) {
      const w = nb[route[i]] && nb[route[i]][route[i + 1]];
      if (w === undefined) return null;
      summe += w;
    }
    return summe;
  }

  return {nachbarn, farbKonflikte, benutzteFarben, spannbaumStand, offeneKanten, greedyKamera, rucksackStand, damenKonflikte,
          affenSeiten, affenFehler, kleinsterOffener, darfFestlegen, nachFestlegen, offeneNachbarn, routeLaenge};
}));

