// Teamwork Graph (Preview) helpers for Decision Debt.
// Uses ONLY curated queries (no registration needed) via the BACKEND
// `api.asUser().requestTeamworkGraph(query, variables)` (@forge/api >= 6)
// — the documented Forge backend call for the Teamwork Graph API
// (developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/,
// every backend example on that page). The graph call lives in the
// resolver, not the UI. (An earlier draft used a `requestTeamworkGraph`
// bridge call; that export does not exist in the installed @forge/bridge
// 4.5.3 — verified against the installed package. It DOES exist in the
// installed @forge/bridge 7.4.0, but the backend route below is kept.)
//
// ENDPOINT WARNING (round 4, 7 Des 2026) — DO NOT call requestGraph for
// Teamwork Graph. `api.asUser().requestGraph` posts to the STARGATE
// /graphql endpoint (verified in @forge/api 4.3.0 out/api/fetch.js:
// requestGraph wraps __fetchProduct({provider:'user', remote:'stargate'})
// and posts '/graphql'), whose Query type has NONE of the Teamwork Graph
// curated fields. v2.3.0 called requestGraph and every graph query failed
// with "Field 'confluencePageContributors' in type 'Query' is undefined"
// (forge logs 2026-12-06T18:51:14Z, page 327681) — the FIELD NAME was
// never wrong (the official curated-queries table lists
// confluencePageContributors, "Users who contributed to a page", id: ID!;
// changelog 15 Oct 2026 names it as a Preview capability). The fix is the
// endpoint: requestTeamworkGraph posts to '/graphql/twg' (verified in
// @forge/api 6.4.3 out/api/fetch.js:151). requestTeamworkGraph exists in
// @forge/api >= 6 only (absent in 5.3.0, present in 6.4.3, asUser-only) —
// graphRequestFn() below throws loudly when it is missing instead of
// silently falling back to the wrong endpoint.
// IDs are ARIs. Every query returns a Relay connection (edges/node/pageInfo)
// with `first` capped at 25. A failed/empty graph call degrades gracefully:
// the caller falls back to REST-derived candidates — never a crash, never
// invented people.

/** Confluence page ARI: ari:cloud:confluence:{cloudId}:page/{pageId} */
export function pageAri(cloudId, pageId) {
  return `ari:cloud:confluence:${cloudId}:page/${pageId}`;
}

/** Atlassian user ARI: ari:cloud:identity::user/{accountId} */
export function userAri(accountId) {
  return `ari:cloud:identity::user/${accountId}`;
}

