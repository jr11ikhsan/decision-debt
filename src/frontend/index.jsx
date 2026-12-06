// Decision Debt — Forge UI (UI Kit 2, @forge/react 1.1.0).
// Three views by extension type: Jira global page (board), Jira issue panel
// (decisions linked to this issue), Confluence macro (score for this page).
// Context comes from `view.getContext()` (@forge/bridge) — there is no
// useProductContext hook in @forge/react 1.1.0.
// Teamwork Graph is queried server-side (resolver, api.asUser().requestGraph);
// this file never touches the graph. Rovo is optional: the agent is reachable
// from Rovo Chat (see the hint in the detail view); there is no rovo.open()
// in the installed @forge/bridge 4.5.3, so the UI does not fake a button.
// No Forge LLM is used anywhere. All components/props below were verified
// against the installed @forge/react types (Button takes `text`, not
// children; Table uses Head/Row/Cell; fields are uncontrolled and read
// from formData; StatusLozenge takes `text`).

import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Text,
  Heading,
  Button,
  Box,
  SectionMessage,
  Table,
  Head,
  Row,
  Cell,
  StatusLozenge,
  Form,
  TextField,
  UserPicker,
} from '@forge/react';
import { invoke, view, router } from '@forge/bridge';

const BAND_APPEARANCE = { Fresh: 'success', Aging: 'inprogress', Stale: 'moved', Critical: 'removed' };

function App() {
  const [context, setContext] = useState(null);
  const [decisions, setDecisions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [showTrack, setShowTrack] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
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
    try {
      if (type === 'jira:issuePanel' && key) {
        setDecisions(await invoke('getIssueDecisions', { issueKey: key }));
      } else if (type === 'confluence:macro' && pageId) {
        try {
          setDecisions([await invoke('getDecision', { pageId: String(pageId) })]);
        } catch {
          setDecisions([]);
        }
      } else {
        setDecisions(await invoke('getBoard', {}));
      }
    } catch (err) {
      setError(String((err && err.message) || err));
    } finally {
      setLoading(false);
    }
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
      await load(context);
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
      const updated = { ...decision, suggestedReviewer: res.suggestion, graphUsed: res.graphUsed };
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
      setBusy('');
    }
  }

  async function trackDecision(formData) {
    const pageId = String(formData.pageId || trackPageId || '').trim();
    const decidedAt = String(formData.decidedAt || '').trim();
    const ownerRaw = formData.ownerAccountId;
    const owner = typeof ownerRaw === 'string' ? ownerRaw.trim() : (ownerRaw && (ownerRaw.id || ownerRaw.accountId)) || accountId;
    const issueKeys = String(formData.issueKeys || '')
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
        <SectionMessage title="No decisions tracked yet" appearance="info">
          <Text>
            Track a Confluence decision page (label it “decision” in Confluence) and link its Jira issues.
            Decision Debt scores it whenever a supporting issue is reopened, a due date slips, a priority rises,
            or the owner leaves the team.
          </Text>
        </SectionMessage>
      )}

      {isBoard && (
        <Box>
          <Button text={showTrack ? 'Hide track form' : 'Track a decision'} appearance="primary" onClick={() => setShowTrack(!showTrack)} />
          <Button text={busy === 'find' ? 'Searching…' : 'Find decision pages'} appearance="default" onClick={findDecisionPages} disabled={busy === 'find'} />
          <Button text={busy === 'refresh' ? 'Re-scoring…' : 'Re-score all'} appearance="default" onClick={refreshAll} disabled={busy === 'refresh'} />
        </Box>
      )}

      {isMacro && decisions.length === 0 && (
        <Button
          text="Track this page as a decision"
          appearance="primary"
          onClick={() => { setTrackPageId(String(macroPageId)); setShowTrack(true); }}
        />
      )}

      {showTrack && (isBoard || isMacro) && (
        <Box>
          <Form onSubmit={trackDecision} submitButtonText={busy === 'track' ? 'Tracking…' : 'Track decision'} submitButtonAppearance="primary">
            <TextField
              key={trackPageId}
              name="pageId"
              label="Confluence page ID"
              placeholder="e.g. 123456789"
              defaultValue={trackPageId}
              isRequired
            />
            <TextField name="decidedAt" label="Decision date (YYYY-MM-DD)" placeholder="e.g. 2026-12-01" isRequired />
            <TextField name="issueKeys" label="Linked Jira issue keys (comma-separated)" placeholder="e.g. PROJ-123, PROJ-124" />
            <UserPicker name="ownerAccountId" label="Decision owner" defaultValue={accountId} isRequired />
          </Form>
          {searchResults.length > 0 && (
            <Box>
              <Text>Pages labelled “decision” in Confluence:</Text>
              {searchResults.map((p) => (
                <Box key={p.id}>
                  <Text>{p.title} (page {p.id})</Text>
                  <Button text="Use this page" appearance="subtle" onClick={() => setTrackPageId(String(p.id))} />
                </Box>
              ))}
            </Box>
          )}
        </Box>
      )}

      {decisions.length > 0 && (
        <Table>
          <Head>
            <Row>
              <Cell><Text>Decision</Text></Cell>
              <Cell><Text>Score</Text></Cell>
              <Cell><Text>Band</Text></Cell>
              <Cell><Text>Owner</Text></Cell>
              <Cell><Text>Last scored</Text></Cell>
            </Row>
          </Head>
          {decisions.map((d) => (
            <Row key={d.pageId}>
              <Cell>
                <Button text={d.title} appearance="subtle-link" onClick={() => setSelected(d)} />
                <Text>Page {d.pageId} · {(d.linkedIssues || []).length} linked issue(s)</Text>
              </Cell>
              <Cell><Text>{String(d.score)}</Text></Cell>
              <Cell><StatusLozenge appearance={BAND_APPEARANCE[d.band] || 'default'} text={d.band} /></Cell>
              <Cell><Text>{d.ownerDisplayName || d.ownerAccountId}</Text></Cell>
              <Cell><Text>{d.lastScoredAt ? d.lastScoredAt.slice(0, 10) : '—'}</Text></Cell>
            </Row>
          ))}
        </Table>
      )}

      {selected && (
        <Box>
          <Heading size="medium">{selected.title}</Heading>
          <Text>Score {String(selected.score)} · {selected.band} · decided {selected.decidedAt}</Text>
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
              : 'not computed yet'}
          </Text>
          <Text>
            Rovo: ask the “Decision Debt Summarizer” agent in Rovo Chat — “What changed since decision “{selected.title}” (page {selected.pageId}) was made?” — it reads these stored signals.
          </Text>
          <Box>
            {pageUrl(selected) && (
              <Button text="Open in Confluence" appearance="default" onClick={() => router.open(pageUrl(selected))} />
            )}
            <Button
              text={busy === `suggest-${selected.pageId}` ? 'Finding reviewer…' : 'Suggest reviewer (Teamwork Graph)'}
              appearance="default"
              onClick={() => suggestReviewer(selected)}
              disabled={busy === `suggest-${selected.pageId}`}
            />
            <Button
              text={busy === `review-${selected.pageId}` ? 'Recording…' : 'Mark reviewed'}
              appearance="primary"
              onClick={() => markReviewed(selected)}
              disabled={busy === `review-${selected.pageId}`}
            />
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
