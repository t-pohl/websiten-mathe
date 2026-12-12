# Mathematik im Unterricht

Tafelbilder und Simulationen aus dem Unterricht, veröffentlicht über GitHub Pages: **https://t-pohl.github.io/websiten-mathe/**

Startseite → Klasse → Reihe → Seite. Jede Seite liegt unter `<klasse>/<reihe>/<id>/index.html`.

> Diese Datei, die Übersichten (`index.html`), `manifest.webmanifest`, `offline.json`, `gemeinsam.json` sowie `sw.js`, `offline.js` und
> `stil.css` erzeugt bzw. kopiert `websiten bauen` – **nie von Hand ändern**. Von Hand gepflegt werden nur
> `site.json`, `katalog.json` (über `websiten eintragen`), `images/` und die Seiten selbst.

## Pflege

Das Werkzeug liegt im Repo `schule` unter `websiten/` (Befehl `websiten`, eingerichtet von `websiten/setup.sh`).
Dort liegen auch die gemeinsamen Dateien aller Sites (`websiten/gemeinsam/`): Offline-Modus und Aussehen sind
für alle Fächer dieselben und können nicht auseinanderlaufen (`websiten pruefen` meldet jede Abweichung).

```bash
websiten vorschlag PFAD/ZUR/DATEI.html     # Site, Klasse, Reihe, Titel aus dem Pfad ableiten
websiten --site mathe eintragen --klasse K --reihe R --id ID --titel "..." [--datei X.html] ...
websiten --site mathe veroeffentlichen -m "..." --warte-auf "Merkmal" --url K/R/ID/
```

Tafelbilder werden mit `tafelbild bau X.tafel.json --oeffentlich -o <klasse>/<reihe>/<id>/index.html`
direkt hierher gebaut (ohne Lehrer-Notizen). Große Teile eigener Folien (z. B. Python mit Pyodide) legt `tafelbild`
dabei einmal nach `bibliothek/<name>-<hash>/`; alle Seiten mit derselben Bibliothek teilen sie. `websiten bauen`
nimmt nur Bibliotheken in `offline.json` auf, auf die eine Seite verweist, und entfernt die übrigen.

## Offline-Modus (iPad ohne verlässliches WLAN)

Alle Seiten werden auf dem Gerät gespeichert und starten danach immer sofort aus dem Speicher, auch ohne Internet.

- `sw.js` speichert alles aus `offline.json`, prüft SHA-256 und lädt später nur Geändertes nach. Ist eine geöffnete
  Seite inzwischen neuer, erscheint „Neue Version · Neu laden“ (die Folie bleibt erhalten).
- `offline.js` steht in jeder Seite: „✓ offline“ an den Kacheln, Statuszeile auf den Übersichten,
  in der App in Tafelbildern ein ⌂-Knopf links vor den Reitern (3 s gedrückt halten) zurück zur Übersicht;
  Simulationen für SuS haben keinen.
- Jede Site hat ihren eigenen Speicher (Name aus der Adresse), obwohl alle Sites auf `t-pohl.github.io` liegen.

**Einrichtung (einmal pro iPad):** Startseite in Safari öffnen → Teilen → Zum Home-Bildschirm → „Als Web-App öffnen“
→ Hinzufügen. Dann die App „Mathematik“ einmal mit Internet öffnen, bis „✓ Offline bereit“ erscheint.
**Vor der Stunde:** die App kurz mit Internet öffnen; geänderte Seiten werden nachgeladen („Stand …“ prüfen).

Grenzen unter iOS: Ein Symbol auf dem Home-Bildschirm lässt sich nicht automatisch anlegen. Safari und die App
speichern getrennt; offline zählt nur, was die App gespeichert hat. Eingebettete YouTube-Videos brauchen Internet,
Videos in der Datei (`data:`) laufen offline.

## Grenzen

GitHub empfiehlt höchstens 1 GB pro Repo und lehnt Dateien ab 100 MB ab. `websiten pruefen`
warnt ab 25 MB pro Datei und ab 500 MB Repo-Größe.

## Lizenzen

- Tafelbilder enthalten Darstellung und Simulationen des Interaktiven Lehrbuchs (informatik-buch.info).
