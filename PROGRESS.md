# Mängdkollen – nuläge

Regler, filer och publicering står i `CLAUDE.md`. Uppdaterad 2026-12-14.

## Nuläge
- **v39 live** (commit 56d6446) – bekräftat fungerande på iPhone.
- Mörkt tema är standard (`:root`), ljust via `:root[data-theme="light"]`. `syncTheme()` sätter `theme-color`.
- Topbar: helt solid, ingen blur. `apple-mobile-web-app-status-bar-style` = `black`.
- Standalone-tabbar: halvgenomskinlig med blur (användarens val).
- `.resultbar` (gul, flytande 12 px från kanterna) tonas in på plats.

## Öppet
- Kolla att toppen (logga, sökfält) är skarp i installerad app efter att den lagts till på hemskärmen på nytt.
- Se över `id` i `manifest.webmanifest` (`"/mangdkollen/"`).

## Idéer
- Inköpslista
- Baklängesräkning ("jag har X säckar")
- Mata in rumsmått
- Delbar länk
- Fällbara "Ändra produkt"-val
- Källinfo vid resultatet
