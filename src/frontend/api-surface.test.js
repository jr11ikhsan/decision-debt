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
    'useForm',
    'register(',
    'handleSubmit',
    'FormFooter',
    '<Label',
  ]) {
    assert.ok(code.includes(snippet), `src/frontend/index.jsx must use ${snippet}`);
  }
  void importBlock;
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
