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

const USER_FIELDS = 'id displayName';

export const QUERIES = {
  pageContributors: `query PageContributors($id: ID!, $first: Int) {
    confluencePageContributors(id: $id, first: $first) {
      edges { node { ${USER_FIELDS} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  pageOwners: `query PageOwners($id: ID!, $first: Int) {
    confluencePageOwners(id: $id, first: $first) {
      edges { node { ${USER_FIELDS} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  userInTeams: `query UserInTeams($userId: ID!, $first: Int) {
    atlassianUserInTeams(userId: $userId, first: $first) {
      edges { node { id displayName } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  teamMembers: `query TeamMembers($teamAri: ID!, $first: Int) {
    atlassianTeamMembers(teamAri: $teamAri, first: $first) {
      edges { node { ${USER_FIELDS} } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  userAssignedWork: `query UserAssignedWork($userId: ID!, $first: Int) {
    atlassianUserAssignedJiraWorkItems(userId: $userId, first: $first) {
      edges { node { id title status { name } } }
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
    return (query, variables) => client.requestTeamworkGraph(query, variables);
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
 */
export async function runGraphQuery(requestFn, query, variables) {
  try {
    const res = await requestFn(query, variables);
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
 * Build reviewer candidates from graph results.
 * Each candidate: { accountId, displayName, connections, isOwner }.
 * Connection sources (each +1): page contributor, team member, holds a
 * linked issue. The stored owner is excluded from the pick (but kept in the
 * list with isOwner so the UI can explain why).
 */
export function buildReviewerCandidates({ contributors, teamMembers, assignedIssueHolders, ownerAccountId }) {
  const byId = new Map();
  const add = (node, source) => {
    if (!node || !node.id) return;
    const accountId = node.id.replace(/^ari:cloud:identity::user\//, '');
    const prev = byId.get(accountId) || {
      accountId,
      displayName: node.displayName || accountId,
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
