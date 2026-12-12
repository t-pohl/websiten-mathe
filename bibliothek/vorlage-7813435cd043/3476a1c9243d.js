
/* OOPventure – Konfetti, wenn etwas geschafft ist.
 *
 * OvKonfetti()               zwei Kanonen links und rechts unten (Level geloest)
 * OvKonfetti({ von: knopf }) eine kleine Wolke vom Knopf aus (richtige Antwort im Heft)
 * OvKonfetti({ art: 'coins', bild: url })  Coin-Regen von oben (Heft abgeschlossen)
 *
 * Wie es aussieht, bestimmt der Jubel-Effekt aus dem Shop (data-ov-effekt am body):
 * konfetti, sterne, herzen, blasen, feuerwerk, pixel, weihnacht (nur Dezember kaufbar). optionen.art geht vor.
 * OvKonfetti({ art: 'schnee' }) Schneegestoeber; im Buch (data-weihnacht am body) zeigt
 * OvKonfetti({ abschluss: true }) es beim Kapitelabschluss, und der normale Jubel ist weihnachtlich.
 * Wer weniger Bewegung eingestellt hat, sieht nichts davon.
 */
(function () {
  const ARTEN = {
    konfetti: { farben: ['#a3c02a', '#4b7f1f', '#fbbf24', '#f87171', '#60a5fa', '#f472b6', '#ffffff'], form: 'streifen', schwerkraft: 0.28 },
    sterne: { farben: ['#fbbf24', '#fde68a', '#f59e0b', '#ffffff'], form: 'stern', schwerkraft: 0.2, groesse: 1.6 },
    herzen: { farben: ['#ef4444', '#f472b6', '#fb7185', '#be123c'], form: 'herz', schwerkraft: 0.18, groesse: 1.7 },
    blasen: { farben: ['#bae6fd', '#a5f3fc', '#ddd6fe', '#ffffff'], form: 'blase', schwerkraft: -0.05, groesse: 2.2, langsam: true },
    feuerwerk: { farben: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#ffffff'], form: 'funke', schwerkraft: 0.07, feuerwerk: true, groesse: 1.8 },
    pixel: { farben: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], form: 'pixel', schwerkraft: 0.3, ohneDrehung: true },
    // Dezember: Zuckerstangen, Schneeflocken und Weihnachtssterne gemischt (Farbe je Form)
    weihnacht: { formen: ['zuckerstange', 'flocke', 'weihnachtsstern'], schwerkraft: 0.16, groesse: 2.1 },
  };
  const FORMFARBEN = {
    zuckerstange: ['#dc2626'],
    flocke: ['#7dd3fc', '#93c5fd', '#bae6fd'],
    weihnachtsstern: ['#fbbf24', '#f59e0b', '#fde68a'],
  };

  function quellen(breite, hoehe, von, art) {
    if (von && von.getBoundingClientRect) {
      const r = von.getBoundingClientRect();
      return { anzahl: 60, punkte: [{ x: r.left + r.width / 2, y: r.top + r.height / 2, winkel: -90, streuung: art.feuerwerk ? 360 : 70, tempo: art.langsam ? 3 : 7 }] };
    }
    if (art.feuerwerk) {
      // Vier Raketen platzen am Himmel
      return {
        anzahl: 180,
        punkte: [0.2, 0.45, 0.65, 0.85].map((x, i) => ({ x: breite * x, y: hoehe * (0.2 + 0.12 * (i % 2)), winkel: 0, streuung: 360, tempo: 3.5, verzug: i * 280 })),
      };
    }
    if (art.langsam) {
      // Seifenblasen steigen von unten auf
      return { anzahl: 70, punkte: [0.1, 0.3, 0.5, 0.7, 0.9].map(x => ({ x: breite * x, y: hoehe + 20, winkel: -90, streuung: 50, tempo: 2.5 })) };
    }
    return {
      anzahl: 140,
      punkte: [
        { x: breite * 0.12, y: hoehe * 0.85, winkel: -60, streuung: 40, tempo: 9 },
        { x: breite * 0.88, y: hoehe * 0.85, winkel: -120, streuung: 40, tempo: 9 },
      ],
    };
  }

  function stern(stift, r, zacken = 5, innen = 0.45) {
    stift.beginPath();
    for (let i = 0; i < zacken * 2; i += 1) {
      const radius = i % 2 ? r * innen : r;
      const w = -Math.PI / 2 + i * Math.PI / zacken;
      stift.lineTo(Math.cos(w) * radius, Math.sin(w) * radius);
    }
    stift.closePath();
    stift.fill();
  }

  function herz(stift, r) {
    stift.beginPath();
    stift.moveTo(0, r * 0.35);
    stift.bezierCurveTo(-r, -r * 0.3, -r * 0.45, -r, 0, -r * 0.45);
    stift.bezierCurveTo(r * 0.45, -r, r, -r * 0.3, 0, r * 0.35);
    stift.fill();
  }

  /** Rote Zuckerstange mit weissen Streifen. */
  function zuckerstange(stift, r) {
    const bahn = () => {
      stift.beginPath();
      stift.moveTo(r * 0.3, r);
      stift.lineTo(r * 0.3, -r * 0.2);
      stift.arc(-r * 0.1, -r * 0.2, r * 0.4, 0, -Math.PI, true);
    };
    stift.lineCap = 'round';
    stift.lineWidth = r * 0.55;
    stift.strokeStyle = '#dc2626';
    bahn();
    stift.stroke();
    stift.lineCap = 'butt';
    stift.lineWidth = r * 0.5;
    stift.strokeStyle = '#ffffff';
    stift.setLineDash([r * 0.2, r * 0.3]);
    bahn();
    stift.stroke();
    stift.setLineDash([]);
  }

  /** Schneeflocke: drei Achsen mit kleinen Zweigen. */
  function flocke(stift, r, farbe) {
    stift.strokeStyle = farbe;
    stift.lineWidth = Math.max(1.4, r * 0.16);
    stift.lineCap = 'round';
    stift.beginPath();
    for (let i = 0; i < 3; i += 1) {
      const w = i * Math.PI / 3;
      const c = Math.cos(w);
      const s = Math.sin(w);
      stift.moveTo(-c * r, -s * r);
      stift.lineTo(c * r, s * r);
      for (const seite of [-1, 1]) {
        const mx = c * r * 0.55 * seite;
        const my = s * r * 0.55 * seite;
        for (const abw of [-0.9, 0.9]) {
          const a = w + (seite < 0 ? Math.PI : 0) + abw;
          stift.moveTo(mx, my);
          stift.lineTo(mx + Math.cos(a) * r * 0.32, my + Math.sin(a) * r * 0.32);
        }
      }
    }
    stift.stroke();
  }

  function zeichne(stift, t, form) {
    const g = t.groesse;
    if (form === 'zuckerstange') zuckerstange(stift, g / 2);
    else if (form === 'flocke') {
      stift.shadowColor = 'rgba(30, 64, 175, 0.55)';   // sonst verschwinden helle Flocken auf hellem Grund
      stift.shadowBlur = 2;
      flocke(stift, g / 2, t.farbe);
    } else if (form === 'weihnachtsstern') stern(stift, g / 2, 8, 0.4);
    else if (form === 'stern') stern(stift, g / 2);
    else if (form === 'herz') herz(stift, g / 2);
    else if (form === 'blase') {
      stift.beginPath();
      stift.arc(0, 0, g / 2, 0, Math.PI * 2);
      stift.globalAlpha *= 0.55;
      stift.fill();
      stift.globalAlpha /= 0.55;
      stift.strokeStyle = '#ffffff';
      stift.lineWidth = 1.5;
      stift.stroke();
    } else if (form === 'funke') {
      stift.beginPath();
      stift.arc(0, 0, g / 4, 0, Math.PI * 2);
      stift.fill();
    } else if (form === 'pixel') stift.fillRect(-g / 2, -g / 2, g, g);
    else stift.fillRect(-g / 2, -g / 2, g, g * 0.6);
  }

  function leinwand() {
    const flaeche = document.createElement('canvas');
    flaeche.className = 'ov-konfetti';
    flaeche.setAttribute('aria-hidden', 'true');
    document.body.appendChild(flaeche);
    const stift = flaeche.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const breite = window.innerWidth;
    const hoehe = window.innerHeight;
    flaeche.width = breite * dpr;
    flaeche.height = hoehe * dpr;
    stift.scale(dpr, dpr);
    return { flaeche, stift, breite, hoehe };
  }

  /** Coins fallen von oben und drehen sich dabei - das Bild ist das eigene Coin-Design. */
  function coinRegen(optionen) {
    const { flaeche, stift, breite, hoehe } = leinwand();
    const bild = new Image();
    if (optionen.bild) bild.src = optionen.bild;
    const anzahl = Math.min(120, Math.round(breite / 12));
    const coins = [];
    for (let i = 0; i < anzahl; i += 1) {
      coins.push({
        x: Math.random() * breite, y: -30 - Math.random() * hoehe * 0.9,
        vy: 2.5 + Math.random() * 3.5, phase: Math.random() * Math.PI * 2, dreh: 0.05 + Math.random() * 0.08,
        groesse: 22 + Math.random() * 14, wackeln: Math.random() * 1.2,
      });
    }
    const dauer = 4200;
    const start = performance.now();
    function bildchen(jetzt) {
      const alter = jetzt - start;
      stift.clearRect(0, 0, breite, hoehe);
      let sichtbar = 0;
      for (const c of coins) {
        c.vy += 0.04;
        c.y += c.vy;
        c.phase += c.dreh;
        if (c.y > hoehe + 40) continue;
        sichtbar += 1;
        stift.save();
        stift.translate(c.x + Math.sin(c.phase) * c.wackeln * 6, c.y);
        stift.scale(Math.abs(Math.cos(c.phase)) * 0.85 + 0.15, 1);   // der Coin dreht sich um seine Achse
        stift.globalAlpha = alter > dauer - 800 ? Math.max(0, (dauer - alter) / 800) : 1;
        if (bild.complete && bild.naturalWidth) stift.drawImage(bild, -c.groesse / 2, -c.groesse / 2, c.groesse, c.groesse);
        else {
          stift.beginPath();
          stift.arc(0, 0, c.groesse / 2, 0, Math.PI * 2);
          stift.fillStyle = '#fbbf24';
          stift.fill();
          stift.strokeStyle = '#b45309';
          stift.lineWidth = 2;
          stift.stroke();
        }
        stift.restore();
      }
      if (sichtbar && alter < dauer) requestAnimationFrame(bildchen);
      else flaeche.remove();
    }
    requestAnimationFrame(bildchen);
  }

  /** Schneegestoeber: dichter Flockenfall von oben, vom Wind hin und her geweht (Kapitel/Heft abgeschlossen). */
  function schneegestoeber() {
    const { flaeche, stift, breite, hoehe } = leinwand();
    const anzahl = Math.min(260, Math.round(breite / 5));
    const flocken = [];
    for (let i = 0; i < anzahl; i += 1) {
      flocken.push({
        x: Math.random() * breite, y: -10 - Math.random() * hoehe * 0.8,
        vy: 1.2 + Math.random() * 2.2, phase: Math.random() * Math.PI * 2, dreh: 0.02 + Math.random() * 0.04,
        wehen: 0.6 + Math.random() * 1.6, groesse: 5 + Math.random() * 11, kristall: Math.random() < 0.35,
        winkel: Math.random() * Math.PI,
      });
    }
    const dauer = 5200;
    const start = performance.now();
    function bildchen(jetzt) {
      const alter = jetzt - start;
      stift.clearRect(0, 0, breite, hoehe);
      let sichtbar = 0;
      const boe = Math.sin(alter / 700) * 0.6;   // Windstoesse
      for (const f of flocken) {
        f.phase += f.dreh;
        f.x += Math.sin(f.phase) * f.wehen + boe;
        f.y += f.vy;
        if (f.y > hoehe + 20) continue;
        sichtbar += 1;
        stift.save();
        stift.translate(f.x, f.y);
        stift.rotate(f.winkel + f.phase);
        stift.globalAlpha = alter > dauer - 900 ? Math.max(0, (dauer - alter) / 900) : 0.95;
        stift.shadowColor = 'rgba(30, 64, 175, 0.5)';
        stift.shadowBlur = 3;
        if (f.kristall) flocke(stift, f.groesse / 2, '#e0f2fe');
        else {
          stift.fillStyle = '#ffffff';
          stift.beginPath();
          stift.arc(0, 0, f.groesse / 3, 0, Math.PI * 2);
          stift.fill();
        }
        stift.restore();
      }
      if (sichtbar && alter < dauer) requestAnimationFrame(bildchen);
      else flaeche.remove();
    }
    requestAnimationFrame(bildchen);
  }

  function konfetti(optionen = {}) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dazu = (document.body && document.body.dataset) || {};
    // Im Buch (data-weihnacht am body, Dezember oder Vorschau): Abschluss = Schneegestoeber, sonst Weihnachtsjubel
    if (optionen.abschluss && dazu.weihnacht) { schneegestoeber(); return; }
    const name = optionen.art || dazu.ovEffekt || (dazu.weihnacht ? 'weihnacht' : 'konfetti');
    if (name === 'coins') { coinRegen(optionen); return; }
    if (name === 'schnee') { schneegestoeber(); return; }
    const art = ARTEN[name] || ARTEN.konfetti;
    const { flaeche, stift, breite, hoehe } = leinwand();

    const { anzahl, punkte } = quellen(breite, hoehe, optionen.von, art);
    const teilchen = [];
    for (let i = 0; i < anzahl; i += 1) {
      const q = punkte[i % punkte.length];
      const winkel = q.winkel + (Math.random() - 0.5) * q.streuung;
      const tempo = q.tempo + Math.random() * q.tempo;
      const form = art.formen ? art.formen[Math.floor(Math.random() * art.formen.length)] : art.form;
      const farben = art.farben || FORMFARBEN[form];
      teilchen.push({
        form, x: q.x, y: q.y, verzug: q.verzug || 0,
        vx: Math.cos(winkel * Math.PI / 180) * tempo,
        vy: Math.sin(winkel * Math.PI / 180) * tempo,
        groesse: (5 + Math.random() * 6) * (art.groesse || 1),
        farbe: farben[Math.floor(Math.random() * farben.length)],
        drehung: art.ohneDrehung ? 0 : Math.random() * Math.PI,
        drall: art.ohneDrehung ? 0 : (Math.random() - 0.5) * 0.3,
      });
    }

    const dauer = optionen.von ? 2200 : (art.langsam ? 5000 : 3500);
    const start = performance.now();
    function bild(jetzt) {
      const alter = jetzt - start;
      stift.clearRect(0, 0, breite, hoehe);
      let sichtbar = 0;
      for (const t of teilchen) {
        if (alter < t.verzug) { sichtbar += 1; continue; }
        t.vy += art.schwerkraft;   // Schwerkraft (Seifenblasen steigen)
        t.vx *= art.langsam ? 0.99 : 0.995;
        if (art.langsam) t.vx += (Math.random() - 0.5) * 0.15;
        t.x += t.vx;
        t.y += t.vy;
        t.drehung += t.drall;
        if (t.y > hoehe + 40 || t.y < -80) continue;
        sichtbar += 1;
        stift.save();
        stift.translate(t.x, t.y);
        stift.rotate(t.drehung);
        stift.globalAlpha = Math.max(0, 1 - (alter - t.verzug) / dauer);
        stift.fillStyle = t.farbe;
        zeichne(stift, t, t.form);
        stift.restore();
      }
      if (sichtbar && alter < dauer) requestAnimationFrame(bild);
      else flaeche.remove();
    }
    requestAnimationFrame(bild);
  }

  window.OvKonfetti = konfetti;
}());

