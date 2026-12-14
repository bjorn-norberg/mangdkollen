# Mängdkollen – läge och överlämning

Läs detta först i en ny session. Uppdaterad 2026-12-14.

## Vad det är
Statisk PWA som räknar ut hur mycket avjämningsmassa, fix, bruk, fog, silikon, betong och EPS-betong som behövs.
- Live: https://bygg.junestaden.se (Cloudflare Pages, autodeploy från GitHub `bjorn-norberg/mangdkollen`, gren `main`).
- Data: användarens Excel-produktregister (15 märken, 326 produkter, 204 med kalkylator).

## Filer
- `index.html`, `styles.css`, `app.js` (IIFE), `manifest.webmanifest`, `sw.js`
- `data.js` = `window.ATGANG_DATA`, genereras av `tools/build_data.py` + `tools/produkter_extra.py`
- Gitignorerat: `tools/`, `xlsx/`, `VERIFIERING.md`, `.claude/`, `INSTRUKTIONER.md` (konto-/domäninfo)
- Lokal förhandsvisning: `.claude/launch.json` → "mangdkollen" (`python -m http.server 8777`)

## Publicering (bara när användaren säger "publicera")
1. Höj `const VERSION = 'atgang-vNN'` i `sw.js` och `?v=NN` på styles.css/data.js/app.js i `index.html`.
2. Committa bara berörda filer, `git push origin main`.
3. Verifiera live: sw.js-versionen och `?v=NN`.

## Regler
- Svara alltid på svenska. Föreslå/bygg/testa lokalt → rapportera → fråga "Ska jag publicera?".
- Repot är publikt: inga konto- eller personuppgifter i committade filer.
- Committa inte `.gitignore`- eller README-ändringar som någon annan gjort.
- Rör inte mappen/repot `Junestaden` (annan session).

## Nuläge
- **v39 live** (commit 56d6446) – användaren bekräftade att det fungerar på iPhone.
- Mörkt tema är standard (`:root`), ljust via `:root[data-theme="light"]`. `syncTheme()` sätter `theme-color`.
- Topbar: helt solid, ingen blur. `apple-mobile-web-app-status-bar-style` = `black`.
- Standalone-tabbar: halvgenomskinlig med blur (användarens val).
- `.resultbar` (gul, flytande 12 px från kanterna) **tonas in på plats** (opacity + translateY 4px + visibility). Ingen glidanimation.

## Safari 26 nedre verktygsrad – viktigt
Safari färgar nedre raden efter ett fixed/sticky-element i mitten 4 px ovanför viewportens underkant, om elementet är ≥ 90 % brett, > 10 px högt, opacity ≥ 0.1 och synligt. Safari **minns** elementet så länge det har `visibility: visible`. Därför måste resultatraden vara `visibility: hidden` när den är dold och får inte glida förbi den punkten. Reserv om det krånglar: smalare kort (left/right 7 %).
Lokal modell: `.claude/rb-modell.js` (`window.rbModel.run(window)`).

## Öppet
- Kolla att toppen (logga, sökfält) är skarp i installerad app efter att den lagts till på hemskärmen på nytt.
- Se över `id` i `manifest.webmanifest` (`"/mangdkollen/"`).
- Idéer: inköpslista, baklängesräkning ("jag har X säckar"), mata in rumsmått, delbar länk, fällbara "Ändra produkt"-val, källinfo vid resultatet.
