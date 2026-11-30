// VVK-Start pünktlich im Browser, auch ohne neuen Build (TourDates.astro rendert Karten mit
// data-onsale + verstecktem Ticket-Button). Prüft bis zum Start in Abständen von höchstens einer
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

export function checkPresales(now: number = Date.now()): void {
  clearTimeout(timer);
  let next: number | null = null;
  document.querySelectorAll<HTMLElement>('[data-onsale]').forEach((li) => {
    const delay = presaleRecheckDelay(Date.parse(li.dataset.onsale ?? ''), now);
    if (delay === null) reveal(li);
    else next = next === null ? delay : Math.min(next, delay);
  });
  if (next !== null) timer = setTimeout(() => checkPresales(), next);
}

if (document.querySelector('[data-onsale]')) {
  checkPresales();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkPresales();
  });
}
