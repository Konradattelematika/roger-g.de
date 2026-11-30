// Tests für src/lib/dates.ts: Terminkarten-Datum, „Nächste Show", Vorbei-Logik – alles in Europe/Berlin.
// Läuft ohne Netz und ohne zusätzliche Abhängigkeiten:
//   npm test   (= node --experimental-strip-types --test tests/*.test.mts, Node ≥ 22.12)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  berlinDay,
  berlinOffset,
  isPast,
  nextShow,
  nextShowLabel,
  parseIso,
  posterDate,
  splitByPast,
  hasUpcoming,
} from '../src/lib/dates.ts';
import type { TourDate } from '../src/data/tour.ts';

const show = (date: string, city = 'Teststadt'): TourDate => ({
  date,
  city,
  venue: 'Halle',
  ticketUrl: 'https://example.test/',
});

// ---------------------------------------------------------------- posterDate
test('posterDate: Tag + Monat kurz ohne Punkt, Wochentag vor dem Jahr', () => {
  assert.deepEqual(posterDate('2026-10-02T20:00:00+02:00'), { big: '02 Okt', meta: 'Freitag 2026' });
  assert.deepEqual(posterDate('2026-11-01T19:00:00+01:00'), { big: '01 Nov', meta: 'Sonntag 2026' });
  assert.deepEqual(posterDate('2026-03-05T20:00:00+01:00'), { big: '05 Mär', meta: 'Donnerstag 2026' });
  // Abkürzung für September schwankt zwischen ICU-Versionen („Sep." / „Sept.") – der Punkt ist immer weg
  const sep = posterDate('2026-09-11T20:00:00+02:00');
  assert.match(sep.big, /^11 Sept?$/);
  assert.equal(sep.meta, 'Freitag 2026'); // vorher live: „2026 Freitag"
});

test('posterDate: rechnet in Europe/Berlin, nicht in der Zeitzone des Build-Rechners', () => {
  // 00:30 Berliner Sommerzeit = 22:30 UTC des Vortags
  const iso = '2026-10-02T00:30:00+02:00';
  assert.equal(posterDate(iso).big, '02 Okt');
  assert.equal(posterDate(iso, 'UTC').big, '01 Okt');
  const prev = process.env.TZ;
  try {
    for (const tz of ['UTC', 'America/Los_Angeles', 'Asia/Tokyo']) {
      process.env.TZ = tz;
      assert.deepEqual(posterDate(iso), { big: '02 Okt', meta: 'Freitag 2026' }, `TZ=${tz}`);
    }
  } finally {
    if (prev === undefined) delete process.env.TZ;
    else process.env.TZ = prev;
  }
});

test('parseIso/posterDate: ungültiges Datum oder Jahr außerhalb 2000–2099 stoppt den Build', () => {
  for (const bad of [
    '2026-13-45T20:00:00+02:00',
    'morgen',
    '',
    '0026-10-02T20:00:00+02:00',
    '2126-10-02T20:00:00+02:00',
  ]) {
    assert.throws(() => posterDate(bad), /Ungültiges Datum/, `posterDate(${JSON.stringify(bad)})`);
    assert.throws(() => parseIso(bad), /src\/data\/tour\.ts/, `parseIso(${JSON.stringify(bad)})`);
  }
  assert.equal(parseIso('2026-10-02T20:00:00+02:00').toISOString(), '2026-10-02T18:00:00.000Z');
});

// ---------------------------------------------------------------- nextShowLabel
test('nextShowLabel: „02. Okt · Leer"', () => {
  assert.equal(nextShowLabel(show('2026-10-02T20:00:00+02:00', 'Leer')), '02. Okt · Leer');
  assert.equal(nextShowLabel(show('2026-11-06T20:00:00+01:00', 'Berlin')), '06. Nov · Berlin');
});

// ---------------------------------------------------------------- berlinDay / berlinOffset
test('berlinDay: Kalendertag in Berlin, Sommer- und Winterzeit', () => {
  assert.equal(berlinDay('2026-10-01T22:30:00Z'), '2026-10-02'); // Sommerzeit: +2 h
  assert.equal(berlinDay('2026-11-06T23:30:00Z'), '2026-11-07'); // Winterzeit: +1 h
  assert.equal(berlinDay(new Date('2026-09-27T12:00:00Z')), '2026-09-27');
  assert.equal(berlinDay('2026-10-01T22:30:00Z', 'UTC'), '2026-10-01');
});

test('berlinOffset: +02:00 im Sommer, +01:00 im Winter, Umstellung 25.10.2026 01:00 UTC', () => {
  assert.equal(berlinOffset('2026-10-10T18:00:00Z'), '+02:00');
  assert.equal(berlinOffset('2026-11-01T18:00:00Z'), '+01:00');
  assert.equal(berlinOffset('2026-10-25T00:59:00Z'), '+02:00'); // 02:59 MESZ
  assert.equal(berlinOffset('2026-10-25T01:00:00Z'), '+01:00'); // 02:00 MEZ
  assert.equal(berlinOffset(new Date('2026-03-29T01:00:00Z')), '+02:00'); // Beginn Sommerzeit 2026
  assert.equal(berlinOffset('2026-03-29T00:59:00Z'), '+01:00');
});

