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

/** One Confluence page (v2 API): id, title, status, version.createdAt, spaceId. */
export async function getConfluencePage(client, pageId) {
  const res = await client.requestConfluence(
    route`/wiki/api/v2/pages/${pageId}`,
    { headers: { Accept: 'application/json' } },
  );
  return getJson(res, `getConfluencePage ${pageId}`);
}

/** Confluence pages labelled as decisions (CQL). Returns [{ id, title }]. */
export async function searchDecisionPages(client) {
  const res = await client.requestConfluence(
    route`/wiki/rest/api/content/search?cql=label%3Ddecision%20AND%20type%3Dpage&limit=25`,
    { headers: { Accept: 'application/json' } },
  );
  const body = await getJson(res, 'searchDecisionPages');
  return (body.results || []).map((p) => ({ id: String(p.id), title: p.title }));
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
