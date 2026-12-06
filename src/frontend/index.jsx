// Decision Debt — Forge UI (UI Kit 2, @forge/react 12.6.0).
// Three views by extension type: Jira global page (board), Jira issue panel
// (decisions linked to this issue), Confluence macro (score for this page).
// Context comes from `view.getContext()` (@forge/bridge 7.4.0).
// Teamwork Graph is queried server-side (resolver, api.asUser().requestTeamworkGraph);
// this file never touches the graph. (Round 4: the resolver used to call
// api.asUser().requestGraph — the Stargate endpoint, wrong schema — see
// src/lib/teamwork-graph.js. The UI never called the graph directly.)
// Rovo is optional: the agent is reachable from Rovo Chat (see the hint in
// the detail view); there is no rovo.open() in @forge/bridge, so the UI
// does not fake a button.
// No Forge LLM is used anywhere.
//
// API-DRIFT WARNING (Dec 2026): this file MUST use the current @forge/react
// API. An earlier version was written against @forge/react 1.1.0, whose API
// (TextField with capital F, Button with a `text` prop, StatusLozenge,
// Table/Head/Row/Cell, Form submitButtonText, SectionMessage "info")
// does NOT match what the live Forge platform renders: the track form
// crashed with "encountered unknown component TextField" and every Button
// rendered without a label, so no decision could ever be tracked. The
// current API (verified against @forge/react 12.6.0 + the live docs):
//   - `Textfield` (lowercase f), label via a separate <Label> element;
//   - Button label is children, `isDisabled` (not `disabled`), appearances
//     'default' | 'primary' | 'subtle' | 'warning' | 'danger';
//   - `Lozenge` with children (not StatusLozenge with a `text` prop);
//   - `DynamicTable` with head/rows (not Table/Head/Row/Cell);
//   - Form via FormHeader/Section/Footer + a submit Button type="submit"
//     (no submitButtonText prop); form fields are CONTROLLED with useState
//     — do NOT use the `useForm` hook (see the setValue lesson below).
//   - SectionMessage appearance "information" (not "info").
// src/frontend/api-surface.test.js pins all of this; do not reintroduce
// the 1.x names.
//
// setValue LESSON (7 Des 2026, v2.1.0 crash): @forge/react 12.6.0's
// useForm() does NOT return setValue — its return object is exactly
// { getFieldId, register, formState, handleSubmit, getValues, trigger,
// clearErrors } (verified in node_modules/@forge/react/out/hooks/useForm.js
// + useForm.d.ts). v2.1.0 destructured `setValue` from it (undefined) and
// called it in a useEffect to prefill the page ID; the effect threw
// "setValue is not a function" right after the first paint and the Forge
// reconciler unmounted the whole app with NO error screen — clicking
// "Track a decision" killed the board 7/7 times in two cloud browsers.
// The prefill is now a plain setState in a useEffect, which cannot throw.
// Error boundaries cannot save this app either: the Forge reconciler
// exposes no getDerivedStateFromError/componentDidCatch (verified by grep
// over node_modules/@forge/react/out), so render/effect errors are fatal
// by platform design — the only defense is to never throw in render or
// effects, and to try/catch every invoke (all handlers here do that).

import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Text,
  Heading,
  Button,
  Box,
  SectionMessage,
  Lozenge,
  Form,
  FormHeader,
  FormSection,
  FormFooter,
  Label,
  RequiredAsterisk,
  Textfield,
  UserPicker,
  DynamicTable,
} from '@forge/react';
import { invoke, view, router } from '@forge/bridge';
import { syncSelectedAfterRefresh } from './selection.js';
import { formatScoredAt } from './format.js';

const BAND_APPEARANCE = { Fresh: 'success', Aging: 'inprogress', Stale: 'moved', Critical: 'removed' };

