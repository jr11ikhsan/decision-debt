// Regression tests for the UI-Kit API-drift bug (Codegeist, 6–7 Des 2026):
// the app was built against @forge/react 1.1.0, whose component API
// (TextField with capital F, Button with a `text` prop, StatusLozenge,
// Table/Head/Row/Cell, Form submitButtonText) does NOT match what the live
// Forge platform renders. The platform rejected the track form with
// "Error rendering app — encountered unknown component TextField" and
// rendered every Button without a label, so no decision could ever be
// tracked (board stuck on "No decisions tracked yet").
// These tests pin the CURRENT (@forge/react >= 12) API surface: the
// installed package must emit platform-known element types, and the
// frontend source must not use any removed 1.x-only API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

test('installed @forge/react is >= 12 (the version the live platform renders)', () => {
  const pkg = JSON.parse(read('node_modules/@forge/react/package.json'));
  const major = Number(String(pkg.version).split('.')[0]);
  assert.ok(
    major >= 12,
    `@forge/react is ${pkg.version}; the live Forge platform only knows the >= 12 API (Textfield, Button children, Lozenge, DynamicTable)`,
  );
});

test('installed @forge/react build emits platform-known element types', () => {
  const componentsPath = path.join(root, 'node_modules/@forge/react/out/components/ui-kit-components.js');
  assert.ok(
    existsSync(componentsPath),
    'installed @forge/react must have the >= 12 build layout (out/components/ui-kit-components.js)',
  );
  const components = read('node_modules/@forge/react/out/components/ui-kit-components.js');
  // The platform rejects 'TextField' ("encountered unknown component
  // TextField"); the known name is 'Textfield' (lowercase f).
  assert.ok(
    components.includes(`exports.Textfield = 'Textfield'`),
    "installed @forge/react must export Textfield (lowercase f)",
  );
  assert.ok(
    !components.includes(`exports.TextField = 'TextField'`),
    "installed @forge/react must NOT export the platform-unknown 'TextField'",
  );
  for (const name of [
    'Button',
    'Lozenge',
    'Form',
    'FormHeader',
    'FormSection',
    'FormFooter',
    'Label',
    'RequiredAsterisk',
    'UserPicker',
    'Text',
    'Heading',
    'Box',
    'SectionMessage',
  ]) {
    assert.ok(
      components.includes(`exports.${name} = '${name}'`),
      `installed @forge/react must export ${name}`,
    );
  }
  assert.ok(
    read('node_modules/@forge/react/out/components/dynamic-table.js').includes('DynamicTable'),
    'installed @forge/react must export DynamicTable',
  );
  assert.ok(
    read('node_modules/@forge/react/out/index.js').includes('useForm'),
    'installed @forge/react must export the useForm hook',
  );
});

test('frontend source uses only the current @forge/react API (no 1.x-only names)', () => {
  const src = read('src/frontend/index.jsx');
  // Strip comments: the header documents the old names so future readers
  // do not reintroduce them; only code usage counts as a violation.
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  const forbidden = [
    ['TextField', 'TextField (capital F) is unknown to the platform; use Textfield'],
    ['StatusLozenge', 'StatusLozenge was removed; use Lozenge with children'],
    ['text={', 'Button/StatusLozenge `text` prop is ignored by the platform; Button label is children'],
    ['submitButtonText', 'Form submitButtonText was removed; use a submit Button in FormFooter'],
    ['submitButtonAppearance', 'Form submitButtonAppearance was removed; use a submit Button in FormFooter'],
    ['disabled={', 'Button `disabled` was renamed to `isDisabled`'],
    ['appearance="subtle-link"', '"subtle-link" is not a Button appearance; use "subtle"'],
  ];
  for (const [snippet, why] of forbidden) {
    assert.ok(!code.includes(snippet), `src/frontend/index.jsx must not contain ${snippet}: ${why}`);
  }
  // No Table/Head/Row/Cell imports: those components do not exist in >= 12.
  const importBlock = (src.match(/from '@forge\/react';/) || [''])[0];
  const importSrc = code.slice(0, code.indexOf("from '@forge/react';"));
  for (const name of ['Table', 'Head', 'Row', 'Cell']) {
    assert.ok(
      !new RegExp(`\\b${name}\\b`).test(importSrc),
      `src/frontend/index.jsx must not import ${name} from @forge/react (removed in >= 12; use DynamicTable)`,
    );
  }
  // Textfield has no `label` prop in >= 12 (labels come from <Label>).
  assert.ok(
    !/<Textfield[^>]*\blabel=/.test(code),
    'Textfield takes no label prop; use a <Label labelFor={...}> element',
  );
  // The current API must actually be used.
  for (const snippet of [
    'Textfield',
    'Lozenge',
    'DynamicTable',
    'FormFooter',
    '<Label',
    'value={pageId}',
    'fieldValue(',
    'No pages labelled',
  ]) {
    assert.ok(code.includes(snippet), `src/frontend/index.jsx must use ${snippet}`);
  }
  void importBlock;
});

