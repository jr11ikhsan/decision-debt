// Decision Debt — staleness scoring engine.
// Pure logic: no Forge imports, no network, no dates taken from the wall
// clock unless the caller passes `now`. Same inputs -> same score, and
// every point is explained by a listed signal (no black box).

const POINTS = {
  ISSUE_REOPENED: 40,
  DUE_DATE_PUSHED: 15,
  PRIORITY_RAISED: 10,
  OWNER_LEFT_TEAM: 25,
  REVIEW_OVERDUE_PER_DAY: 1,
  REVIEW_OVERDUE_CAP: 20,
  REVIEW_OVERDUE_GRACE_DAYS: 30,
  DEPENDENCY_BLOCKED: 15,
  PAGE_EDITED: 10,
};

const BANDS = [
  { max: 29, name: 'Fresh' },
  { max: 59, name: 'Aging' },
  { max: 79, name: 'Stale' },
  { max: 100, name: 'Critical' },
];

function bandFor(score) {
  for (const band of BANDS) {
    if (score <= band.max) return band.name;
  }
  return 'Critical';
}

function daysBetween(earlierIso, laterIso) {
  const ms = new Date(laterIso).getTime() - new Date(earlierIso).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

/**
 * Score one decision.
 *
 * @param {object} decision - { id, decidedAt (ISO), lastReviewedAt (ISO|null) }
 * @param {object} evidence - {
 *   issues: [{ key, reopened, reopenedAt, dueDatePushed, dueDateOld,
 *              dueDateNew, priorityRaised, priorityOld, priorityNew,
 *              blocked }],
 *   ownerLeftTeam: boolean,
 *   pageEditedAfterDecision: boolean,
 *   pageLastModified: string|null,
 *   now: string (ISO, defaults to current time)
 * }
 * @returns {{ score: number, band: string, signals: Array<{type, detail, points}> }}
 */
function scoreDecision(decision, evidence) {
  const signals = [];
  const now = evidence.now || new Date().toISOString();

  for (const issue of evidence.issues || []) {
    if (issue.reopened) {
      signals.push({
        type: 'issue-reopened',
        detail: `${issue.key} was reopened${issue.reopenedAt ? ` on ${issue.reopenedAt.slice(0, 10)}` : ''} after being Done`,
        points: POINTS.ISSUE_REOPENED,
      });
    }
    if (issue.dueDatePushed) {
      signals.push({
        type: 'due-date-pushed',
        detail: `${issue.key} due date moved from ${issue.dueDateOld || '?'} to ${issue.dueDateNew || '?'}`,
        points: POINTS.DUE_DATE_PUSHED,
      });
    }
    if (issue.priorityRaised) {
      signals.push({
        type: 'priority-raised',
        detail: `${issue.key} priority raised from ${issue.priorityOld || '?'} to ${issue.priorityNew || '?'}`,
        points: POINTS.PRIORITY_RAISED,
      });
    }
    if (issue.blocked) {
      signals.push({
        type: 'dependency-blocked',
        detail: `${issue.key} is flagged/blocked`,
        points: POINTS.DEPENDENCY_BLOCKED,
      });
    }
  }

  if (evidence.ownerLeftTeam) {
    signals.push({
      type: 'owner-left-team',
      detail: 'Decision owner is no longer on the team',
      points: POINTS.OWNER_LEFT_TEAM,
    });
  }

  if (evidence.pageEditedAfterDecision) {
    signals.push({
      type: 'page-edited',
      detail: `Decision page edited after the decision${evidence.pageLastModified ? ` (last modified ${evidence.pageLastModified.slice(0, 10)})` : ''}`,
      points: POINTS.PAGE_EDITED,
    });
  }

  const reviewedAt = decision.lastReviewedAt || decision.decidedAt;
  const overdueDays = daysBetween(reviewedAt, now) - POINTS.REVIEW_OVERDUE_GRACE_DAYS;
  if (overdueDays > 0) {
    const points = Math.min(overdueDays * POINTS.REVIEW_OVERDUE_PER_DAY, POINTS.REVIEW_OVERDUE_CAP);
    signals.push({
      type: 'review-overdue',
      detail: `No review for ${daysBetween(reviewedAt, now)} days (${overdueDays} days past the ${POINTS.REVIEW_OVERDUE_GRACE_DAYS}-day grace period)`,
      points,
    });
  }

  const raw = signals.reduce((sum, s) => sum + s.points, 0);
  const score = Math.min(100, raw);
  return { score, band: bandFor(score), signals };
}

/**
 * Suggest a new reviewer from the Teamwork Graph connection set.
 * Candidates are people connected to the decision (issue assignees/reporters,
 * watchers, page editors). The original owner is excluded. Highest
 * connection count wins; ties keep input order (deterministic).
 *
 * @param {Array<{accountId, displayName, connections, isOwner}>} candidates
 * @returns {{accountId, displayName, connections}|null}
 */
function suggestReviewer(candidates) {
  const eligible = (candidates || []).filter((c) => !c.isOwner);
  if (eligible.length === 0) return null;
  let best = eligible[0];
  for (const c of eligible.slice(1)) {
    if (c.connections > best.connections) best = c;
  }
  return { accountId: best.accountId, displayName: best.displayName, connections: best.connections };
}

/**
 * Explain why no reviewer could be suggested. Pure: callers pass the
 * candidate list built by buildReviewerCandidates() and the first graph
 * error (if any). Returns null when a suggestion exists (nothing to
 * explain), otherwise one of:
 * - 'graph-error': a Teamwork Graph query failed AND no eligible candidate
 *   was found — the error may have hidden candidates, so it is the reason.
 * - 'no-candidates': no contributors, no team members, no assigned holders.
 * - 'only-owner': candidates exist but every one of them is the owner
 *   (excluded from the pick), so there is nobody else to suggest.
 * The UI renders these as an honest explanation instead of a bare
 * "not computed yet" — it never invents a reviewer.
 */
function explainNoSuggestion({ candidates, graphError }) {
  const list = candidates || [];
  const eligible = list.filter((c) => !c.isOwner);
  if (eligible.length > 0) return null;
  if (graphError) return 'graph-error';
  if (list.length === 0) return 'no-candidates';
  return 'only-owner';
}

/**
 * Rank decisions for the board: highest score first; ties -> oldest
 * decision first (the one that has been waiting longest).
 */
function rankDecisions(decisions) {
  return [...decisions].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(a.decidedAt).getTime() - new Date(b.decidedAt).getTime();
  });
}

module.exports = { POINTS, bandFor, scoreDecision, suggestReviewer, rankDecisions, explainNoSuggestion };
