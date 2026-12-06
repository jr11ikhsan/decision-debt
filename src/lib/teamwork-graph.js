// Teamwork Graph (Preview) helpers for Decision Debt.
// Uses ONLY curated queries (no registration needed) via the BACKEND
// `api.asUser().requestGraph(query, variables)` (@forge/api) — the graph
// call lives in the resolver, not the UI. (An earlier draft used a
// `requestTeamworkGraph` bridge call; that export does not exist in the
// installed @forge/bridge 4.5.3 — verified against the installed package.)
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
 * Run one curated query. `requestFn` is the GraphQL caller — in production
 * `api.asUser().requestGraph` (backend, @forge/api), which returns an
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
