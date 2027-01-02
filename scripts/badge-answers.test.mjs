import assert from 'node:assert/strict';
import { test } from 'node:test';
import { faultsOf } from './badge-answers.mjs';

const link = 'https://github.com/lasrod/datum-ui/blob/master/';
const files = { 'A.md': '# A\n\n## 1. What, and how\n' };
const faults = (status, justification) => faultsOf({ one_status: status, one_justification: justification }, (path) => files[path] ?? null);

test('evidence that is there passes, and an unanswered one is left alone', () => {
  assert.deepEqual(faults('Met', `It is so: ${link}A.md`), []);
  assert.deepEqual(faults('N/A', `It is so: ${link}A.md#1-what-and-how`), []);
  assert.deepEqual(faults('?', ''), []);
});
test('a missing file, heading, link or status is named', () => {
  assert.deepEqual(faults('Met', `${link}B.md`), ['one: no B.md']);
  assert.deepEqual(faults('Met', `${link}A.md#when`), ['one: no #when in A.md']);
  assert.deepEqual(faults('Met', 'It is so.'), ['one: no link to evidence']);
  assert.deepEqual(faults('Yes', `${link}A.md`), ['one: no status "Yes"']);
});
