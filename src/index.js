// Decision Debt — Forge backend.
// Resolvers (UI), scheduled re-scoring trigger, and the Rovo action.
// Scoring is deterministic rules (src/lib/scoring.js). No Forge LLM is used
// anywhere. Teamwork Graph is queried HERE (api.asUser().requestTeamworkGraph,
// curated queries only — see src/lib/teamwork-graph.js); the trigger uses
// Jira/Confluence REST asApp() only (safe design: a trigger has no user
// principal, so no asUser()/graph calls there). NOTE (round 4): NEVER use
// api.asUser().requestGraph for Teamwork Graph — it posts to the Stargate
// /graphql endpoint, whose Query type has no Teamwork Graph curated fields
// (live error 2026-12-06T18:51:14Z).
import Resolver from '@forge/resolver';
import api, { storage, startsWith } from '@forge/api';
import { scoreDecision, suggestReviewer, rankDecisions, explainNoSuggestion } from './lib/scoring';
import {
  QUERIES,
  OPERATION_NAMES,
  nodesOf,
  runGraphQuery,
  graphRequestFn,
  summarizeGraphCalls,
  pageAri,
  userAri,
  buildReviewerCandidates,
} from './lib/teamwork-graph';
import {
  getIssue,
  getUser,
  getConfluencePage,
  searchDecisionPages,
  buildIssueEvidence,
  baselineForIssue,
  resolveOwnerDisplayName,
} from './lib/jira-confluence';

const KEY_PREFIX = 'decision:';
const keyFor = (pageId) => `${KEY_PREFIX}${pageId}`;

async function listDecisions() {
  const res = await storage.query().where('key', startsWith(KEY_PREFIX)).getMany();
  return (res.results || []).map((r) => r.value);
}

/** Recompute one decision's evidence + score with the given client. */
async function rescoreOne(client, decision, now) {
  const warnings = [];
  const evidence = {
    issues: [],
    ownerLeftTeam: false,
    pageEditedAfterDecision: false,
    pageLastModified: null,
    now,
  };
  for (const linked of decision.linkedIssues || []) {
    try {
      const current = await getIssue(client, linked.key);
      evidence.issues.push(buildIssueEvidence(linked.key, linked, current));
    } catch (err) {
      warnings.push(`Could not read ${linked.key}: ${err.message}`);
    }
  }
  try {
    const page = await getConfluencePage(client, decision.pageId);
    const lastModified = (page.version && page.version.createdAt) || null;
    evidence.pageLastModified = lastModified;
    evidence.pageEditedAfterDecision = Boolean(
      lastModified && decision.decidedAt && lastModified > decision.decidedAt,
    );
  } catch (err) {
    warnings.push(`Could not read Confluence page ${decision.pageId}: ${err.message}`);
  }
  // The getUser call below already ran on every rescore in v2.2.0 — but it
  // only read `owner.active` and threw the displayName away, which is why
  // the board showed the raw accountId. Keep the name from the real
  // GET /rest/api/3/user response (scope read:jira-user) and store it, so
  // the board + issue panel show "Muhammad Ikhsan" instead of the ID.
  // The console.log line is the live proof of the returned name: it lands
  // in `forge logs` on every rescore (hourly trigger + Re-score all).
  let ownerDisplayName = decision.ownerDisplayName || null;
  try {
    const owner = await getUser(client, decision.ownerAccountId);
    evidence.ownerLeftTeam = owner.active === false;
    if (owner.displayName) {
      ownerDisplayName = owner.displayName;
      console.log(
        `rescoreOne: page ${decision.pageId} owner ${decision.ownerAccountId} resolved to "${owner.displayName}" (GET /rest/api/3/user)`,
      );
    }
  } catch (err) {
    warnings.push(`Could not read owner ${decision.ownerAccountId}: ${err.message}`);
  }
  const result = scoreDecision(decision, evidence);
  const updated = {
    ...decision,
    ownerDisplayName,
    score: result.score,
    band: result.band,
    signals: result.signals,
    warnings,
    lastScoredAt: now,
  };
  await storage.set(keyFor(decision.pageId), updated);
  return updated;
}

