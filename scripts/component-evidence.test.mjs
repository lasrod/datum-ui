// The rules a component's status follows (#389). Run by `pnpm scripts:test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { outcomeOf, recordProblems, statusOf, stepsOf } from './component-evidence.mjs';

const steps = ['1', '2'];
const record = (changes = {}) => ({ reader: 'NVDA', version: '2026.4', browser: 'Firefox 146', platform: 'Windows 11', datum: '0.6.5', date: '2027-01-10',
  record: 'docs/screen-readers/x.md', tasks: { 1: 'pass', 2: 'pass' }, ...changes });
const status = (records, changes = {}) => statusOf({ missing: [], records, steps, ...changes }).status;

test('the steps are those of the script\'s Steps section alone', () =>
  assert.deepEqual(stepsOf('# X\n\n## Setup\n\n1. No\n\n## Steps\n\n1. **Do:** a\n2. **Do:** b\n   3. c\n\n## Results\n\n4. No\n'), ['1', '2']));
test('an outcome is worked out from the tasks', () => {
  assert.equal(outcomeOf(record(), steps), 'pass');
  assert.equal(outcomeOf(record({ tasks: { 1: 'pass' } }), steps), 'incomplete');
  assert.equal(outcomeOf(record({ tasks: { 1: 'pass', 2: 'not tried' } }), steps), 'incomplete');
  assert.equal(outcomeOf(record({ tasks: { 1: 'fail' } }), steps), 'fail');
  assert.equal(outcomeOf(record({ tasks: {} }), []), 'incomplete');
});
test('a full NVDA pass on Windows makes a candidate stable', () => assert.equal(status([record()]), 'stable'));
test('no record, an incomplete one and a failed one do not', () => {
  assert.equal(status([]), 'candidate');
  assert.equal(status([record({ tasks: { 1: 'pass' } })]), 'candidate');
  assert.equal(status([record({ tasks: { 1: 'pass', 2: 'fail' } })]), 'candidate');
});
test('another reader\'s pass alone does not, and its failure blocks an NVDA pass', () => {
  const mac = { reader: 'VoiceOver', version: '16', browser: 'Safari 26', platform: 'macOS 26' };
  assert.equal(status([record(mac)]), 'candidate');
  assert.equal(status([record(), record({ ...mac, tasks: { 1: 'fail' } })]), 'candidate');
  assert.equal(status([record(), record({ ...mac, tasks: { 1: 'pass' } })]), 'stable');
});
test('a later record of the same reader and browser takes the place of an earlier one, in any order', () => {
  const failed = record({ tasks: { 1: 'fail' } });
  const later = record({ date: '2027-02-01', version: '2027.1', browser: 'Firefox 147' });
  assert.equal(status([failed, later]), 'stable');
  assert.equal(status([later, failed]), 'stable');
  assert.equal(status([record(), { ...failed, date: '2027-02-01' }]), 'candidate');
  assert.equal(status([failed, record({ date: '2027-02-01', browser: 'Chrome 150' })]), 'candidate', 'a pass in Chrome does not resolve a failure in Firefox');
});
test('no record promotes a draft, and a deprecated component stays so', () => {
  assert.equal(status([record()], { missing: ['plain-HTML example'] }), 'draft');
  assert.equal(status([record()], { deprecated: 'use Y' }), 'deprecated');
});
test('a record that cannot be read is refused', () => {
  assert.deepEqual(recordProblems(record(), steps), []);
  for (const key of ['reader', 'version', 'browser', 'platform', 'datum', 'date', 'record', 'tasks']) {
    assert.match(recordProblems(record({ [key]: undefined }), steps).join(), new RegExp(`no ${key}`));
  }
  assert.match(recordProblems(record({ tasks: { 9: 'pass' } }), steps).join(), /no step/);
  assert.match(recordProblems(record({ tasks: { 1: 'ok' } }), steps).join(), /not pass, fail, not tried/);
  assert.match(recordProblems(record({ outcome: 'pass' }), steps).join(), /worked out/);
  assert.match(recordProblems(record({ date: 'soon' }), steps).join(), /not a date/);
});
