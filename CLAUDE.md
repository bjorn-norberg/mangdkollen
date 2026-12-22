# Mängdkollen

Statisk PWA som räknar ut hur mycket avjämningsmassa, fix, bruk, fog, silikon, betong och EPS-betong som behövs.
- Live: https://bygg.junestaden.se (Cloudflare Pages, autodeploy från GitHub `bjorn-norberg/mangdkollen`, gren `main`).
- Data: användarens Excel-produktregister.

**Läs `PROGRESS.md` för nuläge, öppna punkter och idéer.**

## Regler
- Svara alltid på svenska. Föreslå/bygg/testa lokalt → rapportera → fråga "Ska jag publicera?".
- Publicera aldrig utan att användaren sagt det.
- Repot är publikt och allt i det serveras på sajten: inga konto- eller personuppgifter i committade filer.
- Committa inte `.gitignore`- eller README-ändringar som någon annan gjort.
- Rör inte mappen/repot `Junestaden` (annan session).

## Filer
- `index.html`, `styles.css`, `app.js` (IIFE), `manifest.webmanifest`, `sw.js` (sidan: nätet först i högst 2,5 s; filer: sparad kopia per version. På `localhost` alltid nätet)
- `data.js` = `window.ATGANG_DATA`, genereras av `tools/build_data.py` + `tools/produkter_extra.py`
- Gitignorerat: `tools/`, `xlsx/`, `VERIFIERING.md`, `.claude/`, `INSTRUKTIONER.md` (konto-/domäninfo)
- Lokal förhandsvisning: `.claude/launch.json` → "mangdkollen" (`python -m http.server 8777`). Testa med mobil-preset.

## Publicering (bara när användaren säger "publicera")
1. Höj `const VERSION = 'atgang-vNN'` i `sw.js` och `?v=NN` på styles.css/data.js/app.js i `index.html`. Numren måste vara lika, annars fungerar inte offlineläget.
2. Committa bara berörda filer, `git push origin main`.
3. Verifiera live: sw.js-versionen och `?v=NN`.

## Safari 26 nedre verktygsrad
Safari färgar nedre raden efter ett fixed/sticky-element i mitten 4 px ovanför viewportens underkant, om elementet är ≥ 90 % brett, > 10 px högt, opacity ≥ 0.1 och synligt. Safari **minns** elementet så länge det har `visibility: visible`. Därför är `.resultbar` `visibility: hidden` när den är dold och tonas in på plats i stället för att glida. Reserv om det krånglar: smalare kort (left/right 7 %). Lokal modell: `.claude/rb-modell.js` (`window.rbModel.run(window)`).
