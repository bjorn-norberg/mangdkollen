# Mängdkollen – nuläge

Regler, filer och publicering står i `CLAUDE.md`. Uppdaterad 2026-12-22.

## Nuläge
- **v49 live** (v40 rättade kalkyler, v41 offlineläge, v42 registersök, länkar och 404-sida, v43 tillgänglighet, v44 design, v45 typsnitt och säkerhetshuvuden, v46 räknetester, v47 rumsmått, v48 delbar länk, v49 självläkning vid publicering). v39 (56d6446) bekräftades fungera på iPhone.
- Mörkt tema är standard (`:root`), ljust via `:root[data-theme="light"]`. `syncTheme()` sätter `theme-color`.
- Topbar: helt solid, ingen blur. `apple-mobile-web-app-status-bar-style` = `black`.
- Standalone-tabbar: halvgenomskinlig med blur (användarens val).
- `.resultbar` (gul, flytande 12 px från kanterna) tonas in på plats.

## Öppet
- Användaren provar på iPhone: "Dela uträkningen" och ett testmeddelande från kontaktformuläret. Inget nytt bygge är beställt (2026-12-22).
- Kolla att toppen (logga, sökfält) är skarp i installerad app efter att den lagts till på hemskärmen på nytt.
- Manifestets `id` ska vara kvar som det är: byts det kan installerade appar räknas som en annan app.

## Översyn 2026-12-22
**Rättat och publicerat i v40:** fog- och silikonprodukter behåller namn, förpackning och tillägg (CON BODEN), densiteten läcker inte till allmän fog, egen tjocklek för fix (standard 4 mm), decimaler vid små mängder, minst 5 mm för LIP 215/228, sök hittar fog och silikon, sand och vatten för PlaneMix 80/100 cement, inga interna anteckningar, "Korrigerad"-märket borttaget, randen på resultatkortet på mobilen.

**Kvar, i föreslagen ordning:**
1. ~~Service worker~~ – klart i v41: 2,5 s tidsgräns, och varje version sparas som en komplett uppsättning.
2. ~~Registersök, döda länkar hos Sika/Casco, källknapp för återförsäljare, inaktuell text, `404.html`~~ – klart i v42.
3. ~~Tillgänglighet~~ – klart i v43: piltangenter och fokus i materialtyp, kort uppläsning av svaret, tydligare fokusram och fältkanter, fokus stannar i öppna vyer, mindre rörelse respekteras. Dessutom versionsmärke som hindrar blandade versioner i offlineläget.
4. Kontaktformulär och säkerhet – klart i v45: text om personuppgifter, maxlängd på fälten (Workern kapar meddelanden vid 3 000 tecken), `_headers` med CSP. Kvar: Turnstile (kräver nyckel för bygg.junestaden.se och ändring av `TURNSTILE_REQUIRED` i Workern, som ligger i VVS-Formelsamlings repo).
5. Design – klart i v44: starttjocklek som passar produkten (eget värde ändras aldrig, knapp "Räkna med X mm" vid fel), Yta och tjocklek bredvid varandra högre upp på mobilen, gul yta bara på resultatet, tydlig "Räkna"-knapp, jämnare avstånd och hopp. Typsnittet Archivo (`fonts/`, OFL) för rubriker och siffror är med i v45.
6. Automatiska räknetester (`tools/test.js`, bara lokalt) och rensad CSS – klart i v46. Service workern kan inte testas i den inbyggda webbläsaren på riktiga sajten (registreringen nekas där); Edge fungerar.

## Rumsmått – klart i v47
"Räkna från rumsmått" under Yta: längd × bredd för upp till 20 rum, summan blir ytan. Sparas i `calc.rooms`. Halvifyllt rum ger ett fel i stället för att hoppas över.

## Delbar länk – klart i v48
Knapp vid resultatet: delningsmenyn på telefon, kopiering på dator. Allt ligger i adressens #-del (`#p=A229&n=alfix-planemix-10&a=…`), format beskrivet vid `shareUrl` i app.js. Åtgångsradernas id (A001 …) får därför inte återanvändas för andra produkter, och byter en produkt namn slutar gamla länkar att fungera. Mottagarens egen uträkning skrivs inte över förrän hen ändrar något.

## Självläkning vid publicering – klart i v49
Cloudflare kan i någon minut blanda filer från två versioner, och webbläsaren sparar js/css i 4 timmar. Skriptet sist i `index.html` jämför därför versionerna (första raden i app.js, data.js och styles.css), hämtar om filerna och laddar om sidan högst fyra gånger. Ny kod i app.js ska ändå tåla den förra versionens `index.html`: element som inte finns där får inte ge fel.

## Idéer
- ~~Inköpslista~~ – användaren valde bort den 2026-12-22
- Baklängesräkning ("jag har X säckar")
- Fällbara "Ändra produkt"-val
- Källinfo vid resultatet
