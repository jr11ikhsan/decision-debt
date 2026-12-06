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
  normalizeUserNode,
  graphRequestFn,
  summarizeGraphCalls,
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

test('pageContributors uses the documented curated field (not a guessed name)', () => {
  // FIELD-NAME PIN (round 4, 7 Des 2026): the live error was
  // "Field 'confluencePageContributors' in type 'Query' is undefined"
  // (forge logs 2026-12-06T18:51:14Z) — but the field name is CORRECT.
  // The official curated-queries table
  // (developer.atlassian.com/platform/teamwork-graph/curated-queries/,
  // crawled 2026-12-06 18:54 UTC) lists `confluencePageContributors`
  // ("Users who contributed to a page", argument `id: ID!`), and the
  // 15 Oct 2026 Preview announcement names it as a capability. The bug
  // was the ENDPOINT, not the field: the app called requestGraph (Stargate
  // /graphql), whose Query type has no Teamwork Graph fields at all. This
  // test pins the field name so nobody "fixes" it by guessing another one.
  assert.match(QUERIES.pageContributors, /confluencePageContributors\(id: \$id, first: \$first\)/);
  assert.match(QUERIES.pageOwners, /confluencePageOwners\(id: \$id, first: \$first\)/);
  assert.match(QUERIES.userInTeams, /atlassianUserInTeams\(userId: \$userId, first: \$first\)/);
  assert.match(QUERIES.teamMembers, /atlassianTeamMembers\(teamAri: \$teamAri, first: \$first\)/);
});

test('graphRequestFn uses requestTeamworkGraph, never Stargate requestGraph', () => {
  // The documented Forge backend call for the Teamwork Graph API is
  // api.asUser().requestTeamworkGraph(...) (official tutorial "Call the
  // Teamwork Graph API", every backend example). requestGraph posts to the
  // Stargate /graphql endpoint instead — verified in the installed
  // @forge/api 4.3.0 (out/api/fetch.js: requestGraph wraps
  // __fetchProduct({provider:'user', remote:'stargate'}) and posts
  // '/graphql'), and Stargate's Query type has no confluencePageContributors
  // field — that is exactly the live error.
  const calls = [];
  const client = {
    requestTeamworkGraph: async (q, v) => {
      calls.push(['teamwork', q.slice(0, 20), v]);
      return { data: { echo: 'ok' } };
    },
    requestGraph: async () => {
      calls.push(['stargate']);
      return { data: {} };
    },
  };
  const fn = graphRequestFn(client);
  return fn('query { echo }', { a: 1 }).then(() => {
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'teamwork');
    assert.deepEqual(calls[0][2], { a: 1 });
  });
});

test('graphRequestFn throws loudly when requestTeamworkGraph is absent', () => {
  // @forge/api < 6 has no requestTeamworkGraph (verified: absent in 5.3.0,
  // present in 6.4.3). Falling back to requestGraph would silently
  // reintroduce the wrong-endpoint bug — so the absence must throw, and the
  // message must name the fix (upgrade @forge/api to >= 6).
  const legacyClient = { requestGraph: async () => ({ data: {} }) };
  assert.throws(
    () => graphRequestFn(legacyClient),
    /requestTeamworkGraph.*@forge\/api.*6/,
  );
  assert.throws(() => graphRequestFn({}), /requestTeamworkGraph/);
  assert.throws(() => graphRequestFn(null), /requestTeamworkGraph/);
});

