// Pure helper for the "Re-score all" detail sync (Codegeist, 7 Des 2026).
// v2.2.0 bug: refreshAll() rescored every decision and reloaded the board
// table but never updated `selected`, so the open detail view kept the
// pre-rescore score (21) until a full page reload — while the table already
// showed 61. After every rescore, the open detail must be replaced by the
// fresh object for the same pageId (or closed when the decision is gone).
// No Forge imports here on purpose: this module is unit-tested in node.
export function syncSelectedAfterRefresh(selected, freshDecisions) {
  if (!selected) return null;
  const fresh = (freshDecisions || []).find((d) => d.pageId === selected.pageId);
  return fresh || null;
}
