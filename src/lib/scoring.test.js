// Unit tests for the Decision Debt scoring engine (pure logic).
// Run: node --test src/scoring.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreDecision, suggestReviewer, rankDecisions, bandFor, explainNoSuggestion } = require('./scoring');

const NOW = '2026-12-06T00:00:00.000Z';
const base = (over = {}) => ({
  decision: { id: 'd1', decidedAt: '2026-11-20T00:00:00.000Z', lastReviewedAt: '2026-12-01T00:00:00.000Z', ...(over.decision || {}) },
  evidence: { issues: [], ownerLeftTeam: false, pageEditedAfterDecision: false, pageLastModified: null, now: NOW, ...(over.evidence || {}) },
});

test('fresh decision, reviewed recently: score 0, Fresh, no signals', () => {
  const r = scoreDecision(base().decision, base().evidence);
  assert.equal(r.score, 0);
  assert.equal(r.band, 'Fresh');
  assert.deepEqual(r.signals, []);
});

test('one reopened issue: +40, Aging', () => {
  const { decision, evidence } = base({ evidence: { issues: [{ key: 'PROJ-12', reopened: true, reopenedAt: '2026-12-04T00:00:00.000Z' }] } });
  const r = scoreDecision(decision, evidence);
  assert.equal(r.score, 40);
  assert.equal(r.band, 'Aging');
  assert.equal(r.signals[0].type, 'issue-reopened');
  assert.match(r.signals[0].detail, /PROJ-12/);
});

test('reopened + owner left + page edited: 40+25+10 = 75, Stale', () => {
  const { decision, evidence } = base({
    evidence: {
      issues: [{ key: 'PROJ-12', reopened: true, reopenedAt: '2026-12-04T00:00:00.000Z' }],
      ownerLeftTeam: true,
      pageEditedAfterDecision: true,
      pageLastModified: '2026-12-03T00:00:00.000Z',
    },
  });
  const r = scoreDecision(decision, evidence);
  assert.equal(r.score, 75);
  assert.equal(r.band, 'Stale');
  assert.equal(r.signals.length, 3);
});

test('review overdue: 60 days unreviewed, 30 past grace -> capped at +20', () => {
  const { decision, evidence } = base({
    decision: { decidedAt: '2026-10-07T00:00:00.000Z', lastReviewedAt: null },
  });
  const r = scoreDecision(decision, evidence);
  assert.equal(r.score, 20);
  assert.equal(r.band, 'Fresh');
  assert.equal(r.signals[0].type, 'review-overdue');
});

test('review overdue within grace: no points', () => {
  const { decision, evidence } = base({
    decision: { decidedAt: '2026-11-20T00:00:00.000Z', lastReviewedAt: '2026-11-25T00:00:00.000Z' },
  });
  const r = scoreDecision(decision, evidence);
  assert.equal(r.score, 0);
});

test('score caps at 100 -> Critical', () => {
  const { decision, evidence } = base({
    evidence: {
      issues: [
        { key: 'A-1', reopened: true },
        { key: 'A-2', dueDatePushed: true, dueDateOld: '2026-12-01', dueDateNew: '2027-01-15' },
        { key: 'A-3', dueDatePushed: true, dueDateOld: '2026-12-01', dueDateNew: '2027-02-01' },
        { key: 'A-4', blocked: true },
      ],
      ownerLeftTeam: true,
      pageEditedAfterDecision: true,
    },
  });
  const r = scoreDecision(decision, evidence);
  assert.equal(r.score, 100);
  assert.equal(r.band, 'Critical');
});

test('due date pushed + priority raised on one issue: 15+10 = 25, Fresh', () => {
  const { decision, evidence } = base({
    evidence: { issues: [{ key: 'B-7', dueDatePushed: true, dueDateOld: '2026-12-01', dueDateNew: '2026-12-20', priorityRaised: true, priorityOld: 'Medium', priorityNew: 'High' }] },
  });
  const r = scoreDecision(decision, evidence);
  assert.equal(r.score, 25);
  assert.equal(r.band, 'Fresh');
});

test('band boundaries', () => {
  assert.equal(bandFor(0), 'Fresh');
  assert.equal(bandFor(29), 'Fresh');
  assert.equal(bandFor(30), 'Aging');
  assert.equal(bandFor(59), 'Aging');
  assert.equal(bandFor(60), 'Stale');
  assert.equal(bandFor(79), 'Stale');
  assert.equal(bandFor(80), 'Critical');
  assert.equal(bandFor(100), 'Critical');
});

test('suggestReviewer: excludes owner, picks most connected', () => {
  const pick = suggestReviewer([
    { accountId: 'owner', displayName: 'Owner', connections: 99, isOwner: true },
    { accountId: 'a1', displayName: 'Ana', connections: 2, isOwner: false },
    { accountId: 'a2', displayName: 'Budi', connections: 5, isOwner: false },
  ]);
  assert.deepEqual(pick, { accountId: 'a2', displayName: 'Budi', connections: 5 });
});

test('suggestReviewer: no eligible candidates -> null', () => {
  assert.equal(suggestReviewer([{ accountId: 'o', displayName: 'O', connections: 3, isOwner: true }]), null);
  assert.equal(suggestReviewer([]), null);
});

test('explainNoSuggestion: names the real reason a suggestion is missing', () => {
  // No candidates at all: no contributors, no team members, no assignees.
  assert.equal(explainNoSuggestion({ candidates: [] }), 'no-candidates');
  // Candidates exist but every one of them is the owner (excluded from pick).
  assert.equal(
    explainNoSuggestion({
      candidates: [{ accountId: 'o', displayName: 'Owner', connections: 3, isOwner: true }],
    }),
    'only-owner',
  );
  // A graph error may have hidden candidates: the error is the reason.
  assert.equal(
    explainNoSuggestion({ candidates: [], graphError: 'requestGraph failed: HTTP 403' }),
    'graph-error',
  );
  assert.equal(
    explainNoSuggestion({
      candidates: [{ accountId: 'o', displayName: 'Owner', connections: 3, isOwner: true }],
      graphError: 'requestGraph failed: HTTP 403',
    }),
    'graph-error',
  );
  // An eligible candidate exists: there is nothing to explain.
  assert.equal(
    explainNoSuggestion({
      candidates: [
        { accountId: 'o', displayName: 'Owner', connections: 3, isOwner: true },
        { accountId: 'a1', displayName: 'Ana', connections: 2, isOwner: false },
      ],
    }),
    null,
  );
});

test('rankDecisions: score desc, ties oldest first', () => {
  const ranked = rankDecisions([
    { id: 'x', score: 40, decidedAt: '2026-11-01T00:00:00.000Z' },
    { id: 'y', score: 80, decidedAt: '2026-11-20T00:00:00.000Z' },
    { id: 'z', score: 40, decidedAt: '2026-10-15T00:00:00.000Z' },
  ]);
  assert.deepEqual(ranked.map((d) => d.id), ['y', 'z', 'x']);
});