const resolver = new Resolver();

/**
 * Backfill ownerDisplayName on read for decisions tracked before v2.3.0
 * (they were stored with ownerDisplayName null). Resolves via the Jira user
 * endpoint, persists the name once, and never throws — a failed lookup just
 * keeps the raw accountId as fallback. After the first enriched read, the
 * stored decision already has the name and no extra call happens.
 */
async function withOwnerNames(client, decisions) {
  const out = [];
  for (const d of decisions || []) {
    if (!d.ownerDisplayName && d.ownerAccountId) {
      const enriched = await resolveOwnerDisplayName(client, d);
      if (enriched !== d) {
        try {
          await storage.set(keyFor(d.pageId), enriched);
        } catch (err) {
          console.log(
            `withOwnerNames: could not persist owner name for page ${d.pageId}: ${err.message}`,
          );
        }
      }
      out.push(enriched);
    } else {
      out.push(d);
    }
  }
  return out;
}

resolver.define('getBoard', async () => {
  const decisions = await listDecisions();
  return rankDecisions(await withOwnerNames(api.asUser(), decisions));
});

resolver.define('getIssueDecisions', async ({ payload }) => {
  const { issueKey } = payload || {};
  if (!issueKey) throw new Error('issueKey is required');
  const decisions = await listDecisions();
  return rankDecisions(
    await withOwnerNames(
      api.asUser(),
      decisions.filter((d) => (d.linkedIssues || []).some((l) => l.key === issueKey)),
    ),
  );
});

resolver.define('getDecision', async ({ payload }) => {
  const { pageId } = payload || {};
  if (!pageId) throw new Error('pageId is required');
  const decision = await storage.get(keyFor(pageId));
  if (!decision) throw new Error(`Decision not tracked for page ${pageId}`);
  const [enriched] = await withOwnerNames(api.asUser(), [decision]);
  return enriched;
});

resolver.define('searchDecisionPages', async () => {
  const client = api.asUser();
  return searchDecisionPages(client);
});

resolver.define('trackDecision', async ({ payload }) => {
  const { pageId, decidedAt, ownerAccountId, ownerDisplayName, linkedIssueKeys } = payload || {};
  if (!pageId || !decidedAt || !ownerAccountId) {
    throw new Error('pageId, decidedAt and ownerAccountId are required');
  }
  const client = api.asUser();
  const page = await getConfluencePage(client, pageId);
  const baselines = [];
  for (const key of linkedIssueKeys || []) {
    const current = await getIssue(client, key);
    baselines.push(baselineForIssue(key, current));
  }
  const decision = {
    pageId: String(pageId),
    title: page.title,
    spaceKey: page.spaceId || null,
    webuiPath: (page._links && page._links.webui) || null,
    decidedAt,
    ownerAccountId,
    ownerDisplayName: ownerDisplayName || null,
    linkedIssues: baselines,
    status: 'open',
    lastReviewedAt: null,
    score: 0,
    band: 'Fresh',
    signals: [],
    suggestedReviewer: null,
    warnings: [],
    lastScoredAt: null,
  };
  await storage.set(keyFor(decision.pageId), decision);
  return rescoreOne(client, decision, new Date().toISOString());
});

resolver.define('markReviewed', async ({ payload }) => {
  const { pageId } = payload || {};
  if (!pageId) throw new Error('pageId is required');
  const decision = await storage.get(keyFor(pageId));
  if (!decision) throw new Error(`Decision not tracked for page ${pageId}`);
  const updated = { ...decision, lastReviewedAt: new Date().toISOString() };
  await storage.set(keyFor(pageId), updated);
  return rescoreOne(api.asUser(), updated, new Date().toISOString());
});

resolver.define('rescoreDecision', async ({ payload }) => {
  const { pageId } = payload || {};
  if (!pageId) throw new Error('pageId is required');
  const decision = await storage.get(keyFor(pageId));
  if (!decision) throw new Error(`Decision not tracked for page ${pageId}`);
  return rescoreOne(api.asUser(), decision, new Date().toISOString());
});

