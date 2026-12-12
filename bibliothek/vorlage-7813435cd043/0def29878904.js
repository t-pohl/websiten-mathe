
/* Pruefung der Offline-Fassung eines Kapitels (offline_html.py): rechnet wie der Server.
 *
 * pruefe(typ, pruef, wert) liefert {status, body} wie /erkunden/pruefen (routes/explore.py) - die Widgets zeigen
 * ihre Rueckmeldungen damit unveraendert an. Portiert aus graph_answers.py (Zeichnung, Suchbaum, Weg), graph_woerter.py,
 * zuordnung.py, optimierung.py und logik_aufgaben.py (rechnet mit LogikCore); was dort Brute Force braucht, steht
 * vorgerechnet in pruef.ziele.
 * tests/offline_pruefung_core.test.cjs vergleicht mit den Python-Ergebnissen (tools/offline_faelle.py).
 */
(function (root, factory) {
  // LogikCore wird in der Seite erst nach diesem Kern geladen (und nur in Kapiteln mit Logik-Bausteinen) - deshalb spaet holen
  if (typeof module === 'object' && module.exports) module.exports = factory(() => require('./logik-core.js'));
  else root.OfflinePruefungCore = factory(() => root.LogikCore);
}(typeof self !== 'undefined' ? self : this, function (logikKern) {
  'use strict';

  function Eingabefehler(text) { this.message = text; }

  const ausJson = (wert, meldung) => {
    if (typeof wert !== 'string') return wert;
    try { return JSON.parse(wert); } catch (e) { throw new Eingabefehler(meldung); }
  };
  const istObjekt = w => w !== null && typeof w === 'object' && !Array.isArray(w);
  const istZahl = w => typeof w === 'number' && Number.isFinite(w);
  const zahlText = n => String(n);
  const isclose = (a, b, absTol) => Math.abs(a - b) <= Math.max(1e-9 * Math.max(Math.abs(a), Math.abs(b)), absTol || 0);
  const gleicheMengen = (a, b) => { const x = new Set(a), y = new Set(b); return x.size === y.size && [...x].every(e => y.has(e)); };
  const SEP = '\u0001';

  // ------------------------------------------------------------ einfache Aufgaben (routes/student._check_answer)

  function multipleChoice(pruef, wert) { return String(wert) === pruef.richtig; }

  function lueckentext(pruef, wert) {
    const teile = String(wert).split(',').map(p => p.trim().toLowerCase());
    return teile.length === pruef.luecken.length && teile.every((t, i) => pruef.luecken[i].includes(t));
  }

  function woerterZiehen(pruef, wert) {
    const teile = String(wert).split(',').map(p => p.trim());
    return teile.length === pruef.woerter.length && teile.every((t, i) => t === pruef.woerter[i]);
  }

  // ------------------------------------------------------------ zuordnung.py

  function zuordnung(pruef, wert) {
    let w = ausJson(wert, 'Ungültiges Antwortformat.');
    if (istObjekt(w)) w = w.wahl;
    if (!Array.isArray(w) || w.length !== pruef.zeilen) throw new Eingabefehler('Bitte jede Zeile zuordnen.');
    const wahl = w.map(x => {
      if (x === null) return null;
      if (Number.isInteger(x) && x >= 0 && x < pruef.spalten) return x;
      throw new Eingabefehler('Ungültige Auswahl.');
    });
    const soll = pruef.loesung;
    const offen = wahl.filter(x => x === null).length;
    let falsch = 0;
    for (let i = 0; i < Math.min(wahl.length, soll.length); i++) if (wahl[i] !== null && wahl[i] !== soll[i]) falsch++;
    return {complete: !offen && !falsch, offen, falsch};
  }

  // ------------------------------------------------------------ graph_woerter.py

  const ZYKLEN = ['zyklus', 'kreis', 'hamiltonkreis', 'eulerkreis'];

  function WortGraph(spec) {
    this.directed = !!spec.directed;
    const ids = new Map();
    (spec.nodes || []).forEach(n => ids.set(n.id, 'label' in n ? n.label : n.id));
    this.knoten = [...ids.values()];
    this.kanten = new Map();
    (spec.edges || []).forEach(e => {
      const s = this.schluessel(ids.get(e.source), ids.get(e.target));
      this.kanten.set(s, (this.kanten.get(s) || 0) + 1);
    });
  }
  WortGraph.prototype.paar = function (a, b) { return this.directed ? [a, b] : [a, b].sort(); };
  WortGraph.prototype.schluessel = function (a, b) { return this.paar(a, b).join(SEP); };
  WortGraph.prototype.verbunden = function (a, b) { return (this.kanten.get(this.schluessel(a, b)) || 0) > 0; };
  WortGraph.prototype.zerlege = function (wort) {
    const text = String(wort).trim();
    if (!text) return [];
    let teile = text.split(/[\s,;()\-–>→]+/).filter(Boolean);
    const namen = new Map(this.knoten.map(k => [k.toUpperCase(), k]));
    if (this.knoten.every(k => Array.from(k).length === 1) && teile.length === 1) teile = Array.from(teile[0]);
    const ergebnis = [];
    for (const teil of teile) {
      if (!namen.has(teil.toUpperCase())) return null;
      ergebnis.push(namen.get(teil.toUpperCase()));
    }
    return ergebnis;
  };

  const kanteText = (graph, a, b) => graph.directed ? `(${a},${b})` : `{${a},${b}}`;

  function zaehlen(liste) {
    const m = new Map();
    liste.forEach(x => m.set(x, (m.get(x) || 0) + 1));
    return m;
  }

  function pruefeWort(graph, folge, art, start, ziel, laenge, frei) {
    frei = frei || [];
    if (art === 'kein_weg') {
      if (folge.length < 2) return 'Ein Wort braucht mindestens zwei Knoten.';
      const fehler = pruefeWort(graph, folge, 'weg', start, ziel);
      return fehler ? null : `Das ist ein Weg${start && ziel ? ` von ${start} nach ${ziel}` : ''}.`;
    }
    if (folge.length < 2) return 'Ein Weg braucht mindestens zwei Knoten.';
    for (let i = 1; i < folge.length; i++) {
      const a = folge[i - 1], b = folge[i];
      if (!graph.verbunden(a, b)) {
        return !graph.directed ? `Zwischen ${a} und ${b} gibt es keine Kante.` : `Es gibt keine Kante von ${a} nach ${b}.`;
      }
    }
    if (start && folge[0] !== start) return `Der Weg beginnt nicht in ${start}.`;
    if (ziel && folge[folge.length - 1] !== ziel) return `Der Weg endet nicht in ${ziel}.`;
    if (laenge !== undefined && laenge !== null && folge.length - 1 !== laenge) return `Der Weg hat nicht die Länge ${laenge}.`;
    const paare = [];
    for (let i = 1; i < folge.length; i++) paare.push(graph.paar(folge[i - 1], folge[i]));
    const benutzt = zaehlen(paare.map(p => p.join(SEP)));
    let doppeltKante = null;
    for (const [k, n] of benutzt) if (n > (graph.kanten.get(k) || 0)) { doppeltKante = k.split(SEP); break; }
    const geschlossen = folge[0] === folge[folge.length - 1];
    const innen = geschlossen ? folge.slice(0, -1) : folge;
    let doppeltKnoten = null;
    for (const [k, n] of zaehlen(innen)) if (n > 1 && !frei.includes(k)) { doppeltKnoten = k; break; }
    if (art === 'einfach' && (doppeltKnoten || geschlossen)) return `Der Knoten ${doppeltKnoten || folge[0]} kommt doppelt vor.`;
    if (ZYKLEN.includes(art) && !geschlossen) return 'Start- und Endknoten sind verschieden.';
    if (['hamiltonweg', 'eulerweg'].includes(art) && geschlossen) return 'Start- und Endknoten sind gleich.';
    if (['zyklus', 'kreis', 'hamiltonkreis', 'eulerweg', 'eulerkreis'].includes(art) && doppeltKante) {
      return `Die Kante ${kanteText(graph, doppeltKante[0], doppeltKante[1])} wird mehrfach benutzt.`;
    }
    if (['kreis', 'hamiltonweg', 'hamiltonkreis'].includes(art) && doppeltKnoten) return `Der Knoten ${doppeltKnoten} kommt doppelt vor.`;
    if (['zyklus', 'kreis'].includes(art) && !graph.directed && folge.length < 4) {
      return 'Ein Zyklus braucht im ungerichteten Graphen mindestens drei Kanten.';
    }
    if (['hamiltonweg', 'hamiltonkreis'].includes(art) && !gleicheMengen(innen, graph.knoten)) return 'Nicht alle Knoten werden besucht.';
    if (['eulerweg', 'eulerkreis'].includes(art)) {
      const gleich = benutzt.size === graph.kanten.size && [...benutzt].every(([k, n]) => graph.kanten.get(k) === n);
      if (!gleich) return 'Nicht alle Kanten werden benutzt.';
    }
    return null;
  }

  function vergleiche(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    return a.length - b.length;
  }

  function gleicheForm(graph, folge, art) {
    if (!ZYKLEN.includes(art) || folge.length < 2 || folge[0] !== folge[folge.length - 1]) return folge.join(SEP);
    const ring = folge.slice(0, -1);
    const varianten = ring.map((_, i) => ring.slice(i).concat(ring.slice(0, i)));
    if (!graph.directed) {
      const rueck = ring.slice().reverse();
      rueck.forEach((_, i) => varianten.push(rueck.slice(i).concat(rueck.slice(0, i))));
    }
    return varianten.reduce((m, v) => vergleiche(v, m) < 0 ? v : m).join(SEP);
  }

  function stecktIn(teil, ganz) {
    const n = teil.length, rueck = teil.slice().reverse();
    for (let i = 0; i <= ganz.length - n; i++) {
      const stueck = ganz.slice(i, i + n);
      if (vergleiche(stueck, teil) === 0 || vergleiche(stueck, rueck) === 0) return true;
    }
    return false;
  }

  function quellenPruefen(graph, folge, quellen, gewaehlt) {
    const enthalten = Object.keys(quellen).filter(k => stecktIn(folge, graph.zerlege(quellen[k]) || []));
    if (!enthalten.length) return 'Dieses Wort steckt in keinem der Wege.';
    if (!gleicheMengen(gewaehlt, enthalten)) {
      return gewaehlt.length ? 'Prüfe, in welchen Wegen das Wort steckt.' : 'Kreuze an, in welchen Wegen das Wort steckt.';
    }
    return null;
  }

  function woerterNormalisieren(wert) {
    if (typeof wert === 'string') { try { wert = JSON.parse(wert); } catch (e) { wert = [wert]; } }
    let fertig = false, rohQuellen = null;
    if (istObjekt(wert)) { fertig = !!wert.fertig; rohQuellen = wert.quellen; wert = wert.woerter || []; }
    if (!Array.isArray(wert) || wert.length > 30) throw new Eingabefehler('Bitte die Wörter einzeln eingeben.');
    const woerter = wert.map(w => String(w).trim().slice(0, 120));
    const quellen = Array.isArray(rohQuellen)
      ? rohQuellen.slice(0, 30).map(e => Array.isArray(e) ? e.map(q => String(q).slice(0, 5)) : []) : [];
    return {woerter, fertig, quellen};
  }

  function graphWoerter(pruef, wert) {
    const antwort = woerterNormalisieren(wert);
    const opts = pruef.optionen;
    const graph = new WortGraph(opts.graph || {});
    const art = opts.art || 'weg';
    const gesehen = new Set(), ergebnisse = [];
    let richtig = 0;
    for (const wort of antwort.woerter) {
      if (!wort) { ergebnisse.push(null); continue; }
      const folge = graph.zerlege(wort);
      let meldung;
      if (folge === null) meldung = 'Das Wort enthält Zeichen, die keine Knoten des Graphen sind.';
      else if (gesehen.has(gleicheForm(graph, folge, art))) {
        meldung = gesehen.has(folge.join(SEP)) || !ZYKLEN.includes(art)
          ? 'Dieses Wort hast du schon genannt.' : 'Das ist derselbe Kreis, nur woanders begonnen.';
      } else meldung = pruefeWort(graph, folge, art, opts.start, opts.ziel, opts.laenge, opts.frei || []);
      if (meldung === null && opts.quellen) {
        const q = antwort.quellen.length > ergebnisse.length ? antwort.quellen[ergebnisse.length] : [];
        meldung = quellenPruefen(graph, folge, opts.quellen, q);
      }
      if (folge !== null) { gesehen.add(gleicheForm(graph, folge, art)); gesehen.add(folge.join(SEP)); }
      if (meldung === null) richtig++;
      ergebnisse.push({ok: meldung === null, meldung});
    }
    const anzahl = 'anzahl' in opts ? opts.anzahl : 1;
    const alleOk = ergebnisse.every(e => e === null || e.ok);
    if (opts.alle) {
      return {complete: !!(antwort.fertig && alleOk && richtig >= anzahl), woerter: ergebnisse, alle_modus: true,
        alle_ok: alleOk, fehlen_noch: !!(antwort.fertig && alleOk && richtig < anzahl)};
    }
    return {complete: richtig >= anzahl && alleOk, woerter: ergebnisse, richtig, anzahl};
  }

  // ------------------------------------------------------------ optimierung.py

  const knotenIds = g => (g.nodes || []).map(n => n.id);
  const kantenListe = g => (g.edges || []).map(e => [e.source, e.target, 'weight' in e ? e.weight : 1]);
  const labelVon = (g, k) => { const n = (g.nodes || []).find(x => x.id === k); return n ? ('label' in n ? n.label : k) : k; };
  function nachbarnVon(g) {
    const nb = {};
    knotenIds(g).forEach(k => { nb[k] = {}; });
    kantenListe(g).forEach(([a, b, w]) => {
      nb[a][b] = Math.min(w, b in nb[a] ? nb[a][b] : Infinity);
      nb[b][a] = Math.min(w, a in nb[b] ? nb[b][a] : Infinity);
    });
    return nb;
  }
  const einmal = liste => [...new Set(liste)];
  const hat = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function liste(wert, art) {
    if (!Array.isArray(wert) || wert.length > 200) throw new Eingabefehler('Ungültige Eingabe.');
    return wert.map(art);
  }
  function ganzzahl(x) {
    const n = Math.trunc(Number(x));
    if (x === null || typeof x === 'boolean' || Number.isNaN(n)) throw new Eingabefehler('Ungültige Eingabe.');
    return n;
  }

  function optNormalisieren(art, wert) {
    wert = ausJson(wert, 'Ungültige Eingabe.');
    if (!istObjekt(wert)) throw new Eingabefehler('Ungültige Eingabe.');
    if (art === 'faerben') {
      const farben = wert.farben || {};
      if (!istObjekt(farben) || Object.keys(farben).length > 200) throw new Eingabefehler('Ungültige Eingabe.');
      const aus = {};
      Object.keys(farben).forEach(k => {
        const v = farben[k];
        aus[String(k)] = v !== null && v !== undefined && ganzzahl(v) >= 0 && ganzzahl(v) < 6 ? ganzzahl(v) : null;
      });
      return {farben: aus};
    }
    if (art === 'spannbaum') return {kanten: liste('kanten' in wert ? wert.kanten : [], ganzzahl)};
    if (art === 'ueberdeckung') return {knoten: liste('knoten' in wert ? wert.knoten : [], String)};
    if (art === 'rucksack') return {auswahl: liste('auswahl' in wert ? wert.auswahl : [], String)};
    if (art === 'damen') {
      return {damen: liste('damen' in wert ? wert.damen : [], e => {
        if (!Array.isArray(e) || e.length !== 2) throw new Eingabefehler('Ungültige Eingabe.');
        return [ganzzahl(e[0]), ganzzahl(e[1])];
      })};
    }
    if (art === 'affen') {
      return {lage: liste('lage' in wert ? wert.lage : [], e => {
        if (!e || (Array.isArray(e) && !e.length)) return null;
        return [ganzzahl(e[0]), ((ganzzahl(e[1]) % 4) + 4) % 4];
      })};
    }
    if (art === 'dijkstra') {
      const abstand = wert.abstand || {};
      if (!istObjekt(abstand) || Object.keys(abstand).length > 200) throw new Eingabefehler('Ungültige Eingabe.');
      const aus = {};
      Object.keys(abstand).forEach(k => {
        const v = abstand[k];
        if (v === null || v === undefined) { aus[k] = null; return; }
        if (!istZahl(v)) throw new Eingabefehler('Bitte Zahlen eintragen.');
        aus[k] = v;
      });
      return {fest: liste('fest' in wert ? wert.fest : [], String), abstand: aus};
    }
    if (art === 'rundreise') return {route: liste('route' in wert ? wert.route : [], String)};
    throw new Eingabefehler('Unbekannte Aufgabe.');
  }

  function faerben(opts, ziele, e) {
    const g = opts.graph, farben = e.farben, ks = knotenIds(g);
    const f = k => hat(farben, k) ? farben[k] : null;
    const fehlen = ks.filter(k => f(k) === null);
    const konflikte = [];
    kantenListe(g).forEach(([a, b], i) => { if (a !== b && f(a) !== null && f(a) === f(b)) konflikte.push(i); });
    const benutzt = new Set(ks.filter(k => f(k) !== null).map(f)).size;
    const erg = {konflikte, farben: benutzt, fehlen: fehlen.length};
    if (fehlen.length) return Object.assign(erg, {complete: false, meldung: `Es sind noch nicht alle Knoten gefärbt (${fehlen.length} fehlen).`});
    if (konflikte.length) return Object.assign(erg, {complete: false, meldung: `${konflikte.length} Kante(n) verbinden zwei gleich gefärbte Knoten.`});
    const ziel = opts.ziel || 'gueltig';
    if (ziel === 'wenigste' && benutzt > ziele.chromatisch) {
      return Object.assign(erg, {complete: false, meldung: `Zulässig gefärbt mit ${benutzt} Farben – es geht mit weniger.`});
    }
    if (ziel === 'reihenfolge') {
      const falsch = ks.filter(k => f(k) !== ziele.greedy[k]).length;
      if (falsch) {
        return Object.assign(erg, {complete: false, meldung: `Zulässig gefärbt, aber ${falsch} Knoten haben nicht die erste ` +
          'freie Farbe in der vorgegebenen Reihenfolge bekommen.'});
      }
    }
    return Object.assign(erg, {complete: true, meldung: `Richtig – zulässig gefärbt mit ${benutzt} Farben.`});
  }

  function wurzel(eltern, k) {
    while (eltern[k] !== k) { eltern[k] = eltern[eltern[k]]; k = eltern[k]; }
    return k;
  }

  function spannbaum(opts, ziele, e) {
    const g = opts.graph, alle = kantenListe(g);
    const auswahl = einmal(e.kanten.filter(i => i >= 0 && i < alle.length)).sort((a, b) => a - b);
    const eltern = {};
    knotenIds(g).forEach(k => { eltern[k] = k; });
    let kreis = false;
    auswahl.forEach(i => {
      const ra = wurzel(eltern, alle[i][0]), rb = wurzel(eltern, alle[i][1]);
      if (ra === rb) kreis = true;
      eltern[ra] = rb;
    });
    const gewicht = auswahl.reduce((s, i) => s + alle[i][2], 0);
    const teile = new Set(Object.keys(eltern).map(k => wurzel(eltern, k))).size;
    const erg = {gewicht};
    if (kreis) return Object.assign(erg, {complete: false, meldung: 'Deine Auswahl enthält einen Kreis.'});
    if (teile > 1) return Object.assign(erg, {complete: false, meldung: 'Noch nicht alle Knoten sind miteinander verbunden.'});
    if (gewicht > ziele.minimum) {
      return Object.assign(erg, {complete: false, meldung: `Alle Knoten sind verbunden (Gesamtlänge ${zahlText(gewicht)}) – es geht kürzer.`});
    }
    return Object.assign(erg, {complete: true, meldung: `Richtig – alle verbunden mit der kleinsten Gesamtlänge ${zahlText(gewicht)}.`});
  }

  function greedyVerstoss(g, folge) {
    let offen = kantenListe(g);
    for (const k of folge) {
      const grad = {};
      offen.forEach(([a, b]) => { grad[a] = (grad[a] || 0) + 1; grad[b] = (grad[b] || 0) + 1; });
      const werte = Object.values(grad);
      if (!werte.length || (grad[k] || 0) < Math.max(...werte)) return k;
      offen = offen.filter(([a, b]) => a !== k && b !== k);
    }
    return null;
  }

  function ueberdeckung(opts, ziele, e) {
    const g = opts.graph, ks = new Set(knotenIds(g));
    const folge = einmal(e.knoten).filter(k => ks.has(k));
    const auswahl = new Set(folge);
    const offen = [];
    kantenListe(g).forEach(([a, b], i) => { if (!auswahl.has(a) && !auswahl.has(b)) offen.push(i); });
    const erg = {offen, anzahl: auswahl.size};
    const verstoss = opts.ziel === 'greedy' ? greedyVerstoss(g, folge) : null;
    if (verstoss !== null) {
      return Object.assign(erg, {complete: false, meldung: `Die Kamera an ${labelVon(g, verstoss)} steht nicht dort, wo in diesem ` +
        'Moment die meisten unbewachten Wege zusammenkamen.'});
    }
    if (offen.length) return Object.assign(erg, {complete: false, meldung: `${offen.length} Kante(n) sind noch nicht überwacht.`});
    if ((opts.ziel || 'gueltig') === 'wenigste' && auswahl.size > ziele.minimum) {
      return Object.assign(erg, {complete: false, meldung: `Alle Kanten überwacht mit ${auswahl.size} Knoten – es geht mit weniger.`});
    }
    return Object.assign(erg, {complete: true, meldung: `Richtig – alle Kanten überwacht mit ${auswahl.size} Knoten.`});
  }

  function rucksack(opts, ziele, e) {
    const nachId = {};
    opts.gegenstaende.forEach(x => { nachId[x.id] = x; });
    const auswahl = einmal(e.auswahl).filter(i => hat(nachId, i));
    const gewicht = auswahl.reduce((s, i) => s + nachId[i].gewicht, 0);
    const wert = auswahl.reduce((s, i) => s + nachId[i].wert, 0);
    const erg = {gewicht, wert};
    if (gewicht > opts.kapazitaet) {
      return Object.assign(erg, {complete: false, meldung: `Der Rucksack ist zu schwer (${zahlText(gewicht)} von ${zahlText(opts.kapazitaet)} kg).`});
    }
    if ((opts.ziel || 'optimal') === 'greedy') {
      if (!gleicheMengen(auswahl, ziele.greedy)) return Object.assign(erg, {complete: false, meldung: 'Das ist nicht die Auswahl nach dem Wert-pro-kg-Verfahren.'});
      return Object.assign(erg, {complete: true, meldung: `Richtig – so packt das Verfahren: Wert ${zahlText(wert)}.`});
    }
    if (wert < ziele.optimum) return Object.assign(erg, {complete: false, meldung: `Zulässig gepackt (Wert ${zahlText(wert)}) – es geht noch wertvoller.`});
    return Object.assign(erg, {complete: true, meldung: `Richtig – mehr als ${zahlText(wert)} geht nicht.`});
  }

  function damen(opts, ziele, e) {
    const n = 'n' in opts ? Math.trunc(Number(opts.n)) : 8;
    const feld = einmal(e.damen.filter(([r, c]) => r >= 0 && r < n && c >= 0 && c < n).map(d => d.join(',')))
      .map(s => s.split(',').map(Number));
    let konflikte = 0;
    for (let i = 0; i < feld.length; i++) {
      for (let j = i + 1; j < feld.length; j++) {
        const [r1, c1] = feld[i], [r2, c2] = feld[j];
        if (r1 === r2 || c1 === c2 || Math.abs(r1 - r2) === Math.abs(c1 - c2)) konflikte++;
      }
    }
    const erg = {konflikte, anzahl: feld.length};
    if (konflikte) return Object.assign(erg, {complete: false, meldung: `${konflikte} Paar(e) von Damen bedrohen sich.`});
    if (feld.length !== n) return Object.assign(erg, {complete: false, meldung: `Es stehen ${feld.length} von ${n} Damen auf dem Brett.`});
    return Object.assign(erg, {complete: true, meldung: `Richtig – ${n} Damen, keine bedroht eine andere.`});
  }

  function affenSeiten(kachel, drehung) {
    const d = ((drehung % 4) + 4) % 4;
    return d ? kachel.slice(-d).concat(kachel.slice(0, -d)) : kachel.slice();
  }

  function affen(opts, ziele, e) {
    const kacheln = opts.kacheln, groesse = 'groesse' in opts ? Math.trunc(Number(opts.groesse)) : 3, lage = e.lage;
    const benutzt = lage.filter(Boolean).map(x => x[0]);
    if (benutzt.length !== new Set(benutzt).size) return {complete: false, meldung: 'Eine Kachel liegt doppelt.', fehler: null};
    const seiten = pos => { const x = pos < lage.length ? lage[pos] : null; return x ? affenSeiten(kacheln[x[0]], x[1]) : null; };
    let fehler = 0;
    for (let r = 0; r < groesse; r++) {
      for (let c = 0; c < groesse; c++) {
        const hier = seiten(r * groesse + c);
        for (const [dr, dc, s, t] of [[0, 1, 1, 3], [1, 0, 2, 0]]) {
          if (r + dr >= groesse || c + dc >= groesse) continue;
          const dort = seiten((r + dr) * groesse + c + dc);
          if (!hier || !dort || hier[s][0] !== dort[t][0] || hier[s][1] === dort[t][1]) fehler++;
        }
      }
    }
    if (fehler) return {complete: false, fehler, meldung: `An ${fehler} Stelle(n) passen die Affenhälften nicht.`};
    return {complete: true, fehler: 0, meldung: 'Richtig – alle Affen passen zusammen!'};
  }

  function dijkstra(opts, ziele, e) {
    const g = opts.graph, start = opts.start;
    const dist = k => (ziele.abstand[k] === null || ziele.abstand[k] === undefined) ? Infinity : ziele.abstand[k];
    const erreichbar = knotenIds(g).filter(k => dist(k) < Infinity);
    const fest = einmal(e.fest).filter(k => hat(ziele.abstand, k));
    const ein = e.abstand;
    const falsch = erreichbar.filter(k => !hat(ein, k) || ein[k] === null || !isclose(ein[k], dist(k))).length;
    const naeherOffen = fest.length && erreichbar.some(k => !fest.includes(k) && dist(k) < dist(fest[fest.length - 1]));
    let absteigend = false;
    for (let i = 1; i < fest.length; i++) if (dist(fest[i - 1]) > dist(fest[i])) absteigend = true;
    if (!fest.length || fest[0] !== start || naeherOffen || absteigend) {
      return {complete: false, falsch, meldung: 'Die Reihenfolge, in der du die Knoten festgelegt hast, stimmt nicht.'};
    }
    if (!gleicheMengen(fest, erreichbar)) return {complete: false, falsch, meldung: 'Es sind noch nicht alle Knoten festgelegt.'};
    if (falsch) return {complete: false, falsch, meldung: `${falsch} Abstand/Abstände stimmen nicht.`};
    return {complete: true, falsch: 0, meldung: 'Richtig – alle kürzesten Abstände gefunden.'};
  }

  function rundreise(opts, ziele, e) {
    const g = opts.graph, start = opts.start, route = e.route, nb = nachbarnVon(g);
    let laenge = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      if (!hat(nb, a) || !hat(nb[a], b)) { laenge = null; break; }
      laenge += nb[a][b];
    }
    const erg = {laenge};
    if (laenge === null) return Object.assign(erg, {complete: false, meldung: 'Zwischen zwei aufeinanderfolgenden Orten gibt es keine Verbindung.'});
    if (!route.length || route[0] !== start || route[route.length - 1] !== start || route.length < 2) {
      return Object.assign(erg, {complete: false, meldung: `Eine Rundreise beginnt und endet in ${labelVon(g, start)}.`});
    }
    const sortiert = l => l.slice().sort();
    if (vergleiche(sortiert(route.slice(0, -1)), sortiert(knotenIds(g))) !== 0) {
      return Object.assign(erg, {complete: false, meldung: 'Die Rundreise besucht nicht jeden Ort genau einmal.'});
    }
    const ziel = opts.ziel || 'optimal';
    if (ziel === 'naechster_nachbar') {
      if (!ziele.route || vergleiche(route, ziele.route) !== 0) {
        return Object.assign(erg, {complete: false, meldung: 'Das ist nicht die Rundreise nach dem Nächster-Nachbar-Verfahren.'});
      }
      return Object.assign(erg, {complete: true, meldung: `Richtig – so fährt das Verfahren: Länge ${zahlText(laenge)}.`});
    }
    const optimum = ziele.optimum === null || ziele.optimum === undefined ? Infinity : ziele.optimum;
    if (ziel === 'optimal' && laenge > optimum) {
      return Object.assign(erg, {complete: false, meldung: `Zulässige Rundreise mit Länge ${zahlText(laenge)} – es gibt eine kürzere.`});
    }
    return Object.assign(erg, {complete: true, meldung: `Richtig – Rundreise mit Länge ${zahlText(laenge)}.`});
  }

  const OPTIMIERUNG = {faerben, spannbaum, ueberdeckung, rucksack, damen, affen, dijkstra, rundreise};

  function optimierungPruefen(pruef, wert) {
    const art = pruef.optionen.art;
    return OPTIMIERUNG[art](pruef.optionen, pruef.ziele || {}, optNormalisieren(art, wert));
  }

  // ------------------------------------------------------------ graph_answers.py: Quellgraph, Weg, Suchbaum, Zeichnung

  function Quellgraph(spec) {
    this.directed = !!spec.directed;
    this.knoten = new Set((spec.nodes || []).map(n => n.label));
    this.gewicht = new Map();
    this.nachbarn = new Map();
    const setze = (a, b, w) => {
      this.knoten.add(a); this.knoten.add(b);
      this.gewicht.set(a + SEP + b, w);
      if (!this.nachbarn.has(a)) this.nachbarn.set(a, []);
      if (!this.nachbarn.get(a).includes(b)) this.nachbarn.get(a).push(b);
    };
    (spec.edges || []).forEach(e => {
      setze(e.source, e.target, e.weight);
      if (!this.directed) setze(e.target, e.source, e.weight);
    });
  }
  Quellgraph.prototype.hatKante = function (a, b) { return this.gewicht.has(a + SEP + b); };
  Quellgraph.prototype.nachbarnVon = function (k) { return this.nachbarn.get(k) || []; };

  function zahl(wert) {
    if (typeof wert === 'boolean' || !istZahl(wert) || Math.abs(wert) > 1000000) {
      throw new Eingabefehler('Koordinaten und Gewichte müssen endliche Zahlen sein.');
    }
    return wert;
  }

  function wegNormalisieren(pruef, wert) {
    wert = ausJson(wert, 'Ungültiges Antwortformat.');
    if (!istObjekt(wert)) throw new Eingabefehler('Bitte Weg und Länge eingeben.');
    const felder = pruef.kind === 'extremes' ? ['shortest', 'longest'] : pruef.kind === 'shortest' ? ['shortest'] : ['path'];
    const ergebnis = {};
    felder.forEach(feld => {
      const eintrag = wert[feld];
      if (!istObjekt(eintrag) || typeof eintrag.route !== 'string' || eintrag.route.length > 100) {
        throw new Eingabefehler('Den Weg bitte als Knotenfolge eingeben, zum Beispiel ABCD.');
      }
      ergebnis[feld] = {route: eintrag.route.trim().toUpperCase(), length: zahl(eintrag.length)};
    });
    return ergebnis;
  }

  function weg(pruef, wert) {
    const eingabe = wegNormalisieren(pruef, wert);
    const graph = new Quellgraph(pruef.graph);
    for (const feld of Object.keys(eingabe)) {
      const route = Array.from(eingabe[feld].route);
      const kreis = pruef.kind === 'hamilton_cycle';
      if (route.length < 2 || route[0] !== pruef.start || route[route.length - 1] !== (kreis ? pruef.start : pruef.target)) return false;
      const knoten = kreis ? route.slice(0, -1) : route;
      if (new Set(knoten).size !== knoten.length || route.some(k => !graph.knoten.has(k))) return false;
      let laenge = 0;
      for (let i = 1; i < route.length; i++) {
        if (!graph.hatKante(route[i - 1], route[i])) return false;
        laenge += graph.gewicht.get(route[i - 1] + SEP + route[i]);
      }
      if (!isclose(eingabe[feld].length, laenge, 1e-8)) return false;
      if (pruef.kind.startsWith('hamilton')) {
        if (!gleicheMengen(knoten, [...graph.knoten])) return false;
      } else if (laenge !== (feld === 'shortest' ? pruef.min : pruef.max)) return false;
    }
    return true;
  }

  function bezeichnung(wert) {
    if (typeof wert !== 'string' || !wert.trim() || wert.length > 80) throw new Eingabefehler('Ungültige Knoten- oder Kantenbezeichnung.');
    return wert.trim();
  }

  function zeichnungNormalisieren(typ, pruef, wert) {
    if (typeof wert === 'string') {
      if (wert.length > 250000) throw new Eingabefehler('Die Zeichnung ist zu groß.');
      wert = ausJson(wert, 'Die Zeichnung ist kein gültiges JSON.');
    }
    if (!istObjekt(wert) || wert.version !== 1) throw new Eingabefehler('Unbekanntes Zeichnungsformat.');
    const nodes = wert.nodes, notes = 'notes' in wert ? wert.notes : '';
    if (!Array.isArray(nodes) || nodes.length > 500 || typeof notes !== 'string' || notes.length > 20000) {
      throw new Eingabefehler('Zu viele Knoten oder zu langer Antworttext.');
    }
    const sauber = {version: 1, notes, nodes: []};
    const kennungen = new Set();
    nodes.forEach(node => {
      if (!istObjekt(node)) throw new Eingabefehler('Ungültiger Knoten.');
      const id = bezeichnung(node.id), label = bezeichnung(node.label);
      if (kennungen.has(id)) throw new Eingabefehler('Knotenkennungen müssen eindeutig sein.');
      kennungen.add(id);
      const eintrag = {id, label};
      if (typ === 'tree_editor') {
        eintrag.parent = node.parent === null || node.parent === undefined ? null : bezeichnung(node.parent);
      } else {
        eintrag.x = zahl('x' in node ? node.x : 0);
        eintrag.y = zahl('y' in node ? node.y : 0);
      }
      sauber.nodes.push(eintrag);
    });
    if (typ === 'tree_editor') return sauber;
    if (new Set(sauber.nodes.map(n => n.label)).size !== nodes.length) throw new Eingabefehler('Jeder Graphknoten braucht eine eigene Bezeichnung.');
    if (pruef.park) {
      const seed = 'park_seed' in wert ? wert.park_seed : 1;
      if (typeof seed === 'boolean' || !Number.isInteger(seed) || !(seed > 0 && seed < 1000000)) throw new Eingabefehler('Unbekannter Park.');
      sauber.park_seed = seed;
    }
    ['directed', 'weighted'].forEach(f => {
      if (typeof wert[f] !== 'boolean') throw new Eingabefehler('Gerichtet und gewichtet müssen boolesche Werte sein.');
      sauber[f] = wert[f];
    });
    const edges = wert.edges;
    if (!Array.isArray(edges) || edges.length > 2000) throw new Eingabefehler('Zu viele Kanten.');
    sauber.edges = [];
    const gesehen = new Set(), knotenIds_ = new Set(kennungen);
    edges.forEach(edge => {
      if (!istObjekt(edge)) throw new Eingabefehler('Ungültige Kante.');
      const id = bezeichnung(edge.id), source = bezeichnung(edge.source), target = bezeichnung(edge.target);
      const paar = (sauber.directed ? [source, target] : [source, target].sort()).join(SEP);
      if (!knotenIds_.has(source) || !knotenIds_.has(target) || kennungen.has(id) || (gesehen.has(paar) && !pruef.mehrfachkanten)) {
        throw new Eingabefehler('Kante verweist auf fehlende Knoten oder ist doppelt.');
      }
      kennungen.add(id);
      gesehen.add(paar);
      sauber.edges.push({id, source, target, weight: zahl('weight' in edge ? edge.weight : 1)});
    });
    return sauber;
  }

  function baumPruefen(pruef, wert) {
    const graph = new Quellgraph(pruef.graph);
    const nodes = new Map(wert.nodes.map(n => [n.id, n]));
    const wurzeln = [...nodes.values()].filter(n => n.parent === null);
    if (wurzeln.length !== 1 || wurzeln[0].label !== pruef.start) {
      throw new Eingabefehler('Der Suchbaum braucht genau den vorgegebenen Startknoten als Wurzel.');
    }
    const kinder = new Map([...nodes.keys()].map(id => [id, []]));
    for (const node of nodes.values()) {
      if (!graph.knoten.has(node.label)) throw new Eingabefehler('Dieser Knoten gehört nicht zum Ausgangsgraphen.');
      if (node.parent !== null) {
        if (!nodes.has(node.parent) || !graph.hatKante(nodes.get(node.parent).label, node.label)) {
          throw new Eingabefehler('Eltern und Kinder müssen im Ausgangsgraphen benachbart sein.');
        }
        if (nodes.get(node.parent).label === pruef.target) throw new Eingabefehler('Ein Weg endet am Zielknoten.');
        kinder.get(node.parent).push(node.id);
      }
    }
    // Baum: alle Knoten von der Wurzel aus erreichbar (jeder hat hoechstens einen Elternknoten)
    const pfade = new Map([[wurzeln[0].id, [wurzeln[0].id]]]);
    const stapel = [wurzeln[0].id];
    while (stapel.length) {
      const id = stapel.pop();
      kinder.get(id).forEach(k => { if (!pfade.has(k)) { pfade.set(k, pfade.get(id).concat(k)); stapel.push(k); } });
    }
    if (pfade.size !== nodes.size) throw new Eingabefehler('Die Zeichnung muss ein zusammenhängender Baum ohne Kreise sein.');
    for (const id of nodes.keys()) {
      const labels = pfade.get(id).map(x => nodes.get(x).label);
      if (labels.length !== new Set(labels).size) throw new Eingabefehler('Auf einem einfachen Weg darf kein Knoten doppelt vorkommen.');
      const kl = kinder.get(id).map(x => nodes.get(x).label);
      if (kl.length !== new Set(kl).size) throw new Eingabefehler('Ein Elternknoten darf denselben Nachbarn nur einmal als Kind haben.');
    }
    return {graph, nodes, kinder, pfade};
  }

  function suchbaum(pruef, wert) {
    const baum = baumPruefen(pruef, zeichnungNormalisieren('tree_editor', pruef, wert));
    if (!pruef.gradable) return null;
    for (const [id, pfad] of baum.pfade) {
      const label = baum.nodes.get(id).label;
      const besucht = new Set(pfad.map(x => baum.nodes.get(x).label));
      const erwartet = label !== pruef.target ? baum.graph.nachbarnVon(label).filter(n => !besucht.has(n)) : [];
      const tatsaechlich = baum.kinder.get(id).map(x => baum.nodes.get(x).label);
      if (!gleicheMengen(erwartet, tatsaechlich)) return false;
    }
    return true;
  }

  function signatur(graph) {
    const labels = new Map(graph.nodes.map(n => [n.id, n.label]));
    const kanten = new Map();
    graph.edges.forEach(e => {
      let paar = [labels.get(e.source), labels.get(e.target)];
      if (!graph.directed) paar = paar.sort();
      const schluessel = paar.concat(graph.weighted ? [String(Number(e.weight))] : []).join(SEP);
      kanten.set(schluessel, (kanten.get(schluessel) || 0) + 1);
    });
    return {knoten: [...labels.values()], kanten};
  }

  function differenz(a, b) {
    let summe = 0;
    a.forEach((n, k) => { summe += Math.max(0, n - (b.get(k) || 0)); });
    return summe;
  }

  function parkProbleme(park, wert) {
    const labels = new Map(wert.nodes.map(n => [n.id, n.label]));
    if (wert.directed) return ['Prüfe, ob der Graph gerichtet sein muss.'];
    if (!gleicheMengen([...labels.values()], park.stationen)) {
      return ['Benenne die Knoten mit den Kürzeln der Stationen – jede Station genau einmal.'];
    }
    const kanten = new Map();
    let schlinge = false;
    wert.edges.forEach(e => {
      const a = labels.get(e.source), b = labels.get(e.target);
      if (a === b) schlinge = true;
      const k = [a, b].sort().join(SEP);
      kanten.set(k, (kanten.get(k) || 0) + 1);
    });
    if (schlinge || [...kanten.values()].some(n => n > 1)) {
      return ['Zwischen zwei Stationen genügt eine Kante, Schlingen braucht der Park nicht.'];
    }
    const noetig = new Set(park.noetig.map(p => p.join(SEP))), erlaubt = new Set(park.erlaubt.map(p => p.join(SEP)));
    const fehlen = [...noetig].filter(k => !kanten.has(k)).length;
    const zuViel = [...kanten.keys()].filter(k => !erlaubt.has(k)).length;
    const meldungen = [];
    if (fehlen) meldungen.push(fehlen === 1 ? 'Es fehlt noch 1 Kante.' : `Es fehlen noch ${fehlen} Kanten.`);
    if (zuViel) meldungen.push(`${zuViel} ${zuViel === 1 ? 'Kante passt' : 'Kanten passen'} nicht zu den Wegen im Park.`);
    return meldungen;
  }

  function zeichnung(pruef, wert) {
    const gezeichnet = zeichnungNormalisieren('graph_editor', pruef, wert);
    if (pruef.park) {
      const probleme = parkProbleme(pruef.park, gezeichnet);
      return {richtig: !probleme.length, details: probleme.length ? {meldungen: probleme} : null};
    }
    if (!pruef.muster) return {richtig: null, details: null};
    const soll = pruef.muster;
    const jetzt = signatur(gezeichnet), erwartet = signatur(soll);
    const knotenGleich = gleicheMengen(jetzt.knoten, erwartet.knoten);
    const kantenGleich = jetzt.kanten.size === erwartet.kanten.size &&
      [...jetzt.kanten].every(([k, n]) => erwartet.kanten.get(k) === n);
    const richtig = gezeichnet.directed === soll.directed && gezeichnet.weighted === soll.weighted && knotenGleich && kantenGleich;
    if (richtig) return {richtig: true, details: null};
    const meldungen = [];
    if (gezeichnet.directed !== soll.directed) meldungen.push('Prüfe, ob der Graph gerichtet sein muss.');
    if (!knotenGleich) meldungen.push('Die Knoten stimmen noch nicht mit der Aufgabe überein.');
    else if (gezeichnet.directed === soll.directed && !kantenGleich) {
      const zuViel = differenz(jetzt.kanten, erwartet.kanten), fehlen = differenz(erwartet.kanten, jetzt.kanten);
      if (fehlen) meldungen.push(fehlen === 1 ? 'Es fehlt noch 1 Kante.' : `Es fehlen noch ${fehlen} Kanten.`);
      if (zuViel) meldungen.push(`${zuViel} ${zuViel === 1 ? 'Kante ist' : 'Kanten sind'} zu viel oder falsch.`);
    }
    return {richtig: false, details: meldungen.length ? {meldungen} : null};
  }

  // ------------------------------------------------------------ logik_aufgaben.py (logik, belegungstabelle)
  // Rechnen: LogikCore (wie app/logik.py). pruef enthaelt die Sollwerte schon ausgerechnet (offline_html._logik_daten).

  const UNGUELTIG = 'Ungültige Eingabe.';
  const belegungen = n => (n === 1 ? 'Belegung' : 'Belegungen');
  const bit = w => (w === 1 || w === '1' || w === true ? 1 : w === 0 || w === '0' || w === false ? 0 : null);
  const kurz = (text, n) => Array.from(String(text)).slice(0, n).join('');
  const ganz = w => {
    const n = Math.trunc(Number(w));
    if (Number.isNaN(n)) throw new Eingabefehler(UNGUELTIG);
    return n;
  };

  // logik.pruefe_aufbau: bereinigte Schaltung (ohne Lage - die braucht die Bewertung nicht)
  function aufbau(schaltung, tiefe, zaehler) {
    const L = logikKern();
    const MAX = 120;
    if (tiefe > 4) throw new Eingabefehler('Module sind zu tief ineinander geschachtelt.');
    if (!istObjekt(schaltung)) throw new Eingabefehler('Ungültige Schaltung.');
    const teile = schaltung.bauteile, leitungen = schaltung.leitungen;
    if (!Array.isArray(teile) || !Array.isArray(leitungen) || teile.length > MAX || leitungen.length > 4 * MAX) {
      throw new Eingabefehler('Ungültige Schaltung.');
    }
    const typen = [...Object.keys(L.GATTER), ...L.QUELLEN, ...L.AUSGAENGE, ...L.ANZEIGEN, ...Object.keys(L.MODULE), L.EIGENE];
    const sauber = [], ids = new Map();
    teile.forEach(b => {
      zaehler.n++;
      if (zaehler.n > 4 * MAX) throw new Eingabefehler('Die Schaltung ist zu groß.');
      if (!istObjekt(b) || typeof b.typ !== 'string' || !typen.includes(b.typ)) throw new Eingabefehler('Ungültiges Bauteil.');
      const bid = kurz(b.id === undefined ? '' : b.id === null ? 'None' : b.id, 20);
      if (!bid || ids.has(bid)) throw new Eingabefehler('Ungültiges Bauteil.');
      const eintrag = {id: bid, typ: b.typ};
      if (b.name !== undefined && b.name !== null) eintrag.name = kurz(b.name, 20);
      if (hat(L.GATTER, b.typ) && b.typ !== 'not') eintrag.n = Math.max(2, Math.min(4, Math.trunc(Number(b.n)) || 2));
      if (b.typ === 'zaehler') eintrag.n = L.zaehlerBits(b);
      if (b.typ === 'konst') eintrag.wert = b.wert ? 1 : 0;
      if (b.typ === L.EIGENE) eintrag.modul = modulAufbau(b.modul, tiefe + 1, zaehler);
      sauber.push(eintrag);
      ids.set(bid, eintrag);
    });
    const belegt = new Set(), linien = [];
    leitungen.forEach(l => {
      if (!Array.isArray(l) || (l.length !== 4 && l.length !== 5)) throw new Eingabefehler('Ungültige Leitung.');
      const von = String(l[0]), aus = Math.trunc(Number(l[1])), nach = String(l[2]), ein = Math.trunc(Number(l[3]));
      if (!ids.has(von) || !ids.has(nach)) throw new Eingabefehler('Ungültige Leitung.');
      if (!(aus >= 0 && aus < L.pins(ids.get(von))[1]) || !(ein >= 0 && ein < L.pins(ids.get(nach))[0])
          || belegt.has(nach + SEP + ein)) throw new Eingabefehler('Ungültige Leitung.');
      belegt.add(nach + SEP + ein);
      linien.push([von, aus, nach, ein]);
    });
    return {bauteile: sauber, leitungen: linien};
  }

  function modulAufbau(m, tiefe, zaehler) {
    const L = logikKern();
    if (!istObjekt(m)) throw new Eingabefehler('Ungültiges Modul.');
    const innen = aufbau(m.schaltung, tiefe, zaehler);
    const namen = liste_ => (Array.isArray(liste_) ? liste_ : []).map(n => kurz(n, 20)).slice(0, 8);
    const ein = namen(m.ein), aus = namen(m.aus);
    const drin = L.eingangsnamen(innen), draussen = L.ausgangsnamen(innen);
    if (!aus.length || ein.some(n => !drin.includes(n)) || aus.some(n => !draussen.includes(n))) {
      throw new Eingabefehler('Ungültiges Modul.');
    }
    return {name: kurz(m.name || 'Modul', 24), ein, aus, schaltung: innen};
  }

  function baumSauber(k, tiefe) {
    if (!istObjekt(k) || tiefe > 12) throw new Eingabefehler('Ungültiger Baum.');
    const kinder = k.k || [];
    if (!Array.isArray(kinder) || kinder.length > 2) throw new Eingabefehler('Ungültiger Baum.');
    return {t: kurz(k.t || '', 12), k: kinder.map(c => baumSauber(c, tiefe + 1))};
  }

  function logikNormalisieren(typ, pruef, wert) {
    wert = ausJson(wert, UNGUELTIG);
    if (!istObjekt(wert)) throw new Eingabefehler(UNGUELTIG);
    if (typ === 'belegungstabelle') {
      if (!Array.isArray(wert.werte) || wert.werte.length > 12) throw new Eingabefehler(UNGUELTIG);
      return {werte: wert.werte.filter(Array.isArray).map(spalte => spalte.map(bit).slice(0, 64))};
    }
    const art = pruef.art;
    if (art === 'schaltung') return {schaltung: aufbau(wert.schaltung, 0, {n: 0})};
    if ((art === 'term' || art === 'verkehr') && 'term' in wert) return {term: kurz(wert.term || '', 300)};
    if (art === 'verkehr') {
      if (!Array.isArray(wert.werte) || wert.werte.length > 64) throw new Eingabefehler(UNGUELTIG);
      return {werte: wert.werte.map(bit)};
    }
    if (art === 'kv') {
      if (!Array.isArray(wert.bloecke) || wert.bloecke.length > 16) throw new Eingabefehler(UNGUELTIG);
      return {bloecke: wert.bloecke.filter(Array.isArray)
        .map(b => einmal(b.map(ganz).filter(z => z >= 0 && z < 16)).sort((x, y) => x - y))};
    }
    if (art === 'baum') return {baum: baumSauber(wert.baum, 0)};
    if (art === 'minterme') {
      if (!istObjekt(wert.konjunktionen) || Object.keys(wert.konjunktionen).length > 64) throw new Eingabefehler(UNGUELTIG);
      const konjunktionen = {};
      Object.keys(wert.konjunktionen).forEach(z => {
        if (/^\d+$/.test(String(z))) konjunktionen[String(parseInt(z, 10))] = kurz(String(wert.konjunktionen[z] || ''), 300);
      });
      return {konjunktionen};
    }
    if (art === 'tuer') {
      if (!istObjekt(wert.hebel) || Object.keys(wert.hebel).length > 12) throw new Eingabefehler(UNGUELTIG);
      const hebel = {};
      Object.keys(wert.hebel).forEach(n => { hebel[kurz(String(n), 8)] = [1, '1', true].includes(wert.hebel[n]) ? 1 : 0; });
      return {hebel};
    }
    throw new Eingabefehler('Unbekannte Aufgabe.');
  }

  function lgSchaltung(pruef, e) {
    const L = logikKern(), s = e.schaltung;
    const namenEin = L.eingangsnamen(s), namenAus = L.ausgangsnamen(s);
    const fehlend = pruef.eingaenge.filter(n => !namenEin.includes(n)).concat(pruef.ausgaenge.filter(n => !namenAus.includes(n)));
    if (fehlend.length) return {complete: false, meldung: `Es fehlt: ${fehlend.join(', ')} (Schalter bzw. Lampe mit diesem Namen).`};
    if (s.bauteile.some(b => !pruef.erlaubt.includes(b.typ))) {
      return {complete: false, meldung: 'Die Schaltung enthält Bauteile, die in dieser Aufgabe nicht vorgesehen sind.'};
    }
    if (pruef.folgen) {
      const schritte = pruef.folgen;
      const ergebnis = L.folge(s, schritte.map(x => x.ein));
      const falsch = ergebnis.filter(([aus, stabil], i) =>
        !stabil || Object.keys(schritte[i].aus).some(a => (aus[a] || 0) !== schritte[i].aus[a])).length;
      if (falsch) {
        return {complete: false, meldung: `Die Prüfung schaltet die Eingänge ${schritte.length}-mal nacheinander um – ` +
          `bei ${falsch} davon leuchtet nicht das Richtige.`};
      }
      return {complete: true, meldung: 'Richtig! Die Schaltung verhält sich bei allen Prüfschritten wie verlangt.'};
    }
    const ist = L.tabelle(s, pruef.eingaenge, pruef.soll.map(p => p[0]));
    const meldungen = [];
    let gegenbeispiel = null;   // erste Belegung, bei der ein Ausgang vom Soll abweicht (wie der Server)
    // Soll null = egal (z. B. Dekoder bei 10-15): diese Belegungen zaehlen nicht mit (wie der Server)
    L.zeilen(pruef.eingaenge).some((bel, z) => pruef.soll.some(([a, werte]) => {
      if (werte[z] === null || ist[a][z] === werte[z]) return false;
      const belegung = {};
      pruef.eingaenge.forEach(v => { belegung[v] = bel[v]; });
      gegenbeispiel = {belegung, ausgang: a, soll: werte[z], ist: ist[a][z]};
      return true;
    }));
    pruef.soll.forEach(([a, werte]) => {
      const falsch = werte.filter((y, i) => y !== null && ist[a][i] !== y).length;
      const schwingt = ist[a].filter((x, i) => werte[i] !== null && x === null).length;
      const zahl = werte.filter(y => y !== null).length;
      if (falsch) {
        meldungen.push(`${a}: bei ${falsch} von ${zahl} ${belegungen(zahl)} falsch` +
          (schwingt ? ` (davon schwingt die Schaltung bei ${schwingt})` : '') + '.');
      }
    });
    if (meldungen.length) return {complete: false, meldung: 'Noch nicht richtig. ' + meldungen.join(' '), gegenbeispiel};
    const zahl_ = L.gatterzahl(s);
    if (pruef.max_gatter && zahl_ > pruef.max_gatter) {
      return {complete: false, meldung: `Die Schaltung tut, was sie soll – aber sie braucht ${zahl_} Gatter. ` +
        `Es geht mit höchstens ${pruef.max_gatter}.`};
    }
    return {complete: true, meldung: 'Richtig! Die Schaltung liefert bei allen Belegungen das Verlangte.'};
  }

  // (Klauseln, Literale) einer DNF
  function dnfKosten(baum) {
    const klauseln = k => (k[0] === 'or' ? klauseln(k[1]).concat(klauseln(k[2])) : [k]);
    const literale = k => (k[0] === 'and' ? literale(k[1]) + literale(k[2]) : 1);
    const ks = klauseln(baum);
    return [ks.length, ks.reduce((s, k) => s + literale(k), 0)];
  }

  function lgTerm(pruef, e) {
    const L = logikKern();
    const text = e.term.trim();
    if (!text) return {complete: false, meldung: 'Bitte einen Term eingeben.'};
    let baum;
    try { baum = L.parse(text, pruef.erlaubt); } catch (fehler) {
      if (!(fehler instanceof L.LogikFehler)) throw fehler;
      return {complete: false, meldung: `Der Term lässt sich nicht lesen: ${fehler.message}`, stelle: fehler.stelle};
    }
    const vars = pruef.vars, soll = pruef.soll;
    const fremd = L.variablen(baum).filter(v => !vars.includes(v));
    if (fremd.length) return {complete: false, meldung: `„${fremd[0]}“ kommt in dieser Aufgabe nicht vor. Erlaubt: ${vars.join(', ')}.`};
    const ist = L.werte(baum, vars);
    const falsch = soll.filter((y, i) => ist[i] !== y).length;
    if (falsch) {
      return {complete: false, meldung: `Dein Term hat bei ${falsch} von ${soll.length} ${belegungen(soll.length)} einen anderen Wert.`};
    }
    if (pruef.dnf && !L.istDnf(baum)) {
      return {complete: false, meldung: 'Der Term hat die richtigen Werte, ist aber nicht in disjunktiver Normalform.'};
    }
    if (pruef.knf && !L.istKnf(baum)) {
      return {complete: false, meldung: 'Der Term hat die richtigen Werte, ist aber nicht in konjunktiver Normalform.'};
    }
    if (pruef.max_operatoren && L.operatoren(baum) > pruef.max_operatoren) {
      return {complete: false, meldung: `Der Term stimmt, braucht aber ${L.operatoren(baum)} Verknüpfungen. ` +
        `Es geht mit höchstens ${pruef.max_operatoren}.`};
    }
    if (pruef.minimal && L.istDnf(baum)) {
      const [k, l] = dnfKosten(baum), [mk, ml] = pruef.minimal;
      if (k > mk || (k === mk && l > ml)) return {complete: false, meldung: 'Der Term stimmt, lässt sich aber noch weiter vereinfachen.'};
    }
    return {complete: true, meldung: 'Richtig!'};
  }

  function lgKv(pruef, e) {
    const L = logikKern();
    const vars = pruef.vars, n = vars.length;
    const einsen = new Set();
    pruef.werte.forEach((w, i) => { if (w) einsen.add(i); });
    const bloecke = e.bloecke.filter(b => b.length);
    if (!bloecke.length) {
      if (!einsen.size) return {complete: true, meldung: 'Richtig – ohne Einsen ist der Term 0.'};
      return {complete: false, meldung: 'Markiere Blöcke im KV-Diagramm.'};
    }
    const ungueltig = bloecke.filter(b => L.blockFestgelegt(b, n) === null).length;
    if (ungueltig) {
      return {complete: false, meldung: `${ungueltig} deiner Blöcke ${ungueltig === 1 ? 'ist' : 'sind'} kein Rechteck mit ` +
        '1, 2, 4 oder 8 Feldern (über den Rand hinweg zählt als benachbart).'};
    }
    const mitNull = bloecke.filter(b => !b.every(z => einsen.has(z))).length;
    if (mitNull) return {complete: false, meldung: `${mitNull} ${mitNull === 1 ? 'Block enthält' : 'Blöcke enthalten'} eine 0.`};
    const gedeckt = new Set(bloecke.flat());
    const offen = [...einsen].filter(z => !gedeckt.has(z)).length;
    if (offen) return {complete: false, meldung: `${offen} ${offen === 1 ? 'Eins ist' : 'Einsen sind'} noch in keinem Block.`};
    const prim = new Set(pruef.prim.map(p => p.join(',')));
    const zuKlein = bloecke.filter(b => !prim.has(b.join(','))).length;
    if (zuKlein) return {complete: false, meldung: `${zuKlein} ${zuKlein === 1 ? 'Block lässt' : 'Blöcke lassen'} sich noch vergrößern.`};
    if (bloecke.length > pruef.minimal) return {complete: false, meldung: 'Alle Einsen sind abgedeckt – es geht aber mit weniger Blöcken.'};
    const term = L.oder(bloecke.map(b => L.klausel(vars, L.blockFestgelegt(b, n))));
    return {complete: true, meldung: `Richtig! Vereinfachter Term: ${L.text(term)}`};
  }

  const ZEICHEN_OP = {'∧': 'and', '∨': 'or', '⊕': 'xor', '¬': 'not', '→': 'imp'};

  function baumAlsTerm(k) {
    const t = k.t.trim(), op = hat(ZEICHEN_OP, t) ? ZEICHEN_OP[t] : null;
    if (op === 'not') {
      if (k.k.length !== 1) throw new Eingabefehler('¬ braucht genau ein Kind.');
      return ['not', baumAlsTerm(k.k[0])];
    }
    if (op) {
      if (k.k.length !== 2) throw new Eingabefehler(`${t} braucht genau zwei Kinder.`);
      return [op, baumAlsTerm(k.k[0]), baumAlsTerm(k.k[1])];
    }
    if (!t) throw new Eingabefehler('Im Baum gibt es noch leere Knoten.');
    if (k.k.length) throw new Eingabefehler(`Die Variable ${t} kann keine Kinder haben.`);
    if (t === '0' || t === '1') return ['const', Number(t)];
    return ['var', t];
  }

  // Normalform fuer den Vergleich: gleiche Verknuepfungen zusammengefasst, Kinder sortiert (als Text)
  function flach(baum) {
    const art = baum[0];
    if (art === 'var' || art === 'const') return JSON.stringify(baum);
    if (art === 'not') return `not(${flach(baum[1])})`;
    const teile = [];
    (function sammeln(k) {
      if (k[0] === art) { sammeln(k[1]); sammeln(k[2]); } else teile.push(flach(k));
    }(baum));
    return `${art}(${teile.sort().join(';')})`;
  }

  function lgMinterme(pruef, e) {
    const L = logikKern();
    const einsen = pruef.werte.map((w, z) => (w ? z : -1)).filter(z => z >= 0);
    const k = e.konjunktionen;
    const text = z => String(k[String(z)] || '').trim();
    const leer = einsen.filter(z => !text(z)).length;
    let falsch = 0;
    einsen.forEach(z => {
      if (!text(z)) return;
      let baum;
      try { baum = L.parse(text(z), ['and', 'not']); } catch (fehler) { falsch++; return; }
      const werte = L.werte(baum, pruef.vars);
      if (L.variablen(baum).some(v => !pruef.vars.includes(v)) || werte.some((w, i) => w !== (i === z ? 1 : 0))) falsch++;
    });
    if (falsch) {
      return {complete: false, meldung: `${falsch} ${falsch === 1 ? 'UND-Verknüpfung passt' : 'UND-Verknüpfungen passen'} noch `
        + 'nicht zu ihrer Zeile.' + (leer ? ` ${leer} ${leer === 1 ? 'ist' : 'sind'} noch leer.` : '')};
    }
    if (leer) return {complete: false, meldung: `Bisher stimmt alles – ${leer} ${leer === 1 ? 'Zeile fehlt' : 'Zeilen fehlen'} noch.`};
    return {complete: true, meldung: 'Richtig! Jede UND-Verknüpfung ist genau in ihrer Zeile wahr.'};
  }

  function lgTuer(pruef, e) {
    if (pruef.falle) {
      return {complete: false, meldung: 'Klack! Die Tür schlägt hinter dir zu – die Falle ist ausgelöst. Die Schilder lassen sich '
        + 'nicht eindeutig deuten.'};
    }
    const falsch = Object.keys(pruef.stellung).filter(n => e.hebel[n] !== pruef.stellung[n]).length;
    if (falsch) {
      return {complete: false, meldung: 'Die Tür bleibt zu. ' + (falsch > 1 ? `${falsch} Hebel stehen noch nicht richtig.`
        : 'Ein Hebel steht noch nicht richtig.')};
    }
    return {complete: true, meldung: 'Klick! Die Tür öffnet sich.'};
  }

  function lgBaum(pruef, e) {
    const L = logikKern();
    let ist;
    try { ist = baumAlsTerm(e.baum); } catch (fehler) {
      if (!(fehler instanceof Eingabefehler)) throw fehler;
      return {complete: false, meldung: fehler.message};
    }
    const soll = L.parse(pruef.term, ['and', 'or', 'xor', 'imp', 'not']);
    if (flach(ist) === flach(soll)) return {complete: true, meldung: 'Richtig! Der Baum stellt den Term dar.'};
    if (L.aequivalent(ist, soll)) {
      return {complete: false, meldung: 'Dein Baum beschreibt einen gleichwertigen Term – aber nicht genau den gegebenen.'};
    }
    return {complete: false, meldung: 'Der Baum stellt einen anderen Term dar.'};
  }

  function lgVerkehr(pruef, e) {
    const L = logikKern();
    const vars = pruef.vars, soll = pruef.soll;
    let werte;
    if ('term' in e) {
      const text = e.term.trim();
      if (!text) return {complete: false, meldung: 'Bitte einen Term eingeben.'};
      let baum;
      try { baum = L.parse(text, pruef.erlaubt); } catch (fehler) {
        if (!(fehler instanceof L.LogikFehler)) throw fehler;
        return {complete: false, meldung: `Der Term lässt sich nicht lesen: ${fehler.message}`, stelle: fehler.stelle};
      }
      const fremd = L.variablen(baum).filter(v => !vars.includes(v));
      if (fremd.length) return {complete: false, meldung: `An dieser Kreuzung gibt es keine Ampel „${fremd[0]}“.`};
      werte = L.werte(baum, vars);
    } else {
      werte = e.werte;
      if (werte.length !== soll.length || werte.some(w => w === null)) {
        return {complete: false, meldung: 'Bitte die Spalte „sicher“ in allen Zeilen ausfüllen.'};
      }
    }
    const gefaehrlich = soll.filter((s, i) => werte[i] && !s).length;
    if (gefaehrlich) {
      return {complete: false, meldung: `Nicht sicher: Bei ${gefaehrlich} ${belegungen(gefaehrlich)} könnten sich Autos in die Quere ` +
        'kommen.', status: 'unsicher'};
    }
    const fehlend = soll.filter((s, i) => s && !werte[i]).length;
    if (fehlend) {
      return {complete: false, meldung: `Sicher, aber nicht optimal: ${fehlend} sichere ${belegungen(fehlend)} ` +
        `${fehlend === 1 ? 'wird' : 'werden'} unnötig verboten.`, status: 'sicher'};
    }
    return {complete: true, meldung: 'Optimal! Genau die sicheren Ampelschaltungen sind erlaubt.', status: 'optimal'};
  }

  function lgTabelle(pruef, e) {
    const soll = pruef.werte, ist = e.werte;
    let leer = ist.flat().filter(w => w === null).length, falsch = 0;
    soll.forEach((spalte, i) => {
      const eigene = i < ist.length ? ist[i] : [];
      falsch += spalte.filter((w, j) => j < eigene.length && eigene[j] !== null && eigene[j] !== w).length;
      leer += Math.max(0, spalte.length - eigene.length);
    });
    if (falsch) {
      return {complete: false, meldung: `${falsch} ${falsch === 1 ? 'Feld stimmt' : 'Felder stimmen'} noch nicht.` +
        (leer ? ` ${leer} ${leer === 1 ? 'ist' : 'sind'} noch leer.` : '')};
    }
    if (leer) return {complete: false, meldung: `Bisher stimmt alles – ${leer} ${leer === 1 ? 'Feld ist' : 'Felder sind'} noch leer.`};
    return {complete: true, meldung: 'Richtig! Die Tabelle ist vollständig.'};
  }

  const LOGIK = {schaltung: lgSchaltung, term: lgTerm, kv: lgKv, baum: lgBaum, tuer: lgTuer, minterme: lgMinterme, verkehr: lgVerkehr};

  function logikPruefen(typ) {
    return (pruef, wert) => {
      const eingabe = logikNormalisieren(typ, pruef, wert);
      return typ === 'belegungstabelle' ? lgTabelle(pruef, eingabe) : LOGIK[pruef.art](pruef, eingabe);
    };
  }

  // ------------------------------------------------------------ Schnittstelle: Antwort wie /erkunden/pruefen

  const MODUL = {zuordnung, graph_words: graphWoerter, optimierung: optimierungPruefen,
    logik: logikPruefen('logik'), belegungstabelle: logikPruefen('belegungstabelle')};

  function pruefe(typ, pruef, wert) {
    try {
      if (MODUL[typ]) {
        const details = MODUL[typ](pruef, wert);
        return {status: 200, body: {ok: true, is_correct: details.complete, details}};
      }
      let richtig = null, details = null;
      if (typ === 'multiple_choice') richtig = multipleChoice(pruef, wert);
      else if (typ === 'fill_blank') richtig = lueckentext(pruef, wert);
      else if (typ === 'drag_words') richtig = woerterZiehen(pruef, wert);
      else if (typ === 'path_answer') richtig = weg(pruef, wert);
      else if (typ === 'tree_editor') richtig = suchbaum(pruef, wert);
      else if (typ === 'graph_editor') ({richtig, details} = zeichnung(pruef, wert));
      return {status: 200, body: {ok: true, is_correct: richtig, details}};
    } catch (fehler) {
      if (fehler instanceof Eingabefehler) return {status: 400, body: {error: fehler.message}};
      throw fehler;
    }
  }

  function hinweis(eintrag, index) {
    const hinweise = (eintrag && eintrag.hinweise) || [];
    if (index < hinweise.length) return {hint: hinweise[index], has_more: index + 1 < hinweise.length};
    return {hint: null, has_more: false};
  }

  return {pruefe, hinweis, WortGraph, pruefeWort};
}));

