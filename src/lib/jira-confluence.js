// Jira + Confluence REST helpers for Decision Debt (backend).
// All functions take an `api` client: `api.asUser()` from resolvers, or
// `api.asApp()` from the scheduled trigger. Only endpoints verified in the
// Forge research (developer.atlassian.com, 6 Dec 2026) are used.
import api, { route } from '@forge/api';

const DONE_NAMES = new Set(['Done', 'Closed', 'Resolved', 'Complete', 'DONE', 'CLOSED']);

const PRIORITY_RANK = { Lowest: 1, Low: 2, Medium: 3, High: 4, Highest: 5 };

export function priorityRank(name) {
  return PRIORITY_RANK[name] || 3;
}

async function getJson(res, what) {
  if (!res.ok) {
    throw new Error(`${what} failed: HTTP ${res.status}`);
  }
  return res.json();
}

/** One Jira issue with changelog expansion. */
export async function getIssue(client, key) {
  const res = await client.requestJira(
    route`/rest/api/3/issue/${key}?expand=changelog`,
    { headers: { Accept: 'application/json' } },
  );
  return getJson(res, `getIssue ${key}`);
}

/** Jira user record ({ accountId, displayName, active, ... }). */
export async function getUser(client, accountId) {
  const res = await client.requestJira(
    route`/rest/api/3/user?accountId=${accountId}`,
    { headers: { Accept: 'application/json' } },
  );
  return getJson(res, `getUser ${accountId}`);
}

/**
 * Owner display label for a decision: the resolved displayName when known,
 * otherwise the raw accountId. The board table + issue panel render this.
 * (v2.2.0 bug: the backend never populated `ownerDisplayName`, so the board
 * showed the raw accountId "712020:..." even though the frontend already
 * renders `d.ownerDisplayName || d.ownerAccountId`.)
 */
export function ownerLabel(decision) {
  if (!decision) return '';
  return decision.ownerDisplayName || decision.ownerAccountId || '';
}

/**
 * Resolve a decision owner's displayName via the Jira user endpoint
 * (GET /rest/api/3/user?accountId=... — returns { displayName, active, ... };
 * scope read:jira-user, declared in the manifest). Returns a NEW decision
 * object with ownerDisplayName set; on ANY failure returns the decision
 * unchanged (the caller keeps the raw accountId as fallback) and logs the
 * failure — a missing name must never break scoring or the board.
 */
export async function resolveOwnerDisplayName(client, decision) {
  if (!decision || decision.ownerDisplayName || !decision.ownerAccountId) return decision;
  try {
    const user = await getUser(client, decision.ownerAccountId);
    const name = (user && user.displayName) || null;
    console.log(
      `resolveOwnerDisplayName: ${decision.ownerAccountId} -> ${name || '(no displayName returned)'}`,
    );
    return name ? { ...decision, ownerDisplayName: name } : decision;
  } catch (err) {
    console.log(
      `resolveOwnerDisplayName: could not read owner ${decision.ownerAccountId}: ${err.message}`,
    );
    return decision;
  }
}

/** One Confluence page (v2 API): id, title, status, version.createdAt, spaceId. */
export async function getConfluencePage(client, pageId) {
  const res = await client.requestConfluence(
    route`/wiki/api/v2/pages/${pageId}`,
    { headers: { Accept: 'application/json' } },
  );
  return getJson(res, `getConfluencePage ${pageId}`);
}

/** One Confluence page's labels (v1 API, direct read — not search-indexed). */
export async function getPageLabels(client, pageId) {
  const res = await client.requestConfluence(
    route`/wiki/rest/api/content/${pageId}?expand=metadata.labels`,
    { headers: { Accept: 'application/json' } },
  );
  const body = await getJson(res, `getPageLabels ${pageId}`);
  const labels = (body.metadata && body.metadata.labels && body.metadata.labels.results) || [];
  return labels.map((l) => l.name).filter(Boolean);
}

/**
 * Confluence pages labelled as decisions (CQL). Returns [{ id, title }].
 * Primary: CQL `label=decision AND type=page`. Fallback: the label index
 * can lag a freshly added label, so if the primary query returns nothing,
 * list recent pages (`type=page`) and verify each page's labels with a
 * direct read (getPageLabels), which does not depend on the label index.
 * A failed primary query is NOT hidden as "no results": the fallback runs
 * once, and if it fails too the primary error is rethrown so a scope
 * problem (e.g. missing search:confluence) surfaces as an error banner
 * instead of an empty list. Progress is console.log'd for `forge logs`.
 */
