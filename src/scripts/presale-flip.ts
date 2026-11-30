// VVK-Start pünktlich im Browser, auch ohne neuen Build (TourDates.astro rendert Karten mit
// data-onsale + verstecktem Ticket-Button; Hero, Laufband und Abschnittskopf rendern ihre Texte doppelt:
// data-presale-pending = bis zum Start, data-presale-open = ab dem Start, Wert = Startzeitpunkt ISO). Prüft bis zum Start in Abständen von höchstens einer
// Stunde (presaleRecheckDelay) und zusätzlich, wenn ein Tab wieder sichtbar wird – so schaltet auch
// ein Tab um, der Tage vorher geöffnet wurde (Review 30.11.2026: vorher nur < 24 h).
import { presaleRecheckDelay } from '../lib/dates';

let timer: ReturnType<typeof setTimeout> | undefined;

function reveal(li: HTMLElement) {
  const hint = li.querySelector('.date-status--presale');
  const btn = li.querySelector<HTMLAnchorElement>('.date-btn[hidden]');
  if (btn) {
    btn.hidden = false;
    hint?.remove();
  } else if (hint) {
    // kein Ticketlink bekannt → wie die normale Karte „Tickets bald"
    hint.querySelectorAll('.date-presale-kicker').forEach((k) => k.remove());
    const label = hint.querySelector('.date-label');
    if (label) label.textContent = 'Tickets bald';
  }
  li.removeAttribute('data-onsale');
}

const SELECTOR = '[data-onsale], [data-presale-pending], [data-presale-open]';

/** Texte von Hero/Laufband/Kopf: ab dem Start die „open“-Variante zeigen */
function swapText(el: HTMLElement) {
  if (el.hasAttribute('data-presale-pending')) {
    el.hidden = true;
    el.removeAttribute('data-presale-pending');
  } else {
    el.hidden = false;
    el.removeAttribute('data-presale-open');
  }
}

function startOf(el: HTMLElement): number {
  return Date.parse(el.dataset.onsale ?? el.dataset.presalePending ?? el.dataset.presaleOpen ?? '');
}

export function checkPresales(now: number = Date.now()): void {
  clearTimeout(timer);
  let next: number | null = null;
  document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
    const delay = presaleRecheckDelay(startOf(el), now);
    if (delay !== null) {
      next = next === null ? delay : Math.min(next, delay);
    } else if (el.hasAttribute('data-onsale')) {
      reveal(el);
    } else {
      swapText(el);
    }
  });
  if (next !== null) timer = setTimeout(() => checkPresales(), next);
}

if (document.querySelector(SELECTOR)) {
  checkPresales();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkPresales();
  });
}
