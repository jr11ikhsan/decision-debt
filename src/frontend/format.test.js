// Tests for formatScoredAt (src/frontend/format.js) — the "Last scored"
// display. REGRESSION (round 4, 7 Des 2026): the board rendered only the
// date (`lastScoredAt.slice(0, 10)`), so two rescores on the same day looked
// identical — the e2e run rescored at 18:49:08Z and 18:50:51Z on 2026-12-06
// and the UI still showed "2026-12-06" for both, even though the rescore
// DID run twice and the auto-refresh DID work (the button even showed
// "Re-scoring…"). The fix shows date + time in the user's timezone, on the
// board AND in the detail panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatScoredAt } from './format.js';

test('two rescores on the same day render differently (the regression)', () => {
  // The exact e2e rescore times (forge logs, 2026-12-06): first click
  // 18:49:08Z, second click 18:50:51Z — same UTC day, 103 seconds apart.
  // Under the old date-only rendering both displayed "2026-12-06".
  const first = formatScoredAt('2026-12-06T18:49:08.000Z');
  const second = formatScoredAt('2026-12-06T18:50:51.000Z');
  assert.notEqual(
    first,
    second,
    `same-day rescores must render differently (got "${first}" twice)`,
  );
});

test('output carries the date and a clock time', () => {
  const out = formatScoredAt('2026-12-06T18:49:08.000Z');
  assert.match(out, /2026/, `must show the year (got "${out}")`);
  assert.match(out, /\d{1,2}:\d{2}/, `must show a HH:MM time (got "${out}")`);
  // A rescore from the previous hour the same day must also differ.
  assert.notEqual(out, formatScoredAt('2026-12-06T18:22:00.000Z'));
});

test('missing or invalid timestamps render as an em dash', () => {
  assert.equal(formatScoredAt(null), '—');
  assert.equal(formatScoredAt(undefined), '—');
  assert.equal(formatScoredAt(''), '—');
  assert.equal(formatScoredAt('not-a-date'), '—');
});
