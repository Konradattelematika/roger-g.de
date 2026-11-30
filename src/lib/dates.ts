// Datums-Helfer für Termine und Hero. Alle Ausgaben werden ausdrücklich in
// Europe/Berlin berechnet – unabhängig von der Zeitzone des Build-Rechners
// (Coolify baut im Docker-Container in UTC, der Dev-Server auf dem VPS ebenso).
// Vorher formatierten Hero.astro und TourDates.astro mit `new Date(iso)` ohne
// timeZone; das ging nur gut, weil alle Shows abends stattfinden.
import type { TourDate } from '../data/tour';

export const BERLIN = 'Europe/Berlin';

/**
 * `new Date(iso)` mit Prüfung: ungültiges Datum oder Jahr außerhalb 2000–2099
 * (z. B. Tippfehler „0026-…") stoppt den Build, statt still Unsinn auszuliefern.
 */
export function parseIso(iso: string): Date {
  const d = new Date(iso);
  const year = d.getUTCFullYear();
  if (Number.isNaN(d.getTime()) || year < 2000 || year > 2099) {
    throw new Error(
      `Ungültiges Datum "${iso}" (erwartet ISO-8601 mit Offset, z. B. 2026-10-02T20:00:00+02:00, siehe src/data/tour.ts)`
    );
  }
  return d;
}

/** Kalendertag `YYYY-MM-DD` eines Zeitpunkts in Berlin (Datumsvergleiche als String). */
export function berlinDay(instant: Date | string, timeZone = BERLIN): string {
  const d = typeof instant === 'string' ? parseIso(instant) : instant;
  return d.toLocaleDateString('sv-SE', { timeZone });
}

/**
 * Uhrzeit des Vorverkaufsstarts (Berlin). System One liefert nur den Tag (tickets.onSaleDate);
 * hb management startet den VVK um 12 Uhr (Abgeblasen: „Presale startet am 27. November 2026
 * um 12 Uhr", hb-stage.info, 26.11.2026).
 */
export const PRESALE_TIME = '12:00';

export interface Presale {
  /** „27.11.2026" */
  date: string;
  /** „12 Uhr" */
  time: string;
  /** Startzeitpunkt als ISO mit Berliner Offset – für den Umschalter im Browser (TourDates) */
  at: string;
}

/**
 * Vorverkauf noch nicht gestartet → Startdatum/-zeit, sonst null. Wird zur Build-Zeit
 * ausgewertet; die Terminkarten schalten zusätzlich im Browser pünktlich um (TourDates.astro),
 * Hero/Laufband/Kopf beim nächsten Rebuild (Loop roger-g-rebuild deployt nach dem VVK-Start).
 */
export function presaleStart(
  show: Pick<TourDate, 'onSale'>,
  now: Date = BUILD_NOW,
  timeZone = BERLIN
): Presale | null {
  const day = show.onSale;
  if (!isCalendarDay(day)) return null;
  const at = `${day}T${PRESALE_TIME}:00${berlinOffset(new Date(`${day}T12:00:00Z`), timeZone)}`;
  if (now.getTime() >= Date.parse(at)) return null;
  const [y, m, d] = day.split('-');
  const [hh, mm] = PRESALE_TIME.split(':');
  return { date: `${d}.${m}.${y}`, time: `${Number(hh)}${mm === '00' ? '' : `:${mm}`} Uhr`, at };
}

/**
 * Fester Zeitpunkt für den ganzen Build. Alle Vorverkaufs-Entscheidungen einer Seite (Karten,
 * Hero, Laufband, Kopf) nutzen ihn – sonst kann ein Build genau um 12:00 Uhr für denselben Termin
 * erst „Vorverkauf läuft noch nicht" und eine Zeile später das Gegenteil berechnen (Review 30.11.2026).
 */
export const BUILD_NOW = readBuildNow();

/**
 * Build-Zeitpunkt; Tests können ihn über RG_BUILD_NOW (ISO) festlegen, damit fest datierte Testdaten
 * nicht mit der echten Uhr altern (tests/e2e). Im Browser gibt es kein process → echte Zeit.
 */