// SCHEMA WARNING (round 5, 7 Des 2026) — the node on every curated-query
// edge is a UNION, so fields MUST be selected through an inline fragment on
// the concrete type. v2.4.0 selected `id displayName` directly on the node
// and BOTH live queries failed with FieldUndefined against the *Response
// union type (forge logs 2026-12-07 19:06:12Z, page 327681):
//   Field 'id' in type 'ConfluencePageContributorsResponse' is undefined;
//   Field 'displayName' in type 'ConfluencePageContributorsResponse' is
//   undefined — and the same pair on 'AtlassianUserInTeamsResponse'.
// The official curated-queries doc states it plainly
// (developer.atlassian.com/platform/teamwork-graph/curated-queries/):
// "The node on each edge is a union, so you select the concrete type with
// an inline fragment. Most fields return a single member."
// A SECOND defect hid behind the first: even inside a fragment, the v2.4.0
// field names were wrong. The LIVE SDL for this exact site
// (https://ichanjr4.atlassian.net/gateway/api/graphql/twg/schema, fetched
// 2026-12-06 19:08 UTC — the docs themselves say "fetch the SDL... Do this
// rather than relying on the table above if you need certainty") says:
//   union ConfluencePageContributorsResponse = AtlassianUser
//   union ConfluencePageOwnersResponse = AtlassianUser
//   union AtlassianUserInTeamsResponse = AtlassianTeam
//   union AtlassianTeamMembersResponse = AtlassianUser
//   union AtlassianUserAssignedJiraWorkItemsResponse = JiraWorkItem
//   type AtlassianUser implements Node & User {
//     accountId: ID!  "Identifier for the Atlassian account user."
//     email: String
//     id: ID!  "Unique identifier for the Atlassian account user..."
//     name: String  "Display name of the Atlassian account user."
//   }
//   → AtlassianUser has NO displayName field. It has `name` (+ `accountId`).
//   type AtlassianTeam implements Node {
//     description: String
//     displayName: String  "Display name of the team"
//     id: ID!  "Unique identifier for the team..."
//     ...avatar/profile URLs, organizationId
//   }
//   → AtlassianTeam DOES have id + displayName (confirmed also by the
//   official Atlassian-team object-type page, same fields). The teams query
//   was fragment-only-fixable; the user queries were not.
//   type JiraWorkItem implements Node & WorkItem {
//     assignee, createdAt, description, dueAt, id: ID!, issueId,
//     issueType, key: String ("Jira issue key (e.g., "PROJ-123")"),
//     reporter, resolvedAt, startedAt, status: JiraWorkItemStatus,
//     summary: String ("Brief title or summary of the Jira issue."),
//     webUrl: URL
//   }
//   → JiraWorkItem has NO title field. It has `summary` (+ `key`).
//   JiraWorkItemStatus has `name` ("Name of status. E.g. ... Done.").
//   type Query field args (same SDL): confluencePageContributors(after,
//   first, id: ID!), confluencePageOwners(after, first, id: ID!),
//   atlassianUserInTeams(after, first, userId: ID!),
//   atlassianTeamMembers(after, first, teamAri: ID!),
//   atlassianUserAssignedJiraWorkItems(after, first, userId: ID!).
//   `first` defaults to and may not exceed 25 on every field.
// NO source had to be dropped: every response type gives a usable identity
// (AtlassianUser: accountId + name; AtlassianTeam: id ARI + displayName;
// JiraWorkItem: id + key + summary + status.name). The fix is fragments +
// the real field names — nothing guessed, nothing removed.

// OPERATION-NAME WARNING (round 6, 7 Des 2026) — every Teamwork Graph
// operation MUST carry an operation name of the shape
// `[company]_[operation]` (company >= 3 chars, operation >= 4 chars, max
// length 100). Live proof (forge logs 2026-12-06T19:15:25Z, page 327681):
// after the round-5 fragment fix the queries PASSED schema validation, but
// the endpoint rejected them as ANONYMOUS:
//   "You must set an operation name of the shape `[company]_[operation]`
//   with company >= 3 chars and operation >= 4 chars and max length 100"
// — on BOTH contributors and teams (members not attempted). The v2.5.0
// documents WERE named (`query PageContributors`, ...) but those names do
// not match the shape (no company_operation underscore), so the gateway
// refused them. The official docs name operations exactly this way:
// curated-queries examples `query companyName_assignedWork(...)` and
// `query companyName_recentWork(...)`; tutorial "Call the Teamwork Graph
// API" example `query companyName_userTeams(...)`.
// HOW the name reaches the server — TWO mechanisms, and the fix uses
// BOTH (the live error does not distinguish them, so neither is guessed):
// (a) the name declared in the document (`query <Name> { ... }`) — the
// tutorial's backend example passes `null` as operationName and relies on
// the document name; (b) the explicit `operationName` JSON field — the
// installed @forge/api 6.4.3 signature is
//   requestTeamworkGraph: (query, variables?, operationName?, extensions?,
//     headers?) => Promise<APIResponse>
// and out/api/fetch.js:151-158 forwards it into the POST body only when
// truthy (`...(operationName ? { operationName } : {})`). runGraphQuery
// takes the name as its 4th argument and graphRequestFn forwards it as
// the 3rd argument to requestTeamworkGraph. The name passed MUST equal
// the name declared in the document (a mismatch would make the server
// reject the operation as unknown) — the tests pin that consistency.
// Company is "decisiondebt" (12 chars) for every query here.
export const OPERATION_NAMES = {
  pageContributors: 'decisiondebt_pageContributors',
  pageOwners: 'decisiondebt_pageOwners',
  userInTeams: 'decisiondebt_userInTeams',
  teamMembers: 'decisiondebt_teamMembers',
  userAssignedWork: 'decisiondebt_userAssignedWork',
};

