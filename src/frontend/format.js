// Display formatting for timestamps (pure, no Forge imports — unit-tested
// in node via format.test.js).
//
// formatScoredAt (round 4, 7 Des 2026): renders an ISO timestamp as date +
// time in the USER'S timezone (Intl default locale/timezone — in the Forge
// iframe that is the viewer's browser, in node it is the process timezone).
// The board used to render `lastScoredAt.slice(0, 10)` — date only — so two
// rescores on the same day looked identical: the e2e run rescored at
// 18:49:08Z and 18:50:51Z on 2026-12-06 and the UI still showed
// "2026-12-06" for both, even though the rescore DID run twice and the
// auto-refresh DID work. Date + time makes a same-day rescore visible.
// Returns '—' for missing/invalid input (never throws in render).
export function formatScoredAt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}