function readBuildNow(): Date {
  const raw = typeof process !== 'undefined' ? process.env?.RG_BUILD_NOW : undefined;
  const fixed = raw ? new Date(raw) : null;
  return fixed && !Number.isNaN(fixed.getTime()) ? fixed : new Date();
}

/** `YYYY-MM-DD`, das einen existierenden Kalendertag bezeichnet (kein 2027-02-30). */
export function isCalendarDay(day: string | undefined | null): day is string {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

/** Längstes Prüfintervall des Umschalters im Browser – auch Starts in Tagen/Wochen werden erreicht. */
export const PRESALE_RECHECK_MAX_MS = 60 * 60 * 1000;

/**
 * Wann soll der Browser den Vorverkaufsstart `atMs` erneut prüfen? `null` = Start erreicht, jetzt
 * umschalten. Sonst Millisekunden bis zur nächsten Prüfung: knapp nach dem Start, höchstens aber
 * PRESALE_RECHECK_MAX_MS (Timer driften in Hintergrund-Tabs, setTimeout kann keine Wochen).
 */
export function presaleRecheckDelay(atMs: number, nowMs: number): number | null {
  if (!Number.isFinite(atMs) || nowMs >= atMs) return null;
  return Math.min(atMs - nowMs + 500, PRESALE_RECHECK_MAX_MS);
}

export interface TicketState {
  /** mindestens ein kommender Termin ist jetzt kaufbar (Ticketlink, nicht ausverkauft/abgesagt, VVK läuft) */
  buyable: boolean;
  /** frühester noch nicht gestarteter Vorverkauf eines kaufbar werdenden Termins – nur wenn nichts kaufbar ist */
  presale: Presale | null;
  /**
   * Wird mit diesem Vorverkaufsstart ein Termin kaufbar (hat er einen Ticketlink)? Dann zeigen Hero,
   * Laufband und Kopf im offenen Tab ab dem Start die Kaufaufforderung (presale-flip.ts).
   */
  buyableAtPresale: boolean;
}

export function ticketState(dates: TourDate[], now: Date = BUILD_NOW, timeZone = BERLIN): TicketState {
  const open = dates.filter((d) => !d.cancelled && !d.soldOut && !isPast(d.date, now, timeZone));
  const buyable = open.some((d) => !!d.ticketUrl && !presaleStart(d, now, timeZone));
  if (buyable) return { buyable, presale: null, buyableAtPresale: false };
  const pending = open
    .map((d) => ({ d, p: presaleStart(d, now, timeZone) }))
    .filter((x): x is { d: TourDate; p: Presale } => x.p !== null)
    .sort((x, y) => Date.parse(x.p.at) - Date.parse(y.p.at));
  const first = pending[0]?.p ?? null;
  const buyableAtPresale = !!first && pending.some((x) => x.p.at === first.at && !!x.d.ticketUrl);
  return { buyable, presale: first, buyableAtPresale };
}

/**
 * Termine nach Kalenderjahr (Berlin) gruppieren, Reihenfolge bleibt erhalten
 * (Liste ist chronologisch). Für die Jahres-Zwischenüberschriften in TourDates (Wunsch hb, 30.11.2026).
 */
export function groupByYear<T extends Pick<TourDate, 'date'>>(
  dates: T[],
  timeZone = BERLIN
): { year: string; dates: T[] }[] {
  const groups: { year: string; dates: T[] }[] = [];
  for (const d of dates) {
    const year = berlinDay(d.date, timeZone).slice(0, 4);
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.dates.push(d);
    else groups.push({ year, dates: [d] });
  }
  return groups;
}

/** UTC-Offset von Europe/Berlin zu einem Zeitpunkt: `+01:00` (Winter) oder `+02:00` (Sommer). */
export function berlinOffset(instant: Date | string, timeZone = BERLIN): string {
  const d = typeof instant === 'string' ? parseIso(instant) : instant;
  const name =
    new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(d)
      .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  return name === 'GMT' ? '+00:00' : name.replace('GMT', '');
}

function dayTwoDigit(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('de-DE', { timeZone, day: '2-digit' }).format(d);
}

/** Monat kurz ohne Punkt, wie auf dem Plakat: „Sep", „Okt", „Mär" (CSS macht Versalien daraus). */
function monthShort(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('de-DE', { timeZone, month: 'short' }).format(d).replace('.', '');
}

/**
 * Terminkarte: `big` „11 Sep" (Bubble-Schrift), `meta` „Freitag 2026".
 * Wochentag und Jahr werden getrennt formatiert und dann zusammengesetzt –
 * `{ weekday, year }` in einem Intl-Aufruf liefert in de-DE „2026 Freitag".
 */
export function posterDate(iso: string, timeZone = BERLIN): { big: string; meta: string } {
  const d = parseIso(iso);
  const weekday = new Intl.DateTimeFormat('de-DE', { timeZone, weekday: 'long' }).format(d);
  const year = new Intl.DateTimeFormat('de-DE', { timeZone, year: 'numeric' }).format(d);
  return { big: `${dayTwoDigit(d, timeZone)} ${monthShort(d, timeZone)}`, meta: `${weekday} ${year}` };
}

/** Hero-Zeile „Nächste Show": „02. Okt · Leer". */
export function nextShowLabel(show: TourDate, timeZone = BERLIN): string {
  const d = parseIso(show.date);
  return `${dayTwoDigit(d, timeZone)}. ${monthShort(d, timeZone)} · ${show.city}`;
}

/**
 * Vorbei = der Berliner Kalendertag der Show liegt vor dem Berliner Kalendertag
 * von `now`. Am Showtag selbst gilt die Show bis Mitternacht als bevorstehend.
 * Wird zur BUILD-Zeit ausgewertet (statische Seite) – nach jeder Show also neu deployen.
 */
export function isPast(iso: string, now: Date = BUILD_NOW, timeZone = BERLIN): boolean {
  return berlinDay(iso, timeZone) < berlinDay(now, timeZone);
}

const byDate = (a: TourDate, b: TourDate) => parseIso(a.date).getTime() - parseIso(b.date).getTime();

/** Früheste noch nicht vergangene Show – unabhängig von der Reihenfolge in tour.ts. */
export function nextShow(dates: TourDate[], now: Date = BUILD_NOW, timeZone = BERLIN): TourDate | undefined {
  return dates.filter((d) => !isPast(d.date, now, timeZone)).sort(byDate)[0];
}

/**
 * Terminliste in zwei Gruppen, je chronologisch: `upcoming` (Ticket-Button oder
 * „Ausverkauft") kommt auf der Seite zuerst, `past` („Schon gespielt") darunter –
 * sonst müsste man mobil erst an allen gespielten Shows vorbeiscrollen.
 */
export function splitByPast(
  dates: TourDate[],
  now: Date = BUILD_NOW,
  timeZone = BERLIN
): { upcoming: TourDate[]; past: TourDate[] } {
  const sorted = [...dates].sort(byDate);
  return {
    upcoming: sorted.filter((d) => !isPast(d.date, now, timeZone)),
    past: sorted.filter((d) => isPast(d.date, now, timeZone)),
  };
}

/** Hat die Liste mindestens eine noch nicht gespielte Show? Nur dann rendert ihre Sektion (TourDates.astro). */
export function hasUpcoming(dates: TourDate[], now: Date = BUILD_NOW, timeZone = BERLIN): boolean {
  return dates.some((d) => !isPast(d.date, now, timeZone));
}

/**
 * Maschinenlesbares Datum einer Show für JSON-LD (`startDate`) und `<time datetime>`:
 * mit Uhrzeit – außer die Beginnzeit ist unbekannt (`timeUnknown`), dann nur der Kalendertag.
 * Eine nicht bestätigte Uhrzeit wird so nirgends als Tatsache veröffentlicht.
 */
export function machineDate(show: Pick<TourDate, 'date' | 'timeUnknown'>): string {
  return show.timeUnknown ? show.date.slice(0, 10) : show.date;
}
