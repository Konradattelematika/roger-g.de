// Kommende Shows ohne Ticketlink auflisten (Grundlage für den Loop roger-ticketlinks).
//
//   npm run tickets:missing            → lesbare Liste
//   npm run tickets:missing -- --json  → JSON-Array (für ~/claude-cloud/loops/roger-ticketlinks/run.sh)
//   npm run tickets:missing -- --availability [--json]
//        → stattdessen die kommenden, als kaufbar geführten Shows MIT Link, deren Ausverkauft-Status niemand
//          automatisch liefert (nur tour.ts, kein Gegenstück in System One) – der Loop lässt sie regelmäßig prüfen.
//
// Lädt die Termine genau wie der Build (tour.ts + System One live, loadShows) – SYSTEMONE_OFFLINE=1 bzw.
// SYSTEMONE_FIXTURE wirken also auch hier. Gezählt wird eine Show, wenn sie noch nicht vorbei, nicht
// abgesagt und nicht ausverkauft ist, keinen ticketUrl hat und ihr Vorverkauf (onSale) schon begonnen hat
// bzw. keiner bekannt ist. `source` sagt, wo der Link hingehört:
//   tour.ts   → ticketUrl direkt im Eintrag in src/data/tour.ts setzen
//   systemone → Eintrag in ticketLinkFallbacks (src/data/tour.ts) mit der hier genannten systemOneId anlegen
import { loadShows } from '../src/data/shows.ts';
import { abgeblasenDates, soFreundeDates, tourDates } from '../src/data/tour.ts';
import type { TourDate } from '../src/data/tour.ts';
import { BUILD_NOW, berlinDay, isPast } from '../src/lib/dates.ts';
import { sameShow, sameVenue } from '../src/lib/systemone.ts';
import type { ApiTourDate } from '../src/lib/systemone.ts';

export interface MissingTicketLink {
  list: string;
  day: string;
  date: string;
  city: string;
  venue: string;
  street?: string;
  postalCode?: string;
  timeUnknown?: boolean;
  onSale?: string;
  source: 'tour.ts' | 'systemone';
  /** Nur bei source systemone: ID der Show in System One (für ticketLinkFallbacks) */
  systemOneId?: number;
}

export function findMissing(
  lists: Array<{ list: string; dates: TourDate[]; local: TourDate[] }>,
  now: Date = BUILD_NOW,
  systemOne: ApiTourDate[] = []
): MissingTicketLink[] {
  const today = berlinDay(now);
  const out: MissingTicketLink[] = [];
  for (const { list, dates, local } of lists) {
    for (const d of dates) {
      if (d.ticketUrl || d.cancelled || d.soldOut || isPast(d.date, now)) continue;
      if (d.onSale && d.onSale > today) continue; // VVK noch nicht gestartet – Link kommt meist mit System One
      const fromTour = local.some((l) => sameShow(l, d));
      // Die zusammengeführte Karte trägt keine ID mehr – Gegenstück in System One über Tag, Stadt,
      // Spielstätte und Beginn suchen; nur ein eindeutiger Treffer wird genannt.
      const ids = fromTour
        ? []
        : systemOne
            .filter((a) => !a.ticketUrl && sameShow(a, d) && sameVenue(a, d) && a.date === d.date)
            .map((a) => a.systemOneId);
      out.push({
        list,
        day: d.date.slice(0, 10),
        date: d.date,
        city: d.city,
        venue: d.venue,
        ...(d.street ? { street: d.street } : {}),
        ...(d.postalCode ? { postalCode: d.postalCode } : {}),
        ...(d.timeUnknown ? { timeUnknown: true } : {}),
        ...(d.onSale ? { onSale: d.onSale } : {}),
        source: fromTour ? 'tour.ts' : 'systemone',
        ...(ids.length === 1 ? { systemOneId: ids[0] } : {}),
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface AvailabilityCheck {
  list: string;
  day: string;
  date: string;
  city: string;
  venue: string;
  ticketUrl: string;
}

/**
 * Shows, die als kaufbar angezeigt werden, deren Ausverkauft-Status aber nur von Hand gepflegt wird:
 * kommend, nicht abgesagt, nicht ausverkauft, mit Ticketlink – und ohne System-One-Datensatz, der den
 * Verkaufsstatus AUSDRÜCKLICH nennt (`soldOutKnown`, auch `false`). Nennt System One keinen Status, gilt laut
 * Merge-Regel weiter der Stand aus tour.ts – solche Shows werden also auch geprüft.
 */
export function findAvailabilityChecks(
  lists: Array<{ list: string; dates: TourDate[] }>,
  systemOne: ApiTourDate[],
  now: Date = BUILD_NOW
): AvailabilityCheck[] {
  const out: AvailabilityCheck[] = [];
  for (const { list, dates } of lists) {
    for (const d of dates) {
      if (!d.ticketUrl || d.cancelled || d.soldOut || isPast(d.date, now)) continue;
      // Der zur Karte zusammengeführte Datensatz: gleicher Tag + Stadt und dieselbe Beginnzeit oder Spielstätte
      const feedStatus = systemOne.some(
        (a) => a.soldOutKnown && sameShow(a, d) && (a.date === d.date || sameVenue(a, d))
      );
      if (feedStatus) continue;
      out.push({ list, day: d.date.slice(0, 10), date: d.date, city: d.city, venue: d.venue, ticketUrl: d.ticketUrl });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const json = process.argv.includes('--json');
  // Build-Log-Zeilen von loadShows nach stderr, damit stdout reines JSON bleibt
  const shows = await loadShows({ log: (m) => console.error(m), warn: (m) => console.error(m) });
  if (process.argv.includes('--availability')) {
    const checks = findAvailabilityChecks(
      [
        { list: 'Try Out', dates: shows.tryout },
        { list: 'So Freunde!', dates: shows.soFreunde },
        { list: 'Abgeblasen', dates: shows.abgeblasen },
      ],
      shows.systemOne
    );
    if (json) console.log(JSON.stringify(checks, null, 2));
    else for (const c of checks) console.log(`${c.day}  ${c.city} – ${c.venue}  [${c.list}]  ${c.ticketUrl}`);
    process.exit(0);
  }
  const missing = findMissing([
    { list: 'Try Out', dates: shows.tryout, local: tourDates },
    { list: 'So Freunde!', dates: shows.soFreunde, local: soFreundeDates },
    { list: 'Abgeblasen', dates: shows.abgeblasen, local: abgeblasenDates },
    ...shows.other.map((o) => ({ list: o.production, dates: o.dates, local: [] })),
  ], BUILD_NOW, shows.systemOne);
  if (json) {
    console.log(JSON.stringify(missing, null, 2));
  } else if (missing.length === 0) {
    console.log('Alle kommenden Shows haben einen Ticketlink (oder sind ausverkauft/abgesagt).');
  } else {
    for (const m of missing) console.log(`${m.day}  ${m.city} – ${m.venue}  [${m.list}, ${m.source}]`);
  }
}