/**
 * Compute + store a reviewer suggestion. Teamwork Graph is queried HERE
 * (backend, `api.asUser().requestTeamworkGraph` — curated queries only) with the
 * page/owner ARIs; the UI only passes pageId + cloudId. Candidates =
 * page contributors ∪ owner's team members ∪ assignees of the linked
 * issues (the last group comes from the REST baselines stored at track
 * time, so the suggestion still works when the graph is unavailable).
 * Returns { suggestion, candidates, graphUsed, reason, graphError }.
 * `reason` (see explainNoSuggestion in scoring.js) is null when a
 * suggestion exists, otherwise 'graph-error' | 'no-candidates' |
 * 'only-owner' — the UI renders it as an honest explanation instead of a
 * bare "not computed yet". The console.log line below is the live proof
 * for the diagnosis: it records the real node counts returned by the graph
 * queries AND each query's error separately (grep `forge logs` for
 * "suggestReviewerFor: page <id>"). ROUND 4 FIX: v2.3.0 called
 * requestGraph (Stargate endpoint — wrong schema, every query failed with
 * FieldUndefined) and kept only the FIRST error, hiding the
 * atlassianUserInTeams failure; both are fixed here.
 */
resolver.define('suggestReviewerFor', async ({ payload }) => {
  const { pageId, cloudId } = payload || {};
  if (!pageId) throw new Error('pageId is required');
  const decision = await storage.get(keyFor(pageId));
  if (!decision) throw new Error(`Decision not tracked for page ${pageId}`);
  const client = api.asUser();
  const graph = { contributors: [], teamMembers: [], assignedIssueHolders: [] };
  // Per-query outcomes — each recorded separately. v2.3.0 kept only the
  // first error (`graphError || teams.error`), which hid the fact that
  // atlassianUserInTeams ALSO failed on the live run (graphUsed=false).
  const outcomes = {
    contributors: { status: 'skipped', count: 0, error: null },
    teams: { status: 'skipped', count: 0, error: null },
    members: { status: 'skipped', count: 0, error: null },
  };
  if (cloudId) {
    let requestGraph = null;
    try {
      // Throws when the installed @forge/api has no requestTeamworkGraph
      // (< 6): the graph cannot run at all. Record that as the error for
      // every query (do NOT fall back to requestGraph — the wrong endpoint)
      // and keep going with the REST-derived holders below.
      requestGraph = graphRequestFn(client);
    } catch (err) {
      const msg = String((err && err.message) || err);
      outcomes.contributors = { status: 'error', count: 0, error: msg };
      outcomes.teams = { status: 'error', count: 0, error: msg };
      outcomes.members = { status: 'error', count: 0, error: msg };
    }
    if (requestGraph) {
      const contrib = await runGraphQuery(
        requestGraph,
        QUERIES.pageContributors,
        { id: pageAri(cloudId, pageId), first: 25 },
        OPERATION_NAMES.pageContributors,
      );
      if (contrib.ok) {
        graph.contributors = nodesOf(contrib.data, 'confluencePageContributors');
        outcomes.contributors = { status: 'ok', count: graph.contributors.length, error: null };
      } else {
        outcomes.contributors = { status: 'error', count: 0, error: contrib.error };
      }
      const teams = await runGraphQuery(
        requestGraph,
        QUERIES.userInTeams,
        { userId: userAri(decision.ownerAccountId), first: 25 },
        OPERATION_NAMES.userInTeams,
      );
      const teamNodes = teams.ok ? nodesOf(teams.data, 'atlassianUserInTeams') : [];
      if (teams.ok) {
        outcomes.teams = { status: 'ok', count: teamNodes.length, error: null };
      } else {
        outcomes.teams = { status: 'error', count: 0, error: teams.error };
      }
      if (teamNodes.length > 0) {
        const members = await runGraphQuery(
          requestGraph,
          QUERIES.teamMembers,
          { teamAri: teamNodes[0].id, first: 25 },
          OPERATION_NAMES.teamMembers,
        );
        if (members.ok) {
          graph.teamMembers = nodesOf(members.data, 'atlassianTeamMembers');
          outcomes.members = { status: 'ok', count: graph.teamMembers.length, error: null };
        } else {
          outcomes.members = { status: 'error', count: 0, error: members.error };
        }
      }
    }
  }
  graph.assignedIssueHolders = (decision.linkedIssues || [])
    .filter((l) => l.assigneeAccountId)
    .map((l) => ({
      id: userAri(l.assigneeAccountId),
      displayName: l.assigneeDisplayName || l.assigneeAccountId,
    }));
  const candidates = buildReviewerCandidates({
    contributors: graph.contributors,
    teamMembers: graph.teamMembers,
    assignedIssueHolders: graph.assignedIssueHolders,
    ownerAccountId: decision.ownerAccountId,
  });
  const suggestion = suggestReviewer(candidates);
  const { graphUsed, graphError, errorsFragment } = summarizeGraphCalls(outcomes);
  const reason = explainNoSuggestion({ candidates, graphError });
  const eligibleCount = candidates.filter((c) => !c.isOwner).length;
  console.log(
    `suggestReviewerFor: page ${pageId} hasCloudId=${Boolean(cloudId)} contributors=${graph.contributors.length} teamMembers=${graph.teamMembers.length} assignedHolders=${graph.assignedIssueHolders.length} candidates=${candidates.length} eligible=${eligibleCount} graphUsed=${graphUsed} graphError=${graphError || 'none'} ${errorsFragment} suggestion=${suggestion ? suggestion.displayName : 'none'} reason=${reason || 'none'}`,
  );
  const updated = {
    ...decision,
    suggestedReviewer: suggestion,
    suggestionReason: reason,
    suggestionGraphError: graphError,
    suggestionGraphErrors: {
      contributors: outcomes.contributors.error,
      teams: outcomes.teams.error,
      members: outcomes.members.error,
    },
    // Persisted (round 4): the detail view reads selected.graphUsed to
    // qualify a suggestion ("from linked issues only"); before this the
    // flag lived only in the invoke response and was lost on reload.
    graphUsed,
    suggestionAttemptedAt: new Date().toISOString(),
  };
  await storage.set(keyFor(pageId), updated);
  return { suggestion, candidates, graphUsed, reason, graphError };
});