// ---------------------------------------------------------------- isPast / nextShow / splitByPast
test('isPast: Show gilt am Showtag (Berlin) bis Mitternacht als bevorstehend', () => {
  const erfurt = '2026-09-27T19:00:00+02:00';
  assert.equal(isPast(erfurt, new Date('2026-09-26T12:00:00Z')), false);
  assert.equal(isPast(erfurt, new Date('2026-09-27T21:30:00Z')), false); // 23:30 Berlin, Showtag
  assert.equal(isPast(erfurt, new Date('2026-09-27T22:30:00Z')), true); // 00:30 Berlin am 28.09.
  const berlin = '2026-11-06T20:00:00+01:00';
  assert.equal(isPast(berlin, new Date('2026-11-06T22:59:00Z')), false); // 23:59 MEZ
  assert.equal(isPast(berlin, new Date('2026-11-06T23:00:00Z')), true); // 00:00 MEZ am 07.11.
});

test('nextShow: früheste nicht vergangene Show, unabhängig von der Reihenfolge; ohne Kandidat undefined', () => {
  const dates = [
    show('2026-10-08T20:00:00+02:00', 'Flensburg'),
    show('2026-09-11T20:00:00+02:00', 'Schleswig'),
    show('2026-10-02T20:00:00+02:00', 'Leer'),
  ];
  assert.equal(nextShow(dates, new Date('2026-09-27T04:00:00Z'))?.city, 'Leer');
  assert.equal(nextShow(dates, new Date('2026-09-01T04:00:00Z'))?.city, 'Schleswig');
  assert.equal(nextShow(dates, new Date('2026-10-08T21:00:00Z'))?.city, 'Flensburg'); // 23:00 Berlin am Showtag
  assert.equal(nextShow(dates, new Date('2026-10-09T04:00:00Z')), undefined);
  assert.equal(nextShow([], new Date()), undefined);
  assert.deepEqual(
    dates.map((d) => d.city),
    ['Flensburg', 'Schleswig', 'Leer'],
    'Eingabe bleibt unsortiert'
  );
});

test('splitByPast: bevorstehende zuerst, gespielte darunter – beide Gruppen chronologisch, Showtag zählt als bevorstehend', () => {
  const dates = [
    show('2027-03-10T20:00:00+01:00', 'Hamburg'),
    show('2026-09-11T20:00:00+02:00', 'Schleswig'),
    show('2027-01-08T20:00:00+01:00', 'Berlin'),
    show('2026-10-10T20:00:00+02:00', 'Saarlouis'),
  ];
  const { upcoming, past } = splitByPast(dates, new Date('2026-10-19T12:00:00Z'));
  assert.deepEqual(upcoming.map((d) => d.city), ['Berlin', 'Hamburg']);
  assert.deepEqual(past.map((d) => d.city), ['Schleswig', 'Saarlouis']);
  const amShowtag = splitByPast(dates, new Date('2027-01-08T22:30:00Z')); // 23:30 Berlin am 08.01.
  assert.deepEqual(amShowtag.upcoming.map((d) => d.city), ['Berlin', 'Hamburg']);
  assert.deepEqual(splitByPast(dates, new Date('2027-04-01T12:00:00Z')).upcoming, []);
  assert.deepEqual(splitByPast([], new Date()), { upcoming: [], past: [] });
  assert.equal(dates[0].city, 'Hamburg', 'Eingabe bleibt unsortiert');
});

test('hasUpcoming: Sektion nur mit mindestens einer kommenden Show (Showtag zählt mit)', () => {
  const dates = [show('2026-10-10T20:00:00+02:00', 'Saarlouis'), show('2027-01-08T20:00:00+01:00', 'Berlin')];
  assert.equal(hasUpcoming(dates, new Date('2026-11-20T12:00:00Z')), true);
  assert.equal(hasUpcoming(dates, new Date('2027-01-08T22:30:00Z')), true);
  assert.equal(hasUpcoming(dates, new Date('2027-01-09T12:00:00Z')), false);
  assert.equal(hasUpcoming([], new Date()), false);
});

// ---------------------------------------------------------------- presaleStart
test('presaleStart: bis 12 Uhr Berlin am VVK-Tag Datum + Uhrzeit, danach null', async () => {
  const { presaleStart } = await import('../src/lib/dates.ts');
  const s = { onSale: '2026-11-27' };
  assert.deepEqual(presaleStart(s, new Date('2026-11-26T22:59:00Z')), {
    date: '27.11.2026',
    time: '12 Uhr',
    at: '2026-11-27T12:00:00+01:00',
  });
  assert.equal(presaleStart(s, new Date('2026-11-27T10:59:00Z'))?.date, '27.11.2026'); // 11:59 Berlin
  assert.equal(presaleStart(s, new Date('2026-11-27T11:00:00Z')), null); // 12:00 Berlin
  assert.equal(presaleStart({ onSale: '2027-06-01' }, new Date('2027-01-01T00:00:00Z'))?.at, '2027-06-01T12:00:00+02:00');
  assert.equal(presaleStart({}, new Date('2026-11-01T12:00:00Z')), null);
  assert.equal(presaleStart({ onSale: 'bald' }, new Date('2026-11-01T12:00:00Z')), null);
});

