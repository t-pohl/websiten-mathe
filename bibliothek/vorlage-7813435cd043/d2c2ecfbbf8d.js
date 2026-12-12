
// app.js – shared JS utilities

// CSRF-safe fetch helper (Flask doesn't use CSRF by default, but kept for future)
async function apiFetch(url, options = {}) {
  const defaults = {
    headers: { 'Content-Type': 'application/json' },
  };
  return fetch(url, Object.assign(defaults, options));
}

// Menue der Kopfzeile auf kleinen Bildschirmen ausklappen (CSS: .js .nav-links, .nav-offen)
document.documentElement.classList.add('js');
document.addEventListener('click', (e) => {
  const knopf = e.target.closest('.nav-toggle');
  if (!knopf) return;
  const offen = knopf.closest('.navbar').classList.toggle('nav-offen');
  knopf.setAttribute('aria-expanded', offen ? 'true' : 'false');
  knopf.textContent = offen ? '✕' : '☰';
});

// Login-Codes verdeckt (Lehreransicht, _login_code.html) und Code-Eingabe beim Anmelden: das Auge zeigt/verbirgt.
document.addEventListener('click', (e) => {
  const knopf = e.target.closest('.code-auge');
  if (!knopf) return;
  const zeigen = knopf.getAttribute('aria-pressed') !== 'true';
  const huelle = knopf.closest('.login-code-verdeckt, .code-eingabe');
  const feld = huelle && huelle.querySelector('input');
  if (feld) {
    feld.type = zeigen ? 'text' : 'password';
  } else if (huelle) {
    huelle.querySelector('.code-maske').hidden = zeigen;
    huelle.querySelector('.code-klar').hidden = !zeigen;
  }
  knopf.setAttribute('aria-pressed', zeigen ? 'true' : 'false');
  const text = zeigen ? 'Login-Code verbergen' : 'Login-Code zeigen';
  knopf.setAttribute('aria-label', text);
  knopf.title = text;
});

// Checkboxen und Radiobuttons lassen sich auch mit der Enter-Taste umschalten (nicht nur mit Leertaste) - Wunsch aus dem
// Schuelerfeedback. Nicht in Textfeldern/Formularfeldern, nicht mit Strg/Alt/Meta; Enter in einem Formular bleibt sonst unveraendert
// (die Checkbox hat den Fokus, dann schaltet Enter sie um statt das Formular abzusenden).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.isComposing) return;
  const feld = e.target;
  if (!feld || feld.tagName !== 'INPUT' || (feld.type !== 'checkbox' && feld.type !== 'radio') || feld.disabled) return;
  e.preventDefault();
  feld.click();
});


