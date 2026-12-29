// The dependency audit's report (#381). Run by `pnpm scripts:test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { section } from './audit-report.mjs';

const advisory = (severity, changes = {}) => ({ severity, module_name: 'parse5', title: 'Slow parsing', url: 'https://github.com/advisories/GHSA-x',
  vulnerable_versions: '<8.1.1', patched_versions: '>=8.1.1', findings: [{ paths: ['apps__workbench>jsdom>parse5'] }], ...changes });
const audit = (...advisories) => JSON.stringify({ advisories: Object.fromEntries(advisories.map((each, i) => [i, each])), metadata: {} });

test('none found is said', () => assert.match(section('A', audit()).text, /No known advisory/));
test('each is listed, the worst first, with its fix and what brings it in', () => {
  const { count, text } = section('A', audit(advisory('low'), advisory('critical', { module_name: 'vite' })));
  assert.equal(count, 2);
  assert.ok(text.indexOf('critical: vite') < text.indexOf('low: parse5'));
  assert.match(text, /Fixed in: &gt;=8\.1\.1|Fixed in: &#62;=8\.1\.1/);
  assert.match(text, /jsdom&#62;parse5/);
});
test('an audit that did not answer is an error, not a clean one', () => {
  for (const output of ['', 'offline', '{"error":{"code":"ERR_PNPM_AUDIT_BAD_RESPONSE"}}']) assert.throws(() => section('A', output), /gave no answer/);
});
test('an advisory\'s own markup and links are not drawn', () => {
  const { text } = section('A', audit(advisory('high', { title: '[click](http://x) @someone\n# big', url: 'javascript:alert(1)' })));
  assert.doesNotMatch(text, /\[click\]|@someone|^# big|javascript:/m);
});
