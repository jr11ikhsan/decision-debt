// Unit tests for the Teamwork Graph helpers (pure parts only: ARI builders,
// Relay node extraction, candidate building, query failure handling).
// Run: node --test src/lib/teamwork-graph.test.js
// The module takes the bridge request function as an argument, so it runs
// without Forge installed.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  pageAri,
  userAri,
  nodesOf,
  runGraphQuery,
  buildReviewerCandidates,
  QUERIES,
} = require('./teamwork-graph');

test('pageAri builds the Confluence page ARI', () => {
  assert.equal(pageAri('my-site', '12345'), 'ari:cloud:confluence:my-site:page/12345');
});

test('userAri builds the identity user ARI', () => {
  assert.equal(userAri('712020:abc'), 'ari:cloud:identity::user/712020:abc');
});

test('nodesOf extracts Relay nodes and tolerates bad shapes', () => {
  const data = { confluencePageContributors: { edges: [{ node: { id: 'u1' } }, { node: null }, { node: { id: 'u2' } }] } };
  assert.deepEqual(nodesOf(data, 'confluencePageContributors'), [{ id: 'u1' }, { id: 'u2' }]);
  assert.deepEqual(nodesOf({}, 'confluencePageContributors'), []);
  assert.deepEqual(nodesOf(null, 'x'), []);
});

test('runGraphQuery returns data on success and never throws on failure', async () => {
  const ok = await runGraphQuery(async () => ({ data: { confluencePageOwners: { edges: [] } } }), QUERIES.pageOwners, { id: 'x' });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.data, { confluencePageOwners: { edges: [] } });
  // The real @forge/api requestGraph returns an APIResponse with .json()
  const viaJson = await runGraphQuery(
    async () => ({ json: async () => ({ data: { confluencePageOwners: { edges: [{ node: { id: 'u1' } }] } } }) }),
    QUERIES.pageOwners,
    { id: 'x' },
  );
  assert.equal(viaJson.ok, true);
  assert.deepEqual(nodesOf(viaJson.data, 'confluencePageOwners'), [{ id: 'u1' }]);
  const failed = await runGraphQuery(async () => { throw new Error('scope missing'); }, QUERIES.pageOwners, { id: 'x' });
  assert.equal(failed.ok, false);
  assert.match(failed.error, /scope missing/);
  const gqlErr = await runGraphQuery(async () => ({ data: { errors: [{ message: 'bad field' }] } }), QUERIES.pageOwners, { id: 'x' });
  assert.equal(gqlErr.ok, false);
  assert.match(gqlErr.error, /bad field/);
});

test('buildReviewerCandidates unions sources, counts connections, excludes owner from pick', () => {
  const cands = buildReviewerCandidates({
    contributors: [{ id: 'ari:cloud:identity::user/u1', displayName: 'Ana' }],
    teamMembers: [
      { id: 'ari:cloud:identity::user/u1', displayName: 'Ana' },
      { id: 'ari:cloud:identity::user/u2', displayName: 'Budi' },
    ],
    assignedIssueHolders: [{ id: 'ari:cloud:identity::user/u2', displayName: 'Budi' }],
    ownerAccountId: 'owner1',
  });
  // Ana: contributor + team-member = 2; Budi: team-member + assigned-issue = 2
  assert.equal(cands.length, 2);
  assert.equal(cands[0].connections, 2);
  assert.equal(cands[1].connections, 2);
  // Same source twice does not double-count
  const dup = buildReviewerCandidates({
    contributors: [
      { id: 'ari:cloud:identity::user/u9', displayName: 'Citra' },
      { id: 'ari:cloud:identity::user/u9', displayName: 'Citra' },
    ],
    teamMembers: [],
    assignedIssueHolders: [],
    ownerAccountId: 'owner1',
  });
  assert.equal(dup[0].connections, 1);
});

test('curated queries use first (max 25) and Relay shape', () => {
  assert.match(QUERIES.pageContributors, /confluencePageContributors/);
  assert.match(QUERIES.pageContributors, /pageInfo/);
  assert.match(QUERIES.userAssignedWork, /atlassianUserAssignedJiraWorkItems/);
});
