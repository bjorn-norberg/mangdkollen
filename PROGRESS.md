# Mängdkollen – nuläge

Regler, filer och publicering står i `CLAUDE.md`. Uppdaterad 2026-12-22.

## Nuläge
- **v44 live** (v40 rättade kalkyler, v41 offlineläge, v42 registersök, länkar och 404-sida, v43 tillgänglighet, v44 design). v39 (56d6446) bekräftades fungera på iPhone.
- Mörkt tema är standard (`:root`), ljust via `:root[data-theme="light"]`. `syncTheme()` sätter `theme-color`.
- Topbar: helt solid, ingen blur. `apple-mobile-web-app-status-bar-style` = `black`.
- Standalone-tabbar: halvgenomskinlig med blur (användarens val).
- `.resultbar` (gul, flytande 12 px från kanterna) tonas in på plats.

## Öppet
- Kolla att toppen (logga, sökfält) är skarp i installerad app efter att den lagts till på hemskärmen på nytt.
- Manifestets `id` ska vara kvar som det är: byts det kan installerade appar räknas som en annan app.

## Översyn 2026-12-22
**Rättat och publicerat i v40:** fog- och silikonprodukter behåller namn, förpackning och tillägg (CON BODEN), densiteten läcker inte till allmän fog, egen tjocklek för fix (standard 4 mm), decimaler vid små mängder, minst 5 mm för LIP 215/228, sök hittar fog och silikon, sand och vatten för PlaneMix 80/100 cement, inga interna anteckningar, "Korrigerad"-märket borttaget, randen på resultatkortet på mobilen.

**Kvar, i föreslagen ordning:**
1. ~~Service worker~~ – klart i v41: 2,5 s tidsgräns, och varje version sparas som en komplett uppsättning.
2. ~~Registersök, döda länkar hos Sika/Casco, källknapp för återförsäljare, inaktuell text, `404.html`~~ – klart i v42.
3. ~~Tillgänglighet~~ – klart i v43: piltangenter och fokus i materialtyp, kort uppläsning av svaret, tydligare fokusram och fältkanter, fokus stannar i öppna vyer, mindre rörelse respekteras. Dessutom versionsmärke som hindrar blandade versioner i offlineläget.
4. Kontaktformulär: Turnstile, text om personuppgifter. Säkerhetshuvuden i `_headers`.
5. Design – klart i v44: starttjocklek som passar produkten (eget värde ändras aldrig, knapp "Räkna med X mm" vid fel), Yta och tjocklek bredvid varandra högre upp på mobilen, gul yta bara på resultatet, tydlig "Räkna"-knapp, jämnare avstånd och hopp. Kvar: eget typsnitt (Archivo, kräver nedladdad fil); tills dess används enhetens systemtypsnitt.
6. Räkneexempel som automatiska tester. Rensa oanvänd CSS.

## Idéer
- Inköpslista
- Baklängesräkning ("jag har X säckar")
- Mata in rumsmått
- Delbar länk
- Fällbara "Ändra produkt"-val
- Källinfo vid resultatet
