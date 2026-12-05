# Roger G. – Try Out Tour Landingpage

## Projekt

Info- und Landingpage für die Try Out Tour von Roger G. (deutscher Comedy-Creator).
Ziel: Tourdaten kommunizieren, Tickets verkaufen, WOW-Effekt beim ersten Eindruck.
Kein Shop – reine Landingpage. Live seit 08.08.2026 unter https://roger-g.de (Coolify, Dockerfile → nginx).

> **Navigationskarte für Agenten** (Rolle jeder Datei, Termin-Datenfluss `tour.ts` → Hero/Karten/JSON-LD,
> Klaviyo-Beleg, Faktenlage Rechtstexte, Testen, Deploy, Wegweiser, Befunde): `docs/NAVIGATION.md` (27.09.2026).
> Achtung: „Nächste Show" und „Vorbei" werden zur Build-Zeit berechnet – nach jeder gespielten Show neu deployen.
> Tests: `npm test`. Kein Auto-Deploy: nach dem Push den Coolify-API-Trigger rufen (`docs/NAVIGATION.md` §9).

## Stack

- **Astro** (statisch, kein SSR nötig) + vanilla TS/JS
- **GSAP + ScrollTrigger** für Animationen, **Lenis** für Smooth Scroll
- Fonts self-hosted via @fontsource: **Titan One** (Bubble-Display) + **Poppins** 400/600/700 (Body & Sublines)
- Kein Tailwind – Design-Tokens liegen in `src/styles/global.css` als CSS Custom Properties

### Font-Wahl (Design-Angleichung, dokumentiert 2026-07-11)

Geprüft wurden die README-Kandidaten Baloo 2, Fredoka und Titan One gegen den
Plakattitel (fette, rundgezeichnete Bubble-Letter mit einheitlicher Strichstärke):

- **Titan One** ✅ – am nächsten am Plakat: sehr fette, runde Bubble-Formen,
  wirkt handgezeichnet-plakativ. Single Weight reicht für Headlines/Daten/Stempel.
- Baloo 2 / Fredoka – rund, aber deutlich "brotschriftiger", weniger Plakat-Punch.
- **Poppins** ✅ (statt Rubik) – fette geometrische Sans für die Sublines
  ("TRY OUT TOUR 26"-Stil, uppercase + Glow) und zugleich gut lesbarer Body.
  Anton/Rubik wurden komplett ersetzt, damit nur zwei Familien laden.

## Design-Richtung