test('frontend never calls useForm.setValue (v2.1.0 crash regression)', () => {
  // v2.1.0 destructured `setValue` from useForm() and called it in a
  // useEffect to prefill the page ID — but @forge/react 12.6.0's useForm
  // does NOT return setValue, so the effect threw "setValue is not a
  // function" right after the first paint and the Forge reconciler
  // unmounted the whole app (clicking "Track a decision" killed the board
  // 7/7 times in two cloud browsers, with no error screen). The form is
  // now fully controlled with useState; any reintroduction of setValue
  // (or of useForm at all) must fail this test.
  const src = read('src/frontend/index.jsx');
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  assert.ok(!code.includes('setValue'), 'src/frontend/index.jsx must not contain setValue');
  assert.ok(!code.includes('useForm'), 'src/frontend/index.jsx must not use useForm');
  assert.ok(!code.includes('register('), 'src/frontend/index.jsx must not use register()');
  assert.ok(!code.includes('getFieldId'), 'src/frontend/index.jsx must not use getFieldId');
  // Knowledge pin: the installed useForm's return type must not gain a
  // setValue. If Atlassian adds it one day, this test fails on purpose so
  // the prefill approach gets a conscious review instead of a silent
  // reintroduction of the crash.
  const useFormDts = read('node_modules/@forge/react/out/hooks/useForm.d.ts');
  assert.ok(
    !useFormDts.includes('setValue'),
    'installed useForm() must not return setValue (see the v2.1.0 crash note above)',
  );
  for (const name of ['getFieldId', 'register', 'handleSubmit', 'getValues', 'trigger', 'clearErrors']) {
    assert.ok(
      useFormDts.includes(name),
      `installed useForm() return type should still list ${name} (pinning the known API surface)`,
    );
  }
});

test('manifest still declares all 7 modules and the registered app id', () => {
  const manifest = read('manifest.yml');
  for (const mod of [
    'jira:issuePanel:',
    'jira:globalPage:',
    'macro:',
    'rovo:agent:',
    'action:',
    'scheduledTrigger:',
    'function:',
  ]) {
    assert.ok(manifest.includes(mod), `manifest.yml must declare ${mod}`);
  }
  assert.ok(
    manifest.includes('id: ari:cloud:ecosystem::app/cec45a53-32da-4291-a9ea-2e98e85a051f'),
    'manifest.yml must keep the registered app id cec45a53-…',
  );
  assert.ok(existsSync(path.join(root, 'src/frontend/index.jsx')), 'frontend entry must exist');
});

test('issuePanel has no issue-type restriction (finding 3 guard, 7 Des 2026)', () => {
  // GUARD, not a bug-capturing test: it PASSES on v2.2.0 too, and that is the
  // point. The v2.2.0 finding "panel does not appear on Story issues (KAN-2)"
  // was suspected to be a displayConditions type gate — but the manifest has
  // NO displayConditions at all, and the official docs prove both halves:
  // (1) display-conditions page: "Display conditions control whether a module
  // appears in the user interface" and `issueType: Bug` restricts the panel to
  // Bug issues only — absence of displayConditions means NO restriction;
  // (2) jira:issuePanel page: "The jira:issuePanel module adds an issue panel
  // to a Jira issue when a configured button is clicked" and "Only Jira
  // administrators can see the Show for all work items and Hide from all work
  // items options". The CLI 16.0.0 schema agrees: displayConditions is an
  // OPTIONAL property of jira:issuePanel (not in `required`). So KAN-2 shows
  // no panel because the button was never clicked on that issue (KAN-1/KAN-4
  // had it clicked during earlier e2e runs) — NOT because of a type gate.
  // Adding an issueType allow-list here would be a NARROWING (custom issue
  // types would be excluded) and would not make the panel appear on KAN-2
  // anyway. This test pins the no-restriction contract so a future
  // type restriction fails loudly; the real fix for KAN-2 is procedural
  // (click the panel button on KAN-2, or admin "Show for all work items")
  // and is verified by the next browser e2e, not by a manifest change.
  const manifest = read('manifest.yml');
  const panelStart = manifest.indexOf('jira:issuePanel:');
  const nextModule = manifest.indexOf('jira:globalPage:', panelStart);
  assert.ok(panelStart >= 0, 'manifest.yml must declare jira:issuePanel:');
  const panelBlock = manifest.slice(panelStart, nextModule >= 0 ? nextModule : undefined);
  assert.ok(
    !panelBlock.includes('issueType'),
    'jira:issuePanel must not restrict by issue type (no displayConditions.issueType): the panel button must stay available on every issue type',
  );
});