// The track form is FULLY CONTROLLED with useState — no useForm (see the
// setValue lesson in the file header). The page-ID prefill (defaultPageId,
// set by "Use this page" / "Track this page") is a plain setState in a
// useEffect, which cannot throw. The owner picker is controlled via local
// state (its onChange returns a UserPickerValue with .id); the submit
// handler reads the owner from that state.
function TrackForm({ defaultPageId, defaultOwnerAccountId, busy, onTrack }) {
  const [pageId, setPageId] = useState(defaultPageId || '');
  const [decidedAt, setDecidedAt] = useState('');
  const [issueKeys, setIssueKeys] = useState('');
  const [ownerAccountId, setOwnerAccountId] = useState(defaultOwnerAccountId || '');

  useEffect(() => {
    setPageId(defaultPageId || '');
  }, [defaultPageId]);

  function submit() {
    return onTrack({ pageId, decidedAt, issueKeys }, ownerAccountId);
  }

  return (
    <Form onSubmit={submit}>
      <FormHeader title="Track a decision">
        Required fields are marked with an asterisk <RequiredAsterisk />
      </FormHeader>
      <FormSection>
        <Label labelFor="track-pageId">
          Confluence page ID <RequiredAsterisk />
        </Label>
        <Textfield
          id="track-pageId"
          value={pageId}
          onChange={(event) => setPageId(fieldValue(event))}
          placeholder="e.g. 123456789"
          isRequired
        />
        <Label labelFor="track-decidedAt">
          Decision date (YYYY-MM-DD) <RequiredAsterisk />
        </Label>
        <Textfield
          id="track-decidedAt"
          value={decidedAt}
          onChange={(event) => setDecidedAt(fieldValue(event))}
          placeholder="e.g. 2026-12-01"
          isRequired
        />
        <Label labelFor="track-issueKeys">Linked Jira issue keys (comma-separated)</Label>
        <Textfield
          id="track-issueKeys"
          value={issueKeys}
          onChange={(event) => setIssueKeys(fieldValue(event))}
          placeholder="e.g. PROJ-123, PROJ-124"
        />
        <UserPicker
          name="ownerAccountId"
          label="Decision owner"
          defaultValue={defaultOwnerAccountId || undefined}
          isRequired
          onChange={(user) => setOwnerAccountId((user && user.id) || defaultOwnerAccountId || '')}
        />
      </FormSection>
      <FormFooter>
        <Button appearance="primary" type="submit" isDisabled={busy === 'track'}>
          {busy === 'track' ? 'Tracking…' : 'Track decision'}
        </Button>
      </FormFooter>
    </Form>
  );
}

// Forge Textfield onChange hands an event with target.value; tolerate a
// raw string too so the handler never throws on an unexpected shape.
function fieldValue(event) {
  if (event && event.target && typeof event.target.value === 'string') return event.target.value;
  if (typeof event === 'string') return event;
  return '';
}