export const handler = resolver.getDefinitions();

/** Scheduled trigger (interval: hour): re-score every open decision as the app. */
export async function rescoreDecisions() {
  const decisions = await listDecisions();
  const open = decisions.filter((d) => d.status === 'open' || d.status === 'under-review');
  if (open.length === 0) return { rescored: 0 };
  const client = api.asApp();
  const now = new Date().toISOString();
  let rescored = 0;
  for (const decision of open) {
    try {
      await rescoreOne(client, decision, now);
      rescored += 1;
    } catch (err) {
      // One bad decision must not block the rest; the next run retries it.
      console.log(`rescore failed for page ${decision.pageId}: ${err.message}`);
    }
  }
  return { rescored, total: open.length };
}

/**
 * Rovo action (actionVerb GET): return the stored expiry signals for one
 * decision page. The agent never queries the graph directly — it reads what
 * the app already computed and stored.
 */
export async function getDecisionSignals(event) {
  const pageId = (event && (event.pageId || (event.inputs && event.inputs.pageId))) || null;
  if (!pageId) {
    return { found: false, message: 'No Confluence page ID was provided.' };
  }
  const decision = await storage.get(keyFor(String(pageId)));
  if (!decision) {
    return {
      found: false,
      message: `Page ${pageId} is not tracked by Decision Debt yet. Track it from the Decision Debt board first.`,
    };
  }
  return {
    found: true,
    title: decision.title,
    score: decision.score,
    band: decision.band,
    decidedAt: decision.decidedAt,
    lastReviewedAt: decision.lastReviewedAt,
    lastScoredAt: decision.lastScoredAt,
    signals: (decision.signals || []).map((s) => `${s.detail} (+${s.points})`),
    suggestedReviewer: decision.suggestedReviewer,
    linkedIssueKeys: (decision.linkedIssues || []).map((l) => l.key),
  };
}