test('installed @forge/api exposes requestTeamworkGraph posting to /graphql/twg', () => {
  // ROUND 4 ROOT CAUSE (7 Des 2026): v2.3.0 called the Teamwork Graph via
  // api.asUser().requestGraph — but in @forge/api 4.3.0 that method posts to
  // the STARGATE /graphql endpoint (out/api/fetch.js: requestGraph wraps
  // __fetchProduct({provider:'user', remote:'stargate'})), whose Query type
  // has NONE of the Teamwork Graph curated fields. Live proof: forge logs
  // 2026-12-06T18:51:14Z — "Field 'confluencePageContributors' in type
  // 'Query' is undefined", graphUsed=false (the atlassianUserInTeams call
  // failed too; its error was masked). The documented backend call is
  // api.asUser().requestTeamworkGraph(...) (official tutorial "Call the
  // Teamwork Graph API", every backend example), which posts to
  // /graphql/twg. requestTeamworkGraph exists in @forge/api >= 6 (verified:
  // absent in 5.3.0, present in 6.4.3, asUser-only) — so the app needs
  // @forge/api ^6.4.3. This test pins the installed package, not just the
  // source: a future upgrade that drops the method (or the storage export
  // the backend still uses) must fail loudly here instead of silently
  // breaking "Suggest reviewer" again in production.
  const pkg = JSON.parse(read('node_modules/@forge/api/package.json'));
  const major = Number(String(pkg.version).split('.')[0]);
  assert.ok(
    major >= 6,
    `@forge/api is ${pkg.version}; requestTeamworkGraph (the Teamwork Graph endpoint) only exists in @forge/api >= 6 (absent in 5.3.0, present in 6.4.3)`,
  );
  const dts = read('node_modules/@forge/api/out/index.d.ts');
  assert.ok(
    dts.includes('requestTeamworkGraph'),
    'installed @forge/api must declare requestTeamworkGraph in its type definitions',
  );
  const fetchJs = read('node_modules/@forge/api/out/api/fetch.js');
  assert.ok(
    fetchJs.includes("'/graphql/twg'"),
    'installed @forge/api must post requestTeamworkGraph to /graphql/twg (the Teamwork Graph endpoint, not Stargate /graphql)',
  );
  // The backend still imports { storage, startsWith } from '@forge/api'
  // (src/index.js). Both were REMOVED in @forge/api 8.x (verified in the
  // 8.5.1 tarball: no `storage` in out/index.d.ts) — upgrading to 8.x
  // requires migrating storage to @forge/kvs first. Pin them here so an
  // 8.x upgrade fails this test instead of breaking the deploy.
  assert.ok(dts.includes('storage'), 'installed @forge/api must still export storage (removed in 8.x — migrate to @forge/kvs before upgrading)');
  assert.ok(
    dts.includes('startsWith'),
    'installed @forge/api must still re-export startsWith from @forge/storage',
  );
});

test('backend calls Teamwork Graph via requestTeamworkGraph, never Stargate requestGraph', () => {
  // Source pin for the same root cause: the resolver must go through the
  // graphRequestFn helper (which throws loudly when requestTeamworkGraph is
  // absent) and no backend file may call `.requestGraph(` — the Stargate
  // method. Comment lines are stripped first: the helper's own explanatory
  // comment and error string mention requestGraph, and that is fine — only
  // an actual call counts. (".requestGraph(" does not match
  // ".requestTeamworkGraph(" — "requestTeamworkGraph" has no "requestGraph"
  // substring — so the check is exact.)
  for (const rel of ['src/index.js', 'src/lib/teamwork-graph.js']) {
    const src = read(rel);
    const code = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((l) => !l.trim().startsWith('//'))
      .join('\n');
    assert.ok(
      !code.includes('.requestGraph('),
      `${rel} must not call .requestGraph( — that posts to the Stargate schema, which has no Teamwork Graph curated fields (live error 2026-12-06T18:51:14Z)`,
    );
  }
  assert.ok(
    read('src/index.js').includes('graphRequestFn('),
    'src/index.js (suggestReviewerFor) must call the graph through graphRequestFn, which throws loudly when requestTeamworkGraph is missing',
  );
  assert.ok(
    read('src/lib/teamwork-graph.js').includes('requestTeamworkGraph'),
    'src/lib/teamwork-graph.js must use requestTeamworkGraph',
  );
});

test('"Last scored" renders date + time, never date-only (round 4)', () => {
  // REGRESSION: the board rendered `d.lastScoredAt.slice(0, 10)` — date
  // only — so the e2e's two same-day rescores (18:49:08Z and 18:50:51Z on
  // 2026-12-06) both displayed "2026-12-06" and looked like nothing had
  // happened, even though the rescore ran twice and the auto-refresh
  // worked. The display must go through formatScoredAt (date + time in the
  // user's timezone), on the board AND in the detail panel.
  const src = read('src/frontend/index.jsx');
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  assert.ok(
    !code.includes('lastScoredAt.slice(0, 10)'),
    'src/frontend/index.jsx must not render Last scored as date-only (slice(0, 10)) — same-day rescores become invisible',
  );
  assert.ok(
    code.includes('formatScoredAt('),
    'src/frontend/index.jsx must render Last scored through formatScoredAt (date + time)',
  );
  assert.ok(
    code.includes('Last scored {formatScoredAt(selected.lastScoredAt)}'),
    'the detail panel must also show Last scored with date + time',
  );
});
