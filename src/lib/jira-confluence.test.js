// Tests for the Confluence page search (Codegeist, 7 Des 2026):
// the v2.1.0 browser run showed "Find decision pages" returning nothing
// even though page 327681 carries the "decision" label. The resolver now
// has a fallback (recent pages + direct label read) that does not depend
// on the label search index, and it must never hide a failed query (e.g.
// a missing scope) as an empty list. These tests pin that behaviour with
// a mock Confluence client; they run with `npm test`, no Forge login.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchDecisionPages, getPageLabels } from './jira-confluence.js';

// The `route` tag from @forge/api returns a ReadonlyRoute object whose
// URL lives in `value_`; the mock reads that (falling back to String()).
function mockClient(responses) {
  return {
    async requestConfluence(routeArg) {
      const url =
        routeArg && typeof routeArg === 'object' && 'value_' in routeArg
          ? routeArg.value_
          : String(routeArg);
      for (const [key, resp] of Object.entries(responses)) {
        if (url.includes(key)) {
          return {
            ok: resp.ok !== false,
            status: resp.status || 200,
            json: async () => resp.body,
          };
        }
      }
      throw new Error(`unexpected Confluence request: ${url}`);
    },
  };
}

const page = (id, title) => ({ id, title });

test('primary CQL hit returns the pages and never calls the fallback', async () => {
  const client = mockClient({
    'label%3Ddecision': { body: { results: [page(327681, 'Migrate auth to SSO by Q1')] } },
  });
  const found = await searchDecisionPages(client);
  assert.deepEqual(found, [{ id: '327681', title: 'Migrate auth to SSO by Q1' }]);
});

test('empty primary result falls back to recent pages + direct label read', async () => {
  const client = mockClient({
    'label%3Ddecision': { body: { results: [] } },
    'cql=type%3Dpage': {
      body: { results: [page(327681, 'Migrate auth to SSO by Q1'), page(111, 'Other page')] },
    },
    'content/327681?expand=metadata.labels': {
      body: { metadata: { labels: { results: [{ name: 'decision', prefix: 'global' }] } } },
    },
    'content/111?expand=metadata.labels': {
      body: { metadata: { labels: { results: [{ name: 'random', prefix: 'global' }] } } },
    },
  });
  const found = await searchDecisionPages(client);
  assert.deepEqual(found, [{ id: '327681', title: 'Migrate auth to SSO by Q1' }]);
});

test('fallback returns [] when no recent page carries the decision label', async () => {
  const client = mockClient({
    'label%3Ddecision': { body: { results: [] } },
    'cql=type%3Dpage': { body: { results: [page(111, 'Other page')] } },
    'content/111?expand=metadata.labels': {
      body: { metadata: { labels: { results: [{ name: 'random', prefix: 'global' }] } } },
    },
  });
  assert.deepEqual(await searchDecisionPages(client), []);
});

test('fallback skips a page whose label read fails and keeps the others', async () => {
  const client = mockClient({
    'label%3Ddecision': { body: { results: [] } },
    'cql=type%3Dpage': {
      body: { results: [page(999, 'Broken page'), page(327681, 'Migrate auth to SSO by Q1')] },
    },
    'content/999?expand=metadata.labels': { ok: false, status: 500, body: {} },
    'content/327681?expand=metadata.labels': {
      body: { metadata: { labels: { results: [{ name: 'decision', prefix: 'global' }] } } },
    },
  });
  const found = await searchDecisionPages(client);
  assert.deepEqual(found, [{ id: '327681', title: 'Migrate auth to SSO by Q1' }]);
});

test('a failed primary query is NOT hidden as an empty list when the fallback also fails', async () => {
  const client = mockClient({
    'label%3Ddecision': { ok: false, status: 403, body: {} },
    'cql=type%3Dpage': { ok: false, status: 403, body: {} },
  });
  await assert.rejects(() => searchDecisionPages(client), /searchDecisionPages failed: HTTP 403/);
});

test('a failed primary query recovers through the fallback (transient failure)', async () => {
  const client = mockClient({
    'label%3Ddecision': { ok: false, status: 500, body: {} },
    'cql=type%3Dpage': { body: { results: [page(327681, 'Migrate auth to SSO by Q1')] } },
    'content/327681?expand=metadata.labels': {
      body: { metadata: { labels: { results: [{ name: 'decision', prefix: 'global' }] } } },
    },
  });
  const found = await searchDecisionPages(client);
  assert.deepEqual(found, [{ id: '327681', title: 'Migrate auth to SSO by Q1' }]);
});

test('getPageLabels parses the v1 metadata.labels expansion', async () => {
  const client = mockClient({
    'content/327681?expand=metadata.labels': {
      body: {
        metadata: {
          labels: {
            results: [
              { name: 'decision', prefix: 'global' },
              { name: 'sso', prefix: 'global' },
            ],
          },
        },
      },
    },
  });
  assert.deepEqual(await getPageLabels(client, '327681'), ['decision', 'sso']);
});