export async function searchDecisionPages(client) {
  try {
    const res = await client.requestConfluence(
      route`/wiki/rest/api/content/search?cql=label%3Ddecision%20AND%20type%3Dpage&limit=25`,
      { headers: { Accept: 'application/json' } },
    );
    const body = await getJson(res, 'searchDecisionPages');
    const found = (body.results || []).map((p) => ({ id: String(p.id), title: p.title }));
    console.log(`searchDecisionPages: label CQL returned ${found.length} page(s)`);
    if (found.length > 0) return found;
  } catch (err) {
    console.log(`searchDecisionPages: label CQL failed (${err.message}); trying fallback`);
    try {
      return await searchDecisionPagesFallback(client);
    } catch {
      throw err;
    }
  }
  return searchDecisionPagesFallback(client);
}

async function searchDecisionPagesFallback(client) {
  const res = await client.requestConfluence(
    route`/wiki/rest/api/content/search?cql=type%3Dpage&limit=25`,
    { headers: { Accept: 'application/json' } },
  );
  const body = await getJson(res, 'searchDecisionPages fallback');
  const candidates = body.results || [];
  const found = [];
  for (const p of candidates) {
    try {
      const labels = await getPageLabels(client, String(p.id));
      if (labels.includes('decision')) found.push({ id: String(p.id), title: p.title });
    } catch (err) {
      console.log(
        `searchDecisionPages fallback: could not read labels for page ${p.id}: ${err.message}`,
      );
    }
  }
  console.log(
    `searchDecisionPages: fallback checked ${candidates.length} page(s), ${found.length} labelled 'decision'`,
  );
  return found;
}

/**
 * Was this issue reopened after being Done?
 * Heuristic (documented): a changelog status change whose `from` is a known
 * Done name and whose `to` is not one — or, more robustly, the baseline
 * comparison in buildIssueEvidence (statusCategory done -> not done).
 */
export function changelogShowsReopen(changelog) {
  const histories = (changelog && changelog.histories) || [];
  for (const h of histories) {
    for (const item of h.items || []) {
      if (item.field === 'status' && DONE_NAMES.has(item.fromString) && !DONE_NAMES.has(item.toString)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Build the scoring evidence for one linked issue from its current state
 * and the baselines stored when the decision was tracked.
 */
export function buildIssueEvidence(key, baseline, current) {
  const fields = current.fields || {};
  const statusCategory = fields.status && fields.status.statusCategory && fields.status.statusCategory.key;
  const reopened =
    (baseline.statusCategory === 'done' && statusCategory && statusCategory !== 'done') ||
    changelogShowsReopen(current.changelog);
  const currentDue = fields.duedate || null;
  const dueDatePushed = Boolean(baseline.dueDate && currentDue && currentDue > baseline.dueDate);
  const currentPriority = (fields.priority && fields.priority.name) || null;
  const priorityRaised =
    Boolean(baseline.priority && currentPriority) &&
    priorityRank(currentPriority) > priorityRank(baseline.priority);
  const labels = fields.labels || [];
  const blocked = labels.includes('blocked') || labels.includes('impediment');
  return {
    key,
    reopened,
    reopenedAt: null,
    dueDatePushed,
    dueDateOld: baseline.dueDate || null,
    dueDateNew: currentDue,
    priorityRaised,
    priorityOld: baseline.priority || null,
    priorityNew: currentPriority,
    blocked,
  };
}

/** Baselines to store when a decision is first tracked. */
export function baselineForIssue(key, current) {
  const fields = current.fields || {};
  return {
    key,
    statusCategory: (fields.status && fields.status.statusCategory && fields.status.statusCategory.key) || null,
    statusName: (fields.status && fields.status.name) || null,
    dueDate: fields.duedate || null,
    priority: (fields.priority && fields.priority.name) || null,
    assigneeAccountId: (fields.assignee && fields.assignee.accountId) || null,
    assigneeDisplayName: (fields.assignee && fields.assignee.displayName) || null,
  };
}

export { api };
