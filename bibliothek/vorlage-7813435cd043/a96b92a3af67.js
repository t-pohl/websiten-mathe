
/* Meldungen und Rueckfragen direkt auf der Seite statt alert()/confirm().
 *
 * Browser-Dialoge beenden den Vollbildmodus (iPad) oder lassen das Bild im Vollbild einfrieren (Desktop). Deshalb:
 *   Hinweis.zeigen(anker, text, art)          kurze Meldung direkt unter dem Anker (art: 'fehler' | 'info')
 *   Hinweis.fragen(anker, text, ja, optionen)  Rueckfrage mit [Ja] [Abbrechen] unter dem Anker; ja() nur bei Ja
 * Ohne Anker (oder wenn er nicht sichtbar ist) erscheint die Box unten in der Seite - im Element-Vollbild (Editor)
 * innerhalb des Vollbild-Elements, sonst sieht man sie dort nicht. Bedienbar per Antippen und Tastatur (Esc = Abbrechen).
 */
(function () {
  'use strict';
  const STIL = `
.hd-box { flex-basis: 100%; margin: .45rem 0; padding: .55rem .75rem; border-radius: 8px; font-size: 1rem; line-height: 1.4;
  background: #fff7ed; border: 2px solid #f97316; color: #0f172a; box-shadow: 0 4px 14px rgba(15, 23, 42, .12); }
.hd-box.hd-info { background: #eff6ff; border-color: #3b82f6; }
.hd-box p { margin: 0 0 .45rem; }
.hd-box p:last-child { margin-bottom: 0; }
.hd-knoepfe { display: flex; flex-wrap: wrap; gap: .5rem; }
.hd-knoepfe button { min-height: 40px; }
.hd-schwebend { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 2000;
  width: min(460px, calc(100vw - 24px)); }`;

  function stil() {
    if (document.getElementById('hd-stil')) return;
    const s = document.createElement('style');
    s.id = 'hd-stil';
    s.textContent = STIL;
    document.head.appendChild(s);
  }

  function sichtbar(el) {
    return el && el.isConnected && el !== document.body && el.getClientRects().length > 0;
  }

  function anbringen(box, anker) {
    if (!sichtbar(anker)) {
      const ort = document.activeElement;
      anker = sichtbar(ort) && ort.tagName !== 'BODY' ? ort : null;
    }
    // Vorige Box an diesem Anker ersetzen, damit nichts stapelt
    if (anker && anker.nextElementSibling && anker.nextElementSibling.classList.contains('hd-box')) {
      anker.nextElementSibling.remove();
    }
    if (anker) {
      anker.insertAdjacentElement('afterend', box);
    } else {
      box.classList.add('hd-schwebend');
      (document.fullscreenElement || document.body).appendChild(box);
    }
  }

  function knopf(text, klasse, aktion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-sm ' + klasse;
    b.textContent = text;
    b.addEventListener('click', aktion);
    return b;
  }

  function zeigen(anker, text, art) {
    stil();
    const box = document.createElement('div');
    box.className = 'hd-box' + (art === 'info' ? ' hd-info' : '');
    box.setAttribute('role', art === 'info' ? 'status' : 'alert');
    const p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
    anbringen(box, anker);
    setTimeout(() => box.remove(), 8000);
    return box;
  }

  function fragen(anker, text, ja, optionen) {
    stil();
    const opt = optionen || {};
    const box = document.createElement('div');
    box.className = 'hd-box';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-label', text);
    const p = document.createElement('p');
    p.textContent = text;
    const leiste = document.createElement('div');
    leiste.className = 'hd-knoepfe';
    const zu = () => { box.remove(); if (anker && anker.focus && sichtbar(anker)) anker.focus({preventScroll: true}); };
    const jaKnopf = knopf(opt.ja || 'Ja', 'btn-primary', () => { box.remove(); ja(); });
    leiste.append(jaKnopf, knopf(opt.nein || 'Abbrechen', 'btn-secondary', zu));
    box.append(p, leiste);
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); zu(); } });
    anbringen(box, anker);
    jaKnopf.focus({preventScroll: true});
    return box;
  }

  window.Hinweis = {zeigen, fragen};
}());

