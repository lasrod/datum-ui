import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unsigned } from './sign-off-check.mjs';

const commit = (email, ...signOffs) => ({ sha: 'a'.repeat(40), subject: 'Change', email, signOffs });

test('the author\'s own sign-off passes, and Dependabot\'s', () => {
  assert.deepEqual(unsigned([commit('A@example.org', 'A <a@example.org>'),
    commit('49699333+dependabot[bot]@users.noreply.github.com', 'dependabot[bot] <support@github.com>')]), []);
});
test('none, or only another person\'s, does not', () => {
  const fault = ['aaaaaaa Change: no sign-off by a@example.org'];
  assert.deepEqual(unsigned([commit('a@example.org', '')]), fault);
  assert.deepEqual(unsigned([commit('a@example.org', 'B <b@example.org>')]), fault);
});