MASSGEBLICH: die offiziellen Tourplakate in `design-reference/` (Analyse und
Arbeitsauftrag in der dortigen README). Kurzfassung: Pink/Mauve-Verlauf als
Rahmen, Signature-Pink (~#e890c0) für Headlines/CTAs in Bubble-Schrift, Weiß
mit rosa Neon-Glow für Sublines, Pastell-Plattenbau-Motiv, 90s-Hip-Hop-Vibe –
bunt und frech, NICHT dunkel.

ERLEDIGT (2026-07-11): Die alte Platzhalter-Palette (Bühnenschwarz/Amber/Stempelrot)
wurde durch die Plakat-Palette ersetzt – siehe Tokens in `src/styles/global.css`
(Signature-Pink `#e890c6`, Mauve/Plum-Verlauf, Weiß mit `--glow-pink`).

ERLEDIGT (2026-07-11, Dynamik-Pass): Hero mobil = Vollbild-Plakatmotiv
(textfreie Crops `public/img/motiv-*` via `scripts/crop-motiv.mjs`, nicht von
Hand ersetzen), Desktop = Split mit schwebendem Poster. "Ungetestet" ist jetzt
ein gefüllter Starburst-Sticker (`.burst`), dazu Marquee-Ticker (`Marquee.astro`),
SplitText-Buchstaben-Intro, Parallax & orchestrierte Scroll-Sequenzen in
`src/scripts/animations.ts`.

- Signature-Element: Hauptplakat-Motiv im Hero + Bubble-Typo
- Mobile-first: 390 px ist der primäre Viewport, Desktop ist die Erweiterung
- `prefers-reduced-motion` wird respektiert (bereits in `animations.js` angelegt)

## Arbeitsregeln

1. **Jede visuelle Änderung mit Playwright verifizieren** (MCP ist in `.mcp.json`
   konfiguriert und startet über `scripts/mcp-playwright.sh`):
   Screenshot bei 390 px UND 1440 px Breite, erst dann als fertig betrachten.
   Headless-Chromium braucht `source scripts/env.sh` (lokale Libs unter
   `~/chrome-libs`, ohne root). Schnellste Wege: `scripts/shot.mjs` (Viewport/
   Fullpage) und `scripts/scroll-shot.mjs` (scrollt zu Selektor, damit
   ScrollTrigger-Animationen gefeuert haben). Achtung: Fullpage-Shots ohne
   Scroll zeigen GSAP-Sektionen leer (Trigger nicht gefeuert) – für Sektionen
   scroll-shot oder shot.mjs mit `--reduced` nutzen.
2. Nach größeren Änderungen: `npx lighthouse http://localhost:4321 --view` –
   Ziel: Performance ≥ 95, SEO = 100, Accessibility ≥ 95.
3. Tourdaten kommen aus `src/data/tour.ts` UND (seit 17.11.2026) beim Build aus System One
   (`docs/SYSTEMONE.md`); Komponenten lesen sie über `getShows()` aus `src/data/shows.ts`.
   Von Hand werden Termine NUR in `src/data/tour.ts` gepflegt. Schema.org-Markup und
   UI werden daraus generiert – niemals Termine hart ins HTML schreiben.
4. Bilder: WebP/AVIF, `loading="lazy"` (außer Hero/LCP-Bild), immer width/height setzen.
5. Deutsch als Seitensprache (`lang="de"`), Copy locker/direkt im Roger-G.-Ton –
   aber Ticket-CTAs immer eindeutig ("Tickets für Rostock", nicht "Los geht's").

## Offene TODOs (Platzhalter im Code mit `TODO:` markiert)

- [x] Ticketlinks in `src/data/tour.ts` (09.08.2026, Commit 0f80373; die Uhrzeit
      20:00 der Try-Out-Shows ist weiterhin nur Annahme)
- [x] Design-Angleichung an Plakate durchführen (design-reference/README.md)
- [x] Plakatmotiv als Hero-Bild aufbereiten (WebP/AVIF 480/768/1080 → `public/img/`)
- [x] OG-Image erstellt (1200×630) → `public/og.jpg`
- [x] Finale Domain roger-g.de, `site` in `astro.config.mjs` gesetzt (11.07.2026), live seit 08.08.2026
- [x] Impressum/Datenschutz verlinkt und mit Angaben gefüllt (Commit d07aac0) – ABER: die
      Datenschutzerklärung stimmt seit dem Klaviyo-Einbau (08.08.2026) nicht mehr (Cookie,
      Tracking, Google Fonts über das Formular) und das Impressum ist in sich widersprüchlich
      → `docs/NAVIGATION.md` §5/§6, Entscheidung Konrad/Roger

## Deployment

Statischer Build (`npm run build` → `dist/`). Läuft als Coolify-App `roger-g.de`
(Dockerfile: node:22-alpine baut, nginx:alpine liefert aus; Domains roger-g.de + www).
Deploy-Trigger immer mit `&force=true` (sonst Docker-Cache → System One wird nicht neu gelesen). Ein Push auf `main` deployt nicht sofort, ABER der Skript-Loop `roger-g-rebuild` (seit 17.11.2026, `docs/SYSTEMONE.md`)
deployt stündlich bei System-One-Änderungen und einmal täglich – was auf `main` liegt, ist also spätestens am Folgetag live – Trigger und Ablauf in `docs/NAVIGATION.md` §9,
Einrichtung in `DEPLOY.md`. Weil „Nächste Show"/„Vorbei" beim Build entschieden werden,
nach jeder gespielten Show neu deployen.

## SEO (Stand 13.11.2026)

- Meta/Canonical/OG: `src/layouts/Layout.astro` (Canonical aus `Astro.site` = https://roger-g.de). Sitemap: `@astrojs/sitemap`
  (`astro.config.mjs`), alle 3 Seiten enthalten; neue Seiten landen automatisch drin. `public/robots.txt` verweist darauf.
- JSON-LD: `ComedyEvent` je Termin aus `src/data/tour.ts` in `src/components/TourDates.astro` (nur echte Termine).
- `nginx.conf` (Dockerfile kopiert sie): 301 `www.roger-g.de` → Apex, HSTS (ohne includeSubDomains), nosniff, X-Frame-Options.
  Neue `location`-Blöcke mit eigenem `add_header` müssen die Sicherheits-Header wiederholen.
- Bewusst ohne JSON-LD/mehr Text: Impressum/Datenschutz (Rechtstexte).

## Nur kommende Termine (seit 20.11.2026)

- Gespielte Shows werden nicht mehr angezeigt (Wunsch Management, Entscheidung Konrad) – weder als Karte noch im JSON-LD.
  `TourDates.astro` rendert nur `splitByPast().upcoming`; eine Liste ohne kommende Show rendert gar keine Sektion.
  Links auf Terminanker deshalb über `hasUpcoming()` (`src/lib/dates.ts`) wählen – siehe `Hero.astro`, `About.astro`.
- Die gespielten Termine bleiben in `src/data/tour.ts` (Städtezahl in Laufband/About, Archiv). `docs/NAVIGATION.md`
  beschreibt an einigen Stellen noch „Schon gespielt"/„Vorbei" – das gilt nicht mehr.
- Seit 26.11.2026 (Konrad: „Top-Thema ist die neue Tour, alles weitere rückt in den Hintergrund"): Hat Abgeblasen
  kommende Termine, rendert `index.astro` statt `Hero.astro` den `HeroAbg.astro` (Tour-Look, Foto-Sticker, Windrad,
  Schriftzug, Premiere-Zeile); Laufband wird weißes Abgeblasen-Tape, der Abschnittskopf `AbgeblasenHead` läuft `compact`
  (ohne Foto), der Try-Out-Abschnitt heißt „Try Out Tour". Schriftzug/Windrad: `AbgWordmark.astro`/`AbgPinwheel.astro`.
  Foto und Schriftzug bleiben vorläufig, bis die finalen Grafiken da sind (angefragt bei Celler).

## Abgeblasen (neue Tour, Stand 18.11.2026)

- Eigener Abschnitt `#abgeblasen` direkt unter dem Laufband (`TourDates` mit `theme="abg"`, Kopf `AbgeblasenHead.astro`).
  Termine kommen aus System One (Programmname enthält „Abgeblasen“); der Abschnitt erscheint erst mit dem ersten Termin
  (Gating in `index.astro`), dann schalten Hero-CTA, Laufband und Seitentitel mit um. Vorschau: `docs/SYSTEMONE.md`
  („Vorschau mit Testdaten“, `SYSTEMONE_FIXTURE`).
- Look (Himmelblau #2da3e8, Regenbogenverlauf, weiße Sticker-Karten, Windrad) gilt nur innerhalb `.dates-section--abg`.
- Assets sind vorläufig: Foto per `scripts/abg-motiv.mjs` (Management-Grafik), Schriftzug-SVG aus der freien Schrift „Anybody“.
  Finale Grafiken/Schriftzug vom Management stehen aus.
- Ausgelieferter Code heißt bewusst neutral `abg…` (Klassen, Dateinamen, Selektoren) – der Tourname ist bis zum Vorverkaufsstart vertraulich.
- Das Repo ist ÖFFENTLICH → nichts zu Abgeblasen pushen, bevor Konrad es freigibt.
- Favicon: Seit 5f48d2e zeigt die Seite das Windrad-Favicon (favicon-abg.*, Umschaltung in Layout.astro mit derselben Bedingung wie der Hero). /favicon.ico ist noch das alte „RG“.
- Vorverkauf: `tickets.onSaleDate` aus System One → `onSale` (TourDate). Vor dem Start (Tag + `PRESALE_TIME` 12:00,
  `src/lib/dates.ts`) zeigt die Karte „Vorverkauf ab TT.MM.JJJJ, 12 Uhr"; der Ticket-Button liegt `hidden` bereit und ein
  Inline-Skript in `TourDates.astro` blendet ihn pünktlich ein. Hero/Laufband/Kopf schalten mit dem Build um, den der Loop
  `roger-g-rebuild` nach 12 Uhr am VVK-Tag einmal auslöst (Grund „Vorverkaufsstart", State `presale-<Tag>`).

## hb-Feedback (27.11.2026)

- Keine laufenden Nummern mehr in den Terminkarten. Kontakt-Block `#kontakt` (`Contact.astro`) + Footer-Link verweisen
  auf Rogers Team, aufgeteilt nach Zuständigkeit (`CONTACT_TEAMS` in `src/data/contact.ts`): hb management (Management & Presse) und hb stage (Booking & Tourneeleitung), Wortlaut + Tel. von Chris –
  je Formular, Mail, Telefon; kein eigenes Formular.
- Meta-Description bei aktiver neuer Tour aus den Daten (`abgDescription()` in `index.astro`), nur Abgeblasen.
- Klaviyo lädt NUR nach Einwilligung (Zwei-Klick „Anmeldeformular laden" in `Signup.astro`, `window.rgLoadKlaviyo` in
  `Layout.astro`, Zustimmung in localStorage `rg-klaviyo`, Widerruf-Button auf `/datenschutz/`). Ohne Klick: keine
  Drittanbieter-Requests, keine Cookies (live geprüft). Nie wieder klaviyo.js direkt in den Head hängen.
- Datenschutzerklärung neu (Stand 27.11.2026, beschreibt die echte Verarbeitung). Impressum (27.11.2026): Gregor Kurtz (Künstlername Roger G), Einzelunternehmer, E-Mail + Kontaktformular auf g-maltes.de
  als zweiter Kontaktweg (§ 5 DDG). Steuernummer bleibt (Wunsch: wie g-maltes.de).
- Jahres-Zwischenüberschriften (30.11.2026, Wunsch hb): `groupByYear` in `src/lib/dates.ts`, nur bei Listen über mehrere Jahre (`.dates-year`, IDs `<sektion>-<jahr>`). Karten animieren per `ScrollTrigger.batch` beim Reinscrollen.
- Review-Fixes (30.11.2026): VVK-Umschalter als Modul `src/scripts/presale-flip.ts` (prüft bis zum Start mind. stündlich +
  bei Tab-Rückkehr, `presaleRecheckDelay`); fester `BUILD_NOW` für alle VVK-Entscheidungen; Kaufaufforderungen in
  Hero/Laufband/Kopf nur bei wirklich kaufbarem Termin (`ticketState`); Karten-Animation nur über opacity (Links bleiben
  per Tab erreichbar); Klaviyo-Widerruf lädt andere Tabs per `storage`-Event neu. Browser-Tests: `npm run test:e2e`
  (baut mit `tests/fixtures/systemone-presale.json` nach `dist-e2e/`, Chromium via `source scripts/env.sh`).
- Review-Fixes II (30.11.2026): Hero/Laufband/Kopf rendern vor dem VVK-Start beide Texte (`data-presale-pending` /
  `data-presale-open`, Wert = Start-ISO), `presale-flip.ts` tauscht sie zusammen mit den Karten. `isCalendarDay` verwirft
  unmögliche VVK-Tage. `BUILD_NOW` (per `RG_BUILD_NOW` fixierbar, für e2e) ist Default-„jetzt“ aller Datumsfunktionen.
  www.roger-g.de leitet per 301 auf den Apex (nur ein Origin für Local Storage) – abgesichert in `tests/nginx.test.mts`.


## Ticketlinks automatisch nachtragen (seit 05.12.2026)

- `npm run tickets:missing [-- --json]` (`scripts/missing-ticketlinks.mts`) listet kommende, kaufbare Shows ohne Ticketlink
  (tour.ts + System One live; ausverkauft/abgesagt/VVK noch nicht gestartet zählen nicht).
- Shows nur aus tour.ts bekommen den Link direkt im Eintrag. Für System-One-Shows ohne Link gibt es `ticketLinkFallbacks`
  am Ende von `src/data/tour.ts`. Rangfolge: Link aus System One > tour.ts > Nachtrag (`applyTicketFallbacks` in
  `src/lib/systemone.ts`, läuft NACH dem Merge). Nachträge hängen an der System-One-Show-ID (`systemOneId`, nennt
  `tickets:missing -- --json`) und greifen nur bei gleichem Tag, gleicher Stadt und Spielstätte: neue/ersetzte,
  verlegte, umgezogene oder abgesagte Shows bekommen ihn nicht; das und überflüssige Einträge meldet der Build-Log
  mit `[ticketlinks]`. Die Zuordnung Karte → System-One-Datensatz merkt sich der Merge in `shows.meta`
  (`ShowMetaMap`, nicht im Seitenmodell) – `tickets:missing` liest ID/Herkunft/Status daraus, nie über Ort/Zeit.
- Skript-Loop `roger-ticketlinks` (`~/claude-cloud/loops/roger-ticketlinks/`, täglich 05:25 UTC): reiht nur bei fehlenden
  Links einen Sonnet-Job ein (`job-prompt.md`). Der recherchiert (Erstverkauf, nie Zweitmarkt), trägt ein, pusht und
  deployt (`deploy.sh`, force=true) – Freigabe Konrad 05.12.2026. Je Show Wiederholung nach 3/6/12/14 Tagen
  (`state/attempts.json`), Rückfrage an Konrad ab dem 3. erfolglosen Versuch.
- Ausverkauft-Status (seit 05.12.2026, nach Berlin: Kaufbutton trotz „nicht verfügbar" bei Eventim):
  `npm run tickets:missing -- --availability [--json]` listet kaufbar geführte Shows, deren Status nur von Hand gepflegt
  wird (der zugeordnete System-One-Datensatz nennt den Verkaufsstatus nicht ausdrücklich, `soldOutKnown`; alle Programme
  inkl. `shows.other`; erst ab Vorverkaufsbeginn). Der Loop lässt sie alle 3 Tage im selben Sonnet-Job prüfen (Aufgabe B):
  `soldOut: true` nur mit klarem Beleg (Schoneberg, Spielstätte, Veranstalter). Eventim/Ticketmaster sind von hier nicht
  lesbar (403, WebFetch läuft ins Timeout) – dort Gesehenes bitte direkt melden.
- Bewährter Weg trotz Eventim-403: berlin.de/tickets → `<Show-Seite>/ticketshop/` leitet auf das Eventim-Event weiter.
