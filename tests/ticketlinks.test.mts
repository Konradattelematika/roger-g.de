// Tests für scripts/missing-ticketlinks.mts (Grundlage des Loops roger-ticketlinks).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allLists, findAvailabilityChecks, findMissing } from '../scripts/missing-ticketlinks.mts';
import { buildShows } from '../src/data/shows.ts';
import { mapResponse, mergeDates } from '../src/lib/systemone.ts';
import type { ShowMetaMap, SystemOneShow } from '../src/lib/systemone.ts';
import type { TourDate } from '../src/data/tour.ts';

const now = new Date('2027-01-10T12:00:00+01:00');
const d = (over: Partial<TourDate> & { date: string; city: string }): TourDate => ({ venue: 'Halle', ...over });
const local = (dates: TourDate[]): ShowMetaMap => new Map(dates.map((x) => [x, { local: true }]));

function raw(id: number, day: string, city: string, production: string, tickets: SystemOneShow['tickets'], time = '20:00 Uhr'): SystemOneShow {
  return {
    id,
    date: { value: `${day}T00:00:00Z` },
    performanceTime: time,
    eventName: `Solo: ${production}`,
    status: { id: 1, phase: 'D' },
    production: { id: 1, name: production },
    artist: { id: 2105280, name: 'Roger G' },
    venue: { name: 'E-Werk', street: 'Weg 1', city, postalCode: '12345', countryCode: 'DE' },
    tickets,
  } as SystemOneShow;
}

test('findMissing: nur kommende, kaufbare Shows ohne Link; Quelle tour.ts vs. System One aus der Merge-Notiz', () => {
  const dates = [
    d({ date: '2027-01-08T20:00:00+01:00', city: 'Berlin' }), // vorbei
    d({ date: '2027-02-01T20:00:00+01:00', city: 'Kiel', ticketUrl: 'https://t.example/' }), // hat Link
    d({ date: '2027-02-02T20:00:00+01:00', city: 'Ulm', soldOut: true }), // ausverkauft
    d({ date: '2027-02-03T20:00:00+01:00', city: 'Jena', cancelled: true }), // abgesagt
    d({ date: '2027-02-04T20:00:00+01:00', city: 'Gera', onSale: '2027-01-20' }), // VVK noch nicht
    d({ date: '2027-02-05T20:00:00+01:00', city: 'Bonn', onSale: '2027-01-10' }), // VVK heute → zählt
    d({ date: '2027-03-10T20:00:00+01:00', city: 'Hamburg' }),
  ];
  const meta: ShowMetaMap = local(dates);
  meta.set(dates[5], { local: false, systemOneId: 77 });
  const out = findMissing([{ list: 'Try Out', dates }], meta, now);
  assert.deepEqual(out.map((m) => [m.city, m.source, m.systemOneId]), [
    ['Bonn', 'systemone', 77],
    ['Hamburg', 'tour.ts', undefined],
  ]);
});

test('findMissing: zwei Programme zur selben Zeit im selben Haus behalten jeweils ihre eigene System-One-ID', () => {
  const noLink = { url: null, onSaleDate: null, soldOut: false };
  const s = buildShows(
    [raw(501, '2027-06-15', 'Bonn', 'Try Out Tour 27', noLink), raw(601, '2027-06-15', 'Bonn', 'Abgeblasen', noLink)],
    'live',
    () => {},
    []
  );
  const out = findMissing(allLists(s), s.meta, now).filter((m) => m.city === 'Bonn');
  assert.deepEqual(out.map((m) => [m.list, m.systemOneId]).sort(), [
    ['Abgeblasen', 601],
    ['Try Out', 501],
  ]);
});

test('findAvailabilityChecks: andere Produktion mit ausdrücklichem Status im selben Haus unterdrückt die Prüfung nicht', () => {
  // tour.ts-Try-Out in Bonn mit Link; System One liefert zur selben Zeit im selben Haus NUR Abgeblasen (soldOut: false ausdrücklich)
  const meta: ShowMetaMap = new Map();
  const tryLocal = [d({ date: '2027-06-15T20:00:00+02:00', city: 'Bonn', venue: 'E-Werk', ticketUrl: 'https://t.example/try' })];
  const api = mapResponse([raw(601, '2027-06-15', 'Bonn', 'Abgeblasen', { url: 'https://t.example/abg', onSaleDate: null, soldOut: false })], 2105280);
  const lists = [
    { list: 'Try Out', dates: mergeDates(tryLocal, api.filter((a) => a.list === 'tryout'), () => {}, meta) },
    { list: 'Abgeblasen', dates: mergeDates([], api.filter((a) => a.list === 'abgeblasen'), () => {}, meta) },
  ];
  assert.deepEqual(findAvailabilityChecks(lists, meta, now).map((c) => c.list), ['Try Out']);
});

test('findAvailabilityChecks: zugeordneter Datensatz ohne Status → prüfen; mit ausdrücklichem Status → nicht', () => {
  const card = d({ date: '2027-02-05T20:00:00+01:00', city: 'Bonn', ticketUrl: 'https://t.example/bo' });
  const kiel = d({ date: '2027-02-01T20:00:00+01:00', city: 'Kiel', ticketUrl: 'https://t.example/k' });
  const lists = [{ list: 'So Freunde!', dates: [kiel, card] }];
  const meta = (soldOutKnown: boolean): ShowMetaMap => new Map([[kiel, { local: true }], [card, { local: true, systemOneId: 7, soldOutKnown }]]);
  assert.deepEqual(findAvailabilityChecks(lists, meta(false), now).map((c) => c.city), ['Kiel', 'Bonn']);
  assert.deepEqual(findAvailabilityChecks(lists, meta(true), now).map((c) => c.city), ['Kiel']);
});

test('findAvailabilityChecks: Shows vor Vorverkaufsbeginn fehlen bis zum Starttag (Berliner Tag)', () => {
  const april = d({ date: '2027-04-10T20:00:00+02:00', city: 'Ulm', ticketUrl: 'https://t.example/u', onSale: '2027-02-01' });
  const lists = [{ list: 'So Freunde!', dates: [april] }];
  const m = local([april]);
  assert.deepEqual(findAvailabilityChecks(lists, m, new Date('2027-01-31T23:30:00+01:00')), []);
  assert.deepEqual(findAvailabilityChecks(lists, m, new Date('2027-02-01T00:30:00+01:00')).map((c) => c.city), ['Ulm']);
});

test('findAvailabilityChecks: zusätzliche Programme (shows.other) mit Link und ohne Status werden mitgeprüft', () => {
  const s = buildShows(
    [raw(700, '2027-06-20', 'Gera', 'Anderes Programm', { url: 'https://t.example/anders', onSaleDate: null } as SystemOneShow['tickets'])],
    'live',
    () => {},
    []
  );
  const out = findAvailabilityChecks(allLists(s), s.meta, now).filter((c) => c.city === 'Gera');
  assert.deepEqual(out.map((c) => [c.list, c.ticketUrl]), [['Anderes Programm', 'https://t.example/anders']]);
});
