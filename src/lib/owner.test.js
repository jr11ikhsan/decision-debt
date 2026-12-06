// Tests for owner display-name resolution (Codegeist, 7 Des 2026):
// the v2.2.0 board + issue panel showed the raw accountId
// "712020:b97edf2b-9587-4be2-a256-47df2820543c" in the Owner column because
// no code path ever populated `ownerDisplayName` — the frontend already
// renders `d.ownerDisplayName || d.ownerAccountId`, and the backend's
// rescoreOne already calls GET /rest/api/3/user?accountId=... (which returns
// { displayName, active, ... } per the Jira REST API docs, scope
// read:jira-user) but only read `owner.active` and threw the name away.
// resolveOwnerDisplayName() (src/lib/jira-confluence.js) keeps the name
// from that call; a failed lookup keeps the raw accountId as fallback and
// never throws. These tests pin that behaviour with a mock Jira client;
// they FAIL on v2.2.0 (the helper does not exist there) and PASS on v2.3.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveOwnerDisplayName, ownerLabel } from './jira-confluence.js';

const OWNER_ID = '712020:b97edf2b-9587-4be2-a256-47df2820543c';

// Mock Jira client: requestJira(route) where route is a ReadonlyRoute whose
// URL lives in `value_` (same shape the real @forge/api route tag returns).
function mockJiraClient(userByAccountId) {
  return {
    async requestJira(routeArg) {
      const url =
        routeArg && typeof routeArg === 'object' && 'value_' in routeArg
          ? routeArg.value_
          : String(routeArg);
      const m = url.match(/accountId=([^&]+)/);
      const user = m ? userByAccountId[decodeURIComponent(m[1])] : undefined;
      if (!user) {
        return { ok: false, status: 404, json: async () => ({ errorMessages: ['user not found'] }) };
      }
      return { ok: true, status: 200, json: async () => user };
    },
  };
}

test('resolveOwnerDisplayName resolves the name from the Jira user endpoint', async () => {
  const client = mockJiraClient({
    [OWNER_ID]: { accountId: OWNER_ID, displayName: 'Muhammad Ikhsan', active: true },
  });
  const decision = { pageId: '327681', ownerAccountId: OWNER_ID, ownerDisplayName: null };
  const out = await resolveOwnerDisplayName(client, decision);
  assert.equal(out.ownerDisplayName, 'Muhammad Ikhsan');
  assert.equal(out.ownerAccountId, OWNER_ID);
  assert.equal(out.pageId, '327681');
});

test('resolveOwnerDisplayName skips the call when a name is already stored', async () => {
  let calls = 0;
  const client = {
    async requestJira() {
      calls += 1;
      throw new Error('must not be called');
    },
  };
  const decision = { pageId: '327681', ownerAccountId: OWNER_ID, ownerDisplayName: 'Muhammad Ikhsan' };
  const out = await resolveOwnerDisplayName(client, decision);
  assert.equal(out.ownerDisplayName, 'Muhammad Ikhsan');
  assert.equal(calls, 0);
});

test('resolveOwnerDisplayName never throws: a failed lookup keeps the raw accountId', async () => {
  const client = mockJiraClient({});
  const decision = { pageId: '327681', ownerAccountId: OWNER_ID, ownerDisplayName: null };
  const out = await resolveOwnerDisplayName(client, decision);
  assert.equal(out.ownerDisplayName, null);
  assert.equal(ownerLabel(out), OWNER_ID);
});

test('ownerLabel prefers the display name, falls back to the accountId', () => {
  assert.equal(
    ownerLabel({ ownerDisplayName: 'Muhammad Ikhsan', ownerAccountId: OWNER_ID }),
    'Muhammad Ikhsan',
  );
  assert.equal(ownerLabel({ ownerDisplayName: null, ownerAccountId: OWNER_ID }), OWNER_ID);
  assert.equal(ownerLabel({}), '');
  assert.equal(ownerLabel(null), '');
});