function App() {
  const [context, setContext] = useState(null);
  const [decisions, setDecisions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [showTrack, setShowTrack] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchAttempted, setSearchAttempted] = useState(false);
  const [trackPageId, setTrackPageId] = useState('');

  const extension = (context && context.extension) || {};
  const extensionType = extension.type || '';
  const issueKey = (extension.issue && extension.issue.key) || '';
  const macroPageId = (extension.content && extension.content.id) || '';
  const siteUrl = (context && context.siteUrl) || '';
  const cloudId = (context && context.cloudId) || '';
  const accountId = (context && context.accountId) || '';

  async function load(ctx) {
    const ext = (ctx && ctx.extension) || {};
    const type = ext.type || '';
    const key = (ext.issue && ext.issue.key) || '';
    const pageId = (ext.content && ext.content.id) || '';
    setLoading(true);
    setError('');
    let fresh = [];
    try {
      if (type === 'jira:issuePanel' && key) {
        fresh = await invoke('getIssueDecisions', { issueKey: key });
      } else if (type === 'confluence:macro' && pageId) {
        try {
          fresh = [await invoke('getDecision', { pageId: String(pageId) })];
        } catch {
          fresh = [];
        }
      } else {
        fresh = await invoke('getBoard', {});
      }
      setDecisions(fresh);
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setLoading(false);
    }
    return fresh;
  }

  useEffect(() => {
    (async () => {
      try {
        const ctx = await view.getContext();
        setContext(ctx);
        await load(ctx);
      } catch (err) {
        setError(`Could not read the app context: ${String((err && err.message) || err)}`);
        setLoading(false);
      }
    })();
  }, []);

  function pageUrl(decision) {
    if (!decision.webuiPath || !siteUrl) return null;
    return `${siteUrl}${decision.webuiPath}`;
  }

  async function refreshAll() {
    setBusy('refresh');
    try {
      for (const d of decisions) {
        await invoke('rescoreDecision', { pageId: d.pageId });
      }
      // v2.2.0 bug: load() refreshed the board table but `selected` kept the
      // pre-rescore object, so the open detail view showed the stale score
      // (21) until a full page reload while the table already showed 61.
      // Sync the open detail with the fresh list (selection.js).
      const fresh = await load(context);
      if (selected) setSelected(syncSelectedAfterRefresh(selected, fresh));
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setBusy('');
    }
  }

  async function markReviewed(decision) {
    setBusy(`review-${decision.pageId}`);
    try {
      const updated = await invoke('markReviewed', { pageId: decision.pageId });
      setDecisions(decisions.map((d) => (d.pageId === decision.pageId ? updated : d)));
      setSelected(updated);
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setBusy('');
    }
  }

  async function suggestReviewer(decision) {
    setBusy(`suggest-${decision.pageId}`);
    try {
      const res = await invoke('suggestReviewerFor', { pageId: decision.pageId, cloudId: cloudId || undefined });
      const updated = {
        ...decision,
        suggestedReviewer: res.suggestion,
        graphUsed: res.graphUsed,
        suggestionReason: res.reason || null,
        suggestionGraphError: res.graphError || null,
      };
      setDecisions(decisions.map((d) => (d.pageId === decision.pageId ? updated : d)));
      setSelected(updated);
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setBusy('');
    }
  }

  async function findDecisionPages() {
    setBusy('find');
    try {
      setSearchResults(await invoke('searchDecisionPages', {}));
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setSearchAttempted(true);
      setBusy('');
    }
  }

  async function trackDecision(formData, ownerAccountId) {
    const pageId = String((formData && formData.pageId) || '').trim();
    const decidedAt = String((formData && formData.decidedAt) || '').trim();
    const owner = String(ownerAccountId || '').trim() || accountId;
    const issueKeys = String((formData && formData.issueKeys) || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pageId || !decidedAt || !owner) {
      setError('Page ID, decision date and owner are required.');
      return;
    }
    setBusy('track');
    try {
      const created = await invoke('trackDecision', { pageId, decidedAt, ownerAccountId: owner, linkedIssueKeys: issueKeys });
      setDecisions((prev) => [created, ...prev.filter((d) => d.pageId !== created.pageId)]);
      setSelected(created);
      setShowTrack(false);
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setBusy('');
    }
  }

  if (loading) {
    return <Box><Text>Loading decisions…</Text></Box>;
  }

  const isBoard = extensionType !== 'jira:issuePanel' && extensionType !== 'confluence:macro';
  const isMacro = extensionType === 'confluence:macro';

  return (
    <Box>
      <Heading size="large">Decision Debt</Heading>
      {error && (
        <SectionMessage title="Something went wrong" appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {decisions.length === 0 && (
        <SectionMessage title="No decisions tracked yet" appearance="information">
          <Text>
            Track a Confluence decision page (label it “decision” in Confluence) and link its Jira issues.
            Decision Debt scores it whenever a supporting issue is reopened, a due date slips, a priority rises,
            or the owner leaves the team.
          </Text>
        </SectionMessage>
      )}

      {isBoard && (
        <Box>
          <Button appearance="primary" onClick={() => setShowTrack(!showTrack)}>
            {showTrack ? 'Hide track form' : 'Track a decision'}
          </Button>
          <Button appearance="default" onClick={findDecisionPages} isDisabled={busy === 'find'}>
            {busy === 'find' ? 'Searching…' : 'Find decision pages'}
          </Button>
          <Button appearance="default" onClick={refreshAll} isDisabled={busy === 'refresh'}>
            {busy === 'refresh' ? 'Re-scoring…' : 'Re-score all'}
          </Button>
        </Box>
      )}

      {isMacro && decisions.length === 0 && (
        <Button
          appearance="primary"
          onClick={() => { setTrackPageId(String(macroPageId)); setShowTrack(true); }}
        >
          Track this page as a decision
        </Button>
      )}

      {showTrack && (isBoard || isMacro) && (
        <Box>
          <TrackForm
            defaultPageId={trackPageId}
            defaultOwnerAccountId={accountId}
            busy={busy}
            onTrack={trackDecision}
          />
        </Box>
      )}

      {isBoard && searchAttempted && (
        <Box>
          {searchResults.length > 0 ? (
            <Box>
              <Text>Pages labelled “decision” in Confluence:</Text>
              {searchResults.map((p) => (
                <Box key={p.id}>
                  <Text>{p.title} (page {p.id})</Text>
                  <Button
                    appearance="subtle"
                    onClick={() => { setTrackPageId(String(p.id)); setShowTrack(true); }}
                  >
                    Use this page
                  </Button>
                </Box>
              ))}
            </Box>
          ) : (
            <Text>
              No pages labelled “decision” were found. You can still track a decision by pasting
              its Confluence page ID (for example 327681) into the form — open “Track a decision” above.
            </Text>
          )}
        </Box>
      )}

      {decisions.length > 0 && (
        <DynamicTable
          caption="Tracked decisions"
          head={{
            cells: [
              { key: 'decision', content: 'Decision' },
              { key: 'score', content: 'Score' },
              { key: 'band', content: 'Band' },
              { key: 'owner', content: 'Owner' },
              { key: 'scored', content: 'Last scored' },
            ],
          }}
          rows={decisions.map((d) => ({
            key: d.pageId,
            cells: [
              {
                key: 'decision',
                content: (
                  <Box>
                    <Button appearance="subtle" onClick={() => setSelected(d)}>{d.title}</Button>
                    <Text>Page {d.pageId} · {(d.linkedIssues || []).length} linked issue(s)</Text>
                  </Box>
                ),
              },
              { key: 'score', content: String(d.score) },
              {
                key: 'band',
                content: (
                  <Lozenge appearance={BAND_APPEARANCE[d.band] || 'default'}>{d.band}</Lozenge>
                ),
              },
              { key: 'owner', content: d.ownerDisplayName || d.ownerAccountId },
              { key: 'scored', content: d.lastScoredAt ? formatScoredAt(d.lastScoredAt) : '—' },
            ],
          }))}
        />
      )}

      {selected && (
        <Box>
          <Heading size="medium">{selected.title}</Heading>
          <Text>Score {String(selected.score)} · {selected.band} · decided {selected.decidedAt}</Text>
          <Text>Last scored {formatScoredAt(selected.lastScoredAt)}</Text>
          <Text>Owner {selected.ownerDisplayName || selected.ownerAccountId}</Text>
          {(selected.signals || []).length > 0 ? (
            selected.signals.map((s, i) => <Text key={i}>+{s.points} — {s.detail}</Text>)
          ) : (
            <Text>No expiry signals. This decision still looks fresh.</Text>
          )}
          {(selected.warnings || []).length > 0 && (
            <SectionMessage title="Some checks could not run" appearance="warning">
              {selected.warnings.map((w, i) => <Text key={i}>{w}</Text>)}
            </SectionMessage>
          )}
          <Text>
            Suggested new reviewer:{' '}
            {selected.suggestedReviewer
              ? `${selected.suggestedReviewer.displayName} (${selected.suggestedReviewer.connections} connection${selected.suggestedReviewer.connections === 1 ? '' : 's'}${selected.graphUsed === false ? ', from linked issues only — Teamwork Graph unavailable' : ' via Teamwork Graph'})`
              : selected.suggestionReason === 'graph-error'
                ? `could not be computed — Teamwork Graph returned an error: ${selected.suggestionGraphError || 'unknown error'}`
                : selected.suggestionReason === 'only-owner' || selected.suggestionReason === 'no-candidates'
                  ? 'no other teammates found — page contributors, team members and linked-issue assignees were checked and only the decision owner appears, so there is nobody else to suggest'
                  : 'not computed yet'}
          </Text>
          <Text>
            Rovo: ask the “Decision Debt Summarizer” agent in Rovo Chat — “What changed since decision “{selected.title}” (page {selected.pageId}) was made?” — it reads these stored signals.
          </Text>
          <Box>
            {pageUrl(selected) && (
              <Button appearance="default" onClick={() => router.open(pageUrl(selected))}>
                Open in Confluence
              </Button>
            )}
            <Button
              appearance="default"
              onClick={() => suggestReviewer(selected)}
              isDisabled={busy === `suggest-${selected.pageId}`}
            >
              {busy === `suggest-${selected.pageId}` ? 'Finding reviewer…' : 'Suggest reviewer (Teamwork Graph)'}
            </Button>
            <Button
              appearance="primary"
              onClick={() => markReviewed(selected)}
              isDisabled={busy === `review-${selected.pageId}`}
            >
              {busy === `review-${selected.pageId}` ? 'Recording…' : 'Mark reviewed'}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
