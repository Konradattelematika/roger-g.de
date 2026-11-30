// Browser-Tests (Headless-Chromium) für Abläufe, die nur im echten Browser prüfbar sind
// (Review 30.11.2026): VVK-Umschalter bei > 24 h Vorlauf, Tab-Reihenfolge trotz Scroll-Animation,
// Klaviyo-Widerruf über mehrere Tabs.
// Baut die Seite mit Testdaten (tests/fixtures/systemone-presale.json, VVK-Start 04.01.2027, 12 Uhr)
// nach dist-e2e/ und startet `astro preview`. Braucht Chromium (scripts/lib/browser.mjs, ggf. vorher
// `source scripts/env.sh`; ohne diese Hilfsdatei genügt CHROME_PATH), kein Netz – Klaviyo wird im Test durch ein leeres Skript ersetzt.
//   npm run test:e2e
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { chromium, type Browser } from 'playwright-core';

const ROOT = new URL('../..', import.meta.url).pathname;
const PORT = 4329;
const BASE = `http://localhost:${PORT}`;
const OUT = 'dist-e2e';
// Fester „Jetzt“-Zeitpunkt für Build UND Browser (03.01.2027 11:00 Berlin, 25 h vor dem VVK-Start der
// Testdaten) – sonst altert der Test mit der echten Uhr (Review 30.11.2026)
const NOW = '2027-01-03T10:00:00Z';
let server: ChildProcess;
let browser: Browser;

before(async () => {
  execFileSync('npx', ['astro', 'build', '--outDir', OUT], {
    cwd: ROOT,
    env: { ...process.env, SYSTEMONE_FIXTURE: 'tests/fixtures/systemone-presale.json', RG_BUILD_NOW: NOW },
    stdio: 'ignore',
  });
  server = spawn('node_modules/.bin/astro', ['preview', '--port', String(PORT), '--outDir', OUT], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  // Chromium-Suche aus scripts/lib/browser.mjs, falls vorhanden – sonst CHROME_PATH bzw. Playwright-Standard
  const lib = await import('../../scripts/lib/browser.mjs').catch(() => null);
  browser = await chromium.launch(
    lib?.launchOptions ? lib.launchOptions() : process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  );
});

after(async () => {
  await browser?.close();
  server?.kill();
});

test('VVK-Umschalter: Tab 25 h vor dem Start geöffnet → Ticket-Buttons erscheinen pünktlich', async () => {
  const page = await browser.newPage();
  // 03.01.2027 11:00 Berlin = 25 h vor dem Start (04.01.2027 12:00 Berlin)
  await page.clock.install({ time: new Date(NOW) });
  await page.goto(BASE);
  const state = () =>
    page.evaluate(() => {
      const shown = (sel: string) =>
        [...document.querySelectorAll<HTMLElement>(sel)].filter((e) => !e.hidden && !e.closest('[hidden]')).map((e) => e.textContent!.trim());
      return {
        hints: document.querySelectorAll('#abgeblasen .date-status--presale').length,
        buttons: [...document.querySelectorAll<HTMLAnchorElement>('#abgeblasen .date-btn')].filter((b) => !b.hidden).length,
        // Texte, die zusammen mit den Karten umschalten müssen (Review 30.11.2026)
        heroCopy: shown('.hero-abg-copy span').join(' '),
        heroCta: shown('.hero-abg-btn span').join(' '),
        marquee: shown('.marquee-item span').join(' | '),
        head: shown('.abg-intro span').join(' '),
      };
    });
  const before = await state();
  assert.ok(before.hints > 0, 'Vorverkaufs-Hinweise fehlen im Test-Build');
  assert.equal(before.buttons, 0);
  assert.match(before.heroCopy, /Vorverkauf ab 04\.01\.2027, 12 Uhr/);
  assert.equal(before.heroCta, 'Alle Termine der neuen Tour');
  assert.match(before.marquee, /Vorverkauf ab 04\.01\.2027/);
  assert.match(before.head, /Vorverkauf ab 04\.01\.2027/);
  // fastForward springt (fällige Timer feuern einmal, wie in einem Hintergrund-Tab) – runFor würde
  // jeden GSAP-Frame über 25 h abspulen
  await page.clock.fastForward(24 * 3600_000 + 59 * 60_000); // 11:59 am Starttag
  assert.equal((await state()).buttons, 0, 'vor 12 Uhr noch keine Buttons');
  await page.clock.fastForward(2 * 60_000); // 12:01
  const afterStart = await state();
  assert.equal(afterStart.hints, 0);
  assert.equal(afterStart.buttons, before.hints);
  assert.match(afterStart.heroCopy, /Tickets gibt’s jetzt/);
  assert.doesNotMatch(afterStart.heroCopy, /Vorverkauf/);
  assert.equal(afterStart.heroCta, 'Tickets für die neue Tour');
  assert.match(afterStart.marquee, /Tickets jetzt sichern/);
  assert.doesNotMatch(afterStart.marquee, /Vorverkauf/);
  assert.match(afterStart.head, /Tickets sichern/);
  assert.doesNotMatch(afterStart.head, /Vorverkauf/);
  await page.close();
});

test('Tab-Reihenfolge: alle Ticketlinks erreichbar, fokussierte Karte wird sichtbar', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(BASE);
  await page.waitForTimeout(1500);
  const expected = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>('.date-btn')].filter((b) => !b.hidden).map((b) => b.href)
  );
  assert.ok(expected.length > 0, 'keine sichtbaren Ticketlinks im Test-Build');
  const reached: string[] = [];
  for (let i = 0; i < 200 && reached.length < expected.length; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLAnchorElement | null;
      return el?.classList.contains('date-btn') ? el.href : null;
    });
    if (info) {
      reached.push(info);
      await page.waitForTimeout(300);
      const opacity = await page.evaluate(() =>
        Number(getComputedStyle(document.activeElement!.closest('.date-row')!).opacity)
      );
      assert.ok(opacity > 0.9, `fokussierte Karte unsichtbar (opacity ${opacity})`);
    }
  }
  assert.deepEqual(reached, expected);
  await page.close();
});

test('Klaviyo-Widerruf wirkt auch im zweiten Tab', async () => {
  const ctx = await browser.newContext();
  await ctx.route('https://static.klaviyo.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  const home = await ctx.newPage();
  await home.goto(BASE);
  // Anmelde-Sektion blendet beim Reinscrollen ein (data-reveal)
  await home.evaluate(() => document.querySelector('#anmelden')!.scrollIntoView());
  await home.waitForTimeout(1500);
  await home.click('[data-klaviyo-load]');
  assert.equal(await home.evaluate(() => (window as any).__rgKlaviyo), true);
  const privacy = await ctx.newPage();
  await privacy.goto(`${BASE}/datenschutz/`);
  const reloaded = home.waitForEvent('load');
  await privacy.click('[data-klaviyo-revoke]');
  await reloaded;
  assert.equal(await home.evaluate(() => (window as any).__rgKlaviyo ?? false), false);
  assert.equal(await home.evaluate(() => localStorage.getItem('rg-klaviyo')), null);
  await ctx.close();
});
