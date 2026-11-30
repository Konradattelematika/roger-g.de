// Absicherung (Review 30.11.2026): Die Seite läuft nur unter EINEM Origin. www.roger-g.de liefert keine
// Seite aus, sondern leitet per 301 auf roger-g.de um – deshalb gibt es Local Storage (Klaviyo-Zustimmung
// „rg-klaviyo“) nur auf roger-g.de, und ein Widerruf dort gilt für die ganze Seite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const conf = readFileSync(new URL('../nginx.conf', import.meta.url), 'utf8');

test('nginx: www.roger-g.de leitet per 301 auf den Apex um und liefert selbst nichts aus', () => {
  const block = conf.match(/server\s*\{[^{}]*server_name\s+www\.roger-g\.de;[^{}]*\}/);
  assert.ok(block, 'kein eigener server-Block für www.roger-g.de');
  assert.match(block[0], /return\s+301\s+https:\/\/roger-g\.de\$request_uri;/);
  assert.doesNotMatch(block[0], /\broot\b|\blocation\b/);
});
