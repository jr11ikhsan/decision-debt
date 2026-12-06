// Regression tests for the "Re-score all" detail-view staleness bug (Codegeist, 7 Des 2026):
// v2.2.0's refreshAll() rescored every decision and reloaded the board table,
// but never updated `selected` — the open detail view kept showing the
// pre-rescore score (21) until a full page reload, while the table already
// showed 61. The fix syncs the open detail with the fresh list after every
// rescore (src/frontend/selection.js + refreshAll in index.jsx).
// Proof from the code flow (v2.2.0, src/frontend/index.jsx): refreshAll()
// called `await load(context)` and `load()` only called setDecisions() —
// there is no setSelected() call anywhere in refreshAll(), while
// markReviewed()/suggestReviewer() DO call setSelected(updated). The detail
// view renders from `selected`, so it could only ever show the stale object.
// These tests pin the sync behaviour; they FAIL on v2.2.0 (selection.js does
// not exist there) and PASS on v2.3.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { syncSelectedAfterRefresh } from './selection.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

test('syncSelectedAfterRefresh returns the fresh decision for the open detail', () => {
  const selected = { pageId: '327681', score: 21, band: 'Fresh' };
  const fresh = [
    { pageId: '327681', score: 61, band: 'Stale' },
    { pageId: '999', score: 5, band: 'Fresh' },
  ];
  const out = syncSelectedAfterRefresh(selected, fresh);
  assert.equal(out.score, 61);
  assert.equal(out.band, 'Stale');
  assert.equal(out.pageId, '327681');
});

test('syncSelectedAfterRefresh returns null when the open decision is gone', () => {
  assert.equal(syncSelectedAfterRefresh({ pageId: '327681', score: 21 }, []), null);
  assert.equal(
    syncSelectedAfterRefresh({ pageId: '327681', score: 21 }, [{ pageId: '999', score: 5 }]),
    null,
  );
});

test('syncSelectedAfterRefresh passes null through', () => {
  assert.equal(syncSelectedAfterRefresh(null, [{ pageId: '327681', score: 61 }]), null);
  assert.equal(syncSelectedAfterRefresh(null, []), null);
});

test('refreshAll in index.jsx syncs the open detail after rescoring (source pin)', () => {
  // v2.2.0's refreshAll() called load(context) and never touched `selected`
  // — the detail view showed the stale score until reload. The fixed
  // refreshAll() must sync the selection from the fresh list.
  const src = read('src/frontend/index.jsx');
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  assert.ok(
    code.includes('setSelected(syncSelectedAfterRefresh('),
    'refreshAll must call setSelected(syncSelectedAfterRefresh(...)) after reloading',
  );
});
