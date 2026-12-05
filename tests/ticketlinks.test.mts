// Tests für scripts/missing-ticketlinks.mts (Grundlage des Loops roger-ticketlinks).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findAvailabilityChecks, findMissing } from '../scripts/missing-ticketlinks.mts';
import type { TourDate } from '../src/data/tour.ts';

const now = new Date('2027-01-10T12:00:00+01:00');
const d = (over: Partial<TourDate> & { date: string; city: string }): TourDate => ({ venue: 'Halle', ...over });

test('findMissing: nur kommende, kaufbare Shows ohne Link; Quelle tour.ts vs. System One', () => {
  const local = [d({ date: '2027-03-10T20:00:00+01:00', city: 'Hamburg' })];
  const dates = [
    d({ date: '2027-01-08T20:00:00+01:00', city: 'Berlin' }), // vorbei
    d({ date: '2027-02-01T20:00:00+01:00', city: 'Kiel', ticketUrl: 'https://t.example/' }), // hat Link
    d({ date: '2027-02-02T20:00:00+01:00', city: 'Ulm', soldOut: true }), // ausverkauft
    d({ date: '2027-02-03T20:00:00+01:00', city: 'Jena', cancelled: true }), // abgesagt
    d({ date: '2027-02-04T20:00:00+01:00', city: 'Gera', onSale: '2027-01-20' }), // VVK noch nicht
    d({ date: '2027-02-05T20:00:00+01:00', city: 'Bonn', onSale: '2027-01-10' }), // VVK heute → zählt
    d({ date: '2027-03-10T20:00:00+01:00', city: 'Hamburg' }),
  ];
  const out = findMissing([{ list: 'Try Out', dates, local }], now);
  assert.deepEqual(
    out.map((m) => [m.city, m.source]),
    [
      ['Bonn', 'systemone'],
      ['Hamburg', 'tour.ts'],
    ]
  );
  assert.equal(out[1].day, '2027-03-10');
});

test('findMissing: nennt bei System-One-Shows die System-One-ID (nur bei eindeutigem Gegenstück)', () => {
  const show = d({ date: '2027-04-01T19:00:00+02:00', city: 'Kiel', venue: 'Halle' });
  const twin = d({ date: '2027-04-02T20:00:00+02:00', city: 'Ulm', venue: 'Roxy' });
  const api = [
    { ...show, systemOneId: 501 },
    { ...twin, systemOneId: 601 },
    { ...twin, systemOneId: 602 }, // zwei gleiche Datensätze → keine ID raten
  ] as never;
  const out = findMissing([{ list: 'Abgeblasen', dates: [show, twin], local: [] }], now, api);
  assert.deepEqual(
    out.map((m) => [m.city, m.source, m.systemOneId]),
    [
      ['Kiel', 'systemone', 501],
      ['Ulm', 'systemone', undefined],
    ]
  );
});

test('findAvailabilityChecks: nur kaufbar geführte Shows mit Link, deren Status kein System-One-Datensatz ausdrücklich nennt', () => {
  const dates = [
    d({ date: '2027-01-08T20:00:00+01:00', city: 'Berlin', ticketUrl: 'https://t.example/b' }), // vorbei
    d({ date: '2027-02-01T20:00:00+01:00', city: 'Kiel', ticketUrl: 'https://t.example/k' }), // nur tour.ts → prüfen
    d({ date: '2027-02-02T20:00:00+01:00', city: 'Ulm', ticketUrl: 'https://t.example/u', soldOut: true }),
    d({ date: '2027-02-03T20:00:00+01:00', city: 'Jena', ticketUrl: 'https://t.example/j', cancelled: true }),
    d({ date: '2027-02-04T20:00:00+01:00', city: 'Gera' }), // kein Link → Sache von findMissing
    d({ date: '2027-02-05T20:00:00+01:00', city: 'Bonn', ticketUrl: 'https://t.example/bo' }),
  ];
  const feed = (soldOutKnown: boolean) =>
    [{ ...d({ date: '2027-02-05T20:00:00+01:00', city: 'Bonn' }), systemOneId: 7, soldOutKnown, soldOut: false }] as never;

  // System One kennt Bonn, nennt aber KEINEN Verkaufsstatus → tour.ts-Stand gilt → Bonn wird geprüft
  const noStatus = findAvailabilityChecks([{ list: 'So Freunde!', dates }], feed(false), now);
  assert.deepEqual(noStatus.map((c) => c.city), ['Kiel', 'Bonn']);

  // System One nennt den Status ausdrücklich (hier: false = nicht ausverkauft) → Feed-Angabe gilt, keine Prüfung
  const withStatus = findAvailabilityChecks([{ list: 'So Freunde!', dates }], feed(true), now);
  assert.deepEqual(withStatus.map((c) => [c.city, c.ticketUrl]), [['Kiel', 'https://t.example/k']]);

  // Datensatz mit Status, aber andere Show am selben Tag (andere Zeit + Spielstätte) → Bonn trotzdem prüfen
  const other = [{ ...d({ date: '2027-02-05T17:00:00+01:00', city: 'Bonn', venue: 'Anderes Haus' }), systemOneId: 8, soldOutKnown: true }] as never;
  assert.deepEqual(findAvailabilityChecks([{ list: 'So Freunde!', dates }], other, now).map((c) => c.city), ['Kiel', 'Bonn']);
});