test('queries select node fields through inline fragments on the concrete type (SDL)', () => {
  // REGRESSION (round 5): v2.4.0 selected `id displayName` directly on the
  // edge node — but every curated-query node is a UNION, so GraphQL rejects
  // ANY direct field selection with FieldUndefined. The live log
  // 2026-12-07 19:06:12Z shows exactly that for BOTH contributors and
  // teams ("Field 'id' in type 'ConfluencePageContributorsResponse' is
  // undefined; ... 'displayName' ...", same for
  // 'AtlassianUserInTeamsResponse'). Fragments are mandatory — the official
  // curated-queries doc: "The node on each edge is a union, so you select
  // the concrete type with an inline fragment. Most fields return a single
  // member." Union memberships from the live SDL
  // (ichanjr4.atlassian.net/gateway/api/graphql/twg/schema, crawled
  // 2026-12-06 19:08 UTC): ConfluencePageContributorsResponse =
  // AtlassianUser, ConfluencePageOwnersResponse = AtlassianUser,
  // AtlassianUserInTeamsResponse = AtlassianTeam,
  // AtlassianTeamMembersResponse = AtlassianUser,
  // AtlassianUserAssignedJiraWorkItemsResponse = JiraWorkItem.
  assert.match(QUERIES.pageContributors, /\.\.\. on AtlassianUser \{ id accountId name \}/);
  assert.match(QUERIES.pageOwners, /\.\.\. on AtlassianUser \{ id accountId name \}/);
  assert.match(QUERIES.teamMembers, /\.\.\. on AtlassianUser \{ id accountId name \}/);
  assert.match(QUERIES.userInTeams, /\.\.\. on AtlassianTeam \{ id displayName \}/);
  assert.match(QUERIES.userAssignedWork, /\.\.\. on JiraWorkItem \{ id key summary status \{ name \} \}/);
  for (const [name, q] of Object.entries(QUERIES)) {
    assert.match(q, /node \{ \.\.\. on /, `${name} must select node fields via an inline fragment`);
    assert.doesNotMatch(q, /node \{ (id|displayName|title)/, `${name} must not select fields directly on the union node`);
  }
});

test('queries never request a field the concrete type does not have', () => {
  // REGRESSION (round 5): even WITH fragments, the v2.4.0 field names were
  // wrong — AtlassianUser has NO displayName (live SDL `type AtlassianUser
  // implements Node & User`: accountId: ID!, email, id: ID!, name) and
  // JiraWorkItem has NO title (live SDL `type JiraWorkItem implements Node
  // & WorkItem`: assignee, createdAt, description, dueAt, id, issueId,
  // issueType, key, reporter, resolvedAt, startedAt, status, summary,
  // webUrl). Fragments alone would NOT have fixed contributors/owners/
  // members (displayName) or assigned work (title) — the field names had
  // to change too. Only the teams query was fragment-only-fixable
  // (AtlassianTeam DOES have id + displayName, SDL + official
  // object-type page, both verified firsthand).
  for (const q of [QUERIES.pageContributors, QUERIES.pageOwners, QUERIES.teamMembers]) {
    assert.doesNotMatch(q, /displayName/);
  }
  assert.doesNotMatch(QUERIES.userAssignedWork, /title/);
});

test('normalizeUserNode prefers accountId and maps name to displayName', () => {
  // Live SDL shape of an AtlassianUser node: { id: ARI, accountId, name }.
  assert.deepEqual(
    normalizeUserNode({ id: 'ari:cloud:identity::user/u1', accountId: 'u1', name: 'Ana' }),
    { accountId: 'u1', displayName: 'Ana', id: 'ari:cloud:identity::user/u1' },
  );
  // Legacy REST-holder shape ({ id: ARI, displayName }) keeps working.
  assert.deepEqual(
    normalizeUserNode({ id: 'ari:cloud:identity::user/u9', displayName: 'Citra' }),
    { accountId: 'u9', displayName: 'Citra', id: 'ari:cloud:identity::user/u9' },
  );
  assert.equal(normalizeUserNode(null), null);
  assert.equal(normalizeUserNode({}), null);
});

test('buildReviewerCandidates maps SDL-shaped user nodes (accountId + name)', () => {
  // REGRESSION (round 5): the live graph returns AtlassianUser nodes as
  // { id: ARI, accountId, name } — v2.4.0 read node.displayName (undefined
  // on this type) and showed the raw accountId instead of the person's
  // name. A node whose id is not an ARI must still resolve via accountId.
  const cands = buildReviewerCandidates({
    contributors: [{ id: 'ari:cloud:identity::user/u1', accountId: 'u1', name: 'Ana' }],
    teamMembers: [
      { id: 'ari:cloud:identity::user/u1', accountId: 'u1', name: 'Ana' },
      { id: 'some-opaque-id', accountId: 'u2', name: 'Budi' },
    ],
    assignedIssueHolders: [],
    ownerAccountId: 'owner1',
  });
  assert.equal(cands.length, 2);
  const ana = cands.find((c) => c.accountId === 'u1');
  const budi = cands.find((c) => c.accountId === 'u2');
  assert.equal(ana.displayName, 'Ana');
  assert.equal(ana.connections, 2);
  assert.equal(budi.displayName, 'Budi');
  assert.equal(budi.accountId, 'u2'); // NOT 'some-opaque-id'
});

test('graph-shaped nodes flow end to end: nodesOf + buildReviewerCandidates', () => {
  // The exact node shape the fixed queries return for page 327681-style
  // contributors: Relay edges whose node is an AtlassianUser fragment.
  const data = {
    confluencePageContributors: {
      edges: [
        { node: { id: 'ari:cloud:identity::user/712020:aaa', accountId: '712020:aaa', name: 'Muhammad Ikhsan' } },
        { node: { id: 'ari:cloud:identity::user/u2', accountId: 'u2', name: 'Budi' } },
      ],
    },
  };
  const nodes = nodesOf(data, 'confluencePageContributors');
  assert.equal(nodes.length, 2);
  const cands = buildReviewerCandidates({
    contributors: nodes,
    teamMembers: [],
    assignedIssueHolders: [],
    ownerAccountId: '712020:aaa',
  });
  assert.equal(cands.length, 2);
  assert.equal(cands.find((c) => c.accountId === 'u2').displayName, 'Budi');
  assert.equal(cands.find((c) => c.accountId === '712020:aaa').isOwner, true);
});

test('summarizeGraphCalls records EVERY query error separately (no masking)', () => {
  // REGRESSION (round 4): v2.3.0 kept only the first error
  // (`graphError || teams.error`), so the live log line showed only the
  // contributors FieldUndefined error while atlassianUserInTeams ALSO failed
  // (graphUsed=false proves it) — its error was invisible, and round 3
  // misread the line as "graph returns 0 nodes or is not called" because it
  // grepped for the string "Teamwork Graph query failed", which the code
  // never logs on this path. The e2e numbers below are the real ones from
  // forge logs 2026-12-06T18:51:14Z (page 327681).
  const fieldError =
    "Validation error (FieldUndefined@[confluencePageContributors]) : Field 'confluencePageContributors' in type 'Query' is undefined";
  const summary = summarizeGraphCalls({
    contributors: { status: 'error', count: 0, error: fieldError },
    teams: { status: 'error', count: 0, error: 'masked in v2.3.0 — unknown' },
    members: { status: 'skipped', count: 0, error: null },
  });
  assert.equal(summary.graphUsed, false);
  assert.equal(summary.graphError, fieldError);
  assert.match(summary.errorsFragment, /contributorsError=Validation error \(FieldUndefined@\[confluencePageContributors\]\)/);
  assert.match(summary.errorsFragment, /teamsError=masked in v2\.3\.0/);
  assert.match(summary.errorsFragment, /membersError=not attempted/);

  // Happy path: contributors ok, no teams (so members never attempted)
  // → graphUsed=true, no error at all.
  const okSummary = summarizeGraphCalls({
    contributors: { status: 'ok', count: 2, error: null },
    teams: { status: 'ok', count: 0, error: null },
    members: { status: 'skipped', count: 0, error: null },
  });
  assert.equal(okSummary.graphUsed, true);
  assert.equal(okSummary.graphError, null);
  assert.match(okSummary.errorsFragment, /contributorsError=none teamsError=none membersError=not attempted/);
});