// Inline fragments on the concrete node type — REQUIRED, see the schema
// warning above. Field names are exactly the ones the live SDL gives each
// type: AtlassianUser → id + accountId + name (NO displayName);
// AtlassianTeam → id + displayName; JiraWorkItem → id + key + summary +
// status { name } (NO title).
const USER_FRAGMENT = '... on AtlassianUser { id accountId name }';
const TEAM_FRAGMENT = '... on AtlassianTeam { id displayName }';
const WORK_ITEM_FRAGMENT = '... on JiraWorkItem { id key summary status { name } }';

export const QUERIES = {
  pageContributors: `query decisiondebt_pageContributors($id: ID!, $first: Int) {
    confluencePageContributors(id: $id, first: $first) {
      edges { node { ${USER_FRAGMENT} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  pageOwners: `query decisiondebt_pageOwners($id: ID!, $first: Int) {
    confluencePageOwners(id: $id, first: $first) {
      edges { node { ${USER_FRAGMENT} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  userInTeams: `query decisiondebt_userInTeams($userId: ID!, $first: Int) {
    atlassianUserInTeams(userId: $userId, first: $first) {
      edges { node { ${TEAM_FRAGMENT} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  teamMembers: `query decisiondebt_teamMembers($teamAri: ID!, $first: Int) {
    atlassianTeamMembers(teamAri: $teamAri, first: $first) {
      edges { node { ${USER_FRAGMENT} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  userAssignedWork: `query decisiondebt_userAssignedWork($userId: ID!, $first: Int) {
    atlassianUserAssignedJiraWorkItems(userId: $userId, first: $first) {
      edges { node { ${WORK_ITEM_FRAGMENT} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
};

/** Pull the nodes out of a Relay connection field. Returns [] on any shape miss. */
export function nodesOf(data, field) {
  try {
    const edges = (data && data[field] && data[field].edges) || [];
    return edges.map((e) => e.node).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Return the Teamwork Graph request function for this client.
 * MUST be requestTeamworkGraph — the documented Forge backend call for the
 * Teamwork Graph API. requestGraph posts to the Stargate /graphql endpoint,
 * whose Query type has none of the Teamwork Graph curated fields (live
 * error 2026-12-06T18:51:14Z: Field 'confluencePageContributors' in type
 * 'Query' is undefined). Throws loudly when the method is absent
 * (@forge/api < 6) instead of silently falling back to the wrong endpoint.
 */
export function graphRequestFn(client) {
  if (client && typeof client.requestTeamworkGraph === 'function') {
    // Forward operationName as the 3rd argument (round 6): the installed
    // @forge/api 6.4.3 signature is
    //   requestTeamworkGraph(query, variables?, operationName?, ...)
    // and its wrapper puts `operationName` into the POST body only when
    // truthy. The TWG gateway requires the name (live error
    // 2026-12-06T19:15:25Z); the name MUST equal the operation declared in
    // the query document (see OPERATION_NAMES).
    return (query, variables, operationName) =>
      client.requestTeamworkGraph(query, variables, operationName);
  }
  throw new Error(
    'Teamwork Graph needs api.asUser().requestTeamworkGraph (added in @forge/api 6.x); ' +
      'the installed @forge/api only has requestGraph, which posts to the Stargate schema and ' +
      "cannot run Teamwork Graph curated queries (live error: Field 'confluencePageContributors' " +
      "in type 'Query' is undefined). Upgrade @forge/api to ^6.4.3 or later.",
  );
}

/**
 * Summarize the per-query outcomes of one suggestReviewerFor run.
 * Input: { contributors, teams, members } — each
 * { status: 'ok' | 'error' | 'skipped', count, error }.
 * Returns { graphUsed, graphError, errorsFragment }.
 * graphUsed is true when ANY query succeeded; graphError is the FIRST error
 * (kept for the UI's single-error display); errorsFragment names EVERY
 * query's error separately ("contributorsError=… teamsError=… membersError=…",
 * each "none" when that query succeeded, "not attempted" when it never ran).
 * WHY (round 4): v2.3.0 kept only the first error (`graphError || teams.error`),
 * so the live log line showed only the contributors FieldUndefined error
 * while atlassianUserInTeams ALSO failed (graphUsed=false proves it) — its
 * error was invisible, and round 3 misread the line as "graph returns 0
 * nodes or is not called" because it grepped for the string "Teamwork Graph
 * query failed", which this code path never logs. Always grep the
 * suggestReviewerFor line itself.
 */
export function summarizeGraphCalls({ contributors, teams, members }) {
  const results = { contributors, teams, members };
  const graphUsed = Object.values(results).some((r) => r && r.status === 'ok');
  const firstError = ['contributors', 'teams', 'members']
    .map((name) => results[name])
    .find((r) => r && r.status === 'error');
  const graphError = firstError ? firstError.error || 'unknown graph error' : null;
  const errorsFragment = ['contributors', 'teams', 'members']
    .map((name) => {
      const r = results[name];
      if (!r) return `${name}Error=unknown`;
      if (r.status === 'ok') return `${name}Error=none`;
      if (r.status === 'skipped') return `${name}Error=not attempted`;
      return `${name}Error=${r.error || 'unknown'}`;
    })
    .join(' ');
  return { graphUsed, graphError, errorsFragment };
}

/**
 * Run one curated query. `requestFn` is the GraphQL caller — in production
 * `api.asUser().requestTeamworkGraph` (backend, @forge/api >= 6), which returns an
 * APIResponse with a .json() method; tests inject a stub returning parsed
 * JSON. Returns { ok, data, error } — never throws for a graph failure.
 * `operationName` (round 6) is forwarded as the caller's 3rd argument: the
 * TWG gateway requires an operation name of shape `[company]_[operation]`
 * (live error 2026-12-06T19:15:25Z) and it must equal the operation
 * declared in `query` (see OPERATION_NAMES). Omitting it reproduces the
 * live error — the gateway does not infer the name from the document when
 * the document name does not match the shape.
 */
export async function runGraphQuery(requestFn, query, variables, operationName) {
  try {
    const res = await requestFn(query, variables, operationName);
    const body = res && typeof res.json === 'function' ? await res.json() : res;
    const data = (body && body.data) || body || {};
    if (data.errors && data.errors.length > 0) {
      return { ok: false, data: null, error: data.errors.map((e) => e.message).join('; ') };
    }
    return { ok: true, data, error: null };
  } catch (err) {
    return { ok: false, data: null, error: String((err && err.message) || err) };
  }
}

/**
 * Normalize one graph user node to the candidate identity shape
 * { accountId, displayName, id }. The live SDL gives an AtlassianUser node
 * as { id: ARI, accountId, name } — `accountId` is the canonical account
 * ID ("Identifier for the Atlassian account user", ID!) and `name` is the
 * display name, so both are preferred over parsing the ARI. The legacy
 * REST-holder shape { id: ARI, displayName } still normalizes the same way
 * (accountId stripped from the ARI, displayName kept). Returns null when
 * no usable identity can be derived — such a node is dropped, never
 * invented into a candidate.
 */
export function normalizeUserNode(node) {
  if (!node) return null;
  const accountId =
    node.accountId ||
    (node.id ? String(node.id).replace(/^ari:cloud:identity::user\//, '') : null);
  if (!accountId) return null;
  return {
    accountId,
    displayName: node.displayName || node.name || accountId,
    id: node.id || null,
  };
}

/**
 * Build reviewer candidates from graph results.
 * Each candidate: { accountId, displayName, connections, isOwner }.
 * Connection sources (each +1): page contributor, team member, holds a
 * linked issue. The stored owner is excluded from the pick (but kept in the
 * list with isOwner so the UI can explain why).
 */
export function buildReviewerCandidates({ contributors, teamMembers, assignedIssueHolders, ownerAccountId }) {
  const byId = new Map();
  const add = (node, source) => {
    const norm = normalizeUserNode(node);
    if (!norm) return;
    const { accountId, displayName } = norm;
    const prev = byId.get(accountId) || {
      accountId,
      displayName,
      connections: 0,
      sources: new Set(),
      isOwner: accountId === ownerAccountId,
    };
    if (!prev.sources.has(source)) {
      prev.sources.add(source);
      prev.connections += 1;
    }
    byId.set(accountId, prev);
  };
  (contributors || []).forEach((n) => add(n, 'contributor'));
  (teamMembers || []).forEach((n) => add(n, 'team-member'));
  (assignedIssueHolders || []).forEach((n) => add(n, 'assigned-issue'));
  return [...byId.values()]
    .map(({ sources, ...rest }) => rest)
    .sort((a, b) => b.connections - a.connections);
}