// ---------------------------------------------------------------- groupByYear
test('groupByYear: Jahre in Berlin-Zeit, Reihenfolge bleibt', async () => {
  const { groupByYear } = await import('../src/lib/dates.ts');
  const g = groupByYear([
    show('2027-10-03T19:00:00+02:00'),
    show('2027-12-31T23:30:00+01:00'), // Silvester spät abends bleibt 2027
    show('2028-01-09T19:00:00+01:00'),
  ]);
  assert.deepEqual(g.map((x) => [x.year, x.dates.length]), [['2027', 2], ['2028', 1]]);
  assert.deepEqual(groupByYear([]), []);
});

// ---------------------------------------------------------------- presaleRecheckDelay
test('presaleRecheckDelay: Start erreicht → null, sonst kurz danach, höchstens 1 h', async () => {
  const { presaleRecheckDelay, PRESALE_RECHECK_MAX_MS } = await import('../src/lib/dates.ts');
  const at = Date.parse('2026-11-27T12:00:00+01:00');
  assert.equal(presaleRecheckDelay(at, at), null);
  assert.equal(presaleRecheckDelay(at, at + 1), null);
  assert.equal(presaleRecheckDelay(at, at - 10_000), 10_500);
  // 25 h vorher (Review-Fall): es wird trotzdem nachgeprüft, nicht aufgegeben
  assert.equal(presaleRecheckDelay(at, at - 25 * 3600_000), PRESALE_RECHECK_MAX_MS);
  assert.equal(presaleRecheckDelay(Number.NaN, at), null);
});

// ---------------------------------------------------------------- ticketState
test('ticketState: Kaufaufforderung nur bei kaufbarem Termin, sonst VVK-Start oder nichts', async () => {
  const { ticketState } = await import('../src/lib/dates.ts');
  const now = new Date('2026-11-26T10:00:00Z');
  const t = (over: Partial<TourDate>): TourDate => ({ ...show('2027-10-03T19:00:00+02:00'), ...over });
  // kaufbar
  assert.deepEqual(ticketState([t({})], now), { buyable: true, presale: null, buyableAtPresale: false });
  // einziger Termin ausverkauft → weder kaufbar noch VVK
  assert.deepEqual(ticketState([t({ soldOut: true })], now), { buyable: false, presale: null, buyableAtPresale: false });
  // kein Ticketlink, kein VVK-Datum
  assert.deepEqual(ticketState([t({ ticketUrl: undefined })], now), { buyable: false, presale: null, buyableAtPresale: false });
  // VVK steht noch aus → frühester Start
  const s = ticketState([t({ onSale: '2026-12-05' }), t({ onSale: '2026-11-27' })], now);
  assert.equal(s.buyable, false);
  assert.equal(s.presale?.date, '27.11.2026');
  // abgesagt / vorbei zählen nicht
  assert.equal(ticketState([t({ cancelled: true }), show('2020-01-01T20:00:00+01:00')], now).buyable, false);
});

test('BUILD_NOW ist für den ganzen Build fest', async () => {
  const a = (await import('../src/lib/dates.ts')).BUILD_NOW;
  await new Promise((r) => setTimeout(r, 5));
  const b = (await import('../src/lib/dates.ts')).BUILD_NOW;
  assert.equal(a, b);
});

// ---------------------------------------------------------------- isCalendarDay
test('isCalendarDay / presaleStart: nur existierende Kalendertage', async () => {
  const { isCalendarDay, presaleStart } = await import('../src/lib/dates.ts');
  assert.equal(isCalendarDay('2027-02-28'), true);
  assert.equal(isCalendarDay('2028-02-29'), true); // Schaltjahr
  assert.equal(isCalendarDay('2027-02-29'), false);
  assert.equal(isCalendarDay('2027-02-30'), false);
  assert.equal(isCalendarDay('2027-13-01'), false);
  assert.equal(isCalendarDay(undefined), false);
  assert.equal(presaleStart({ onSale: '2027-02-30' }, new Date('2026-12-01T00:00:00Z')), null);
});

test('ticketState: buyableAtPresale nur, wenn mit dem ersten VVK-Start ein Termin mit Ticketlink kaufbar wird', async () => {
  const { ticketState } = await import('../src/lib/dates.ts');
  const now = new Date('2026-11-26T10:00:00Z');
  const t = (over: Partial<TourDate>): TourDate => ({ ...show('2027-10-03T19:00:00+02:00'), ...over });
  assert.equal(ticketState([t({ onSale: '2026-11-27' })], now).buyableAtPresale, true);
  assert.equal(ticketState([t({ onSale: '2026-11-27', ticketUrl: undefined })], now).buyableAtPresale, false);
});
