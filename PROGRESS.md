# Mängdkollen – nuläge

Regler, filer och publicering står i `CLAUDE.md`. Uppdaterad 2026-12-22.

## Nuläge
- **v41 live** (rättade kalkyler i v40, nytt offlineläge i v41). v39 (56d6446) bekräftades fungera på iPhone.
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
2. Registersöket (accenter, flera ord), 404-länkar hos Sika/Casco (3 produkter), källknappens text för återförsäljare, inaktuell text om gråmarkerade val, `404.html`.
3. Tillgänglighet: fokus och piltangenter i materialtyp, uppläsning av resultatet, fokusram i ljust tema.
4. Kontaktformulär: Turnstile, text om personuppgifter. Säkerhetshuvuden i `_headers`.
5. Design: typsnitt som laddas på riktigt, Yta-fältet högre upp på mobilen, mindre gult, tydligare "Räkna"-knapp, avstånd.
6. Räkneexempel som automatiska tester. Rensa oanvänd CSS.

## Idéer
- Inköpslista
- Baklängesräkning ("jag har X säckar")
- Mata in rumsmått
- Delbar länk
- Fällbara "Ändra produkt"-val
- Källinfo vid resultatet
