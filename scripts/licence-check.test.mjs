import assert from 'node:assert/strict';
import { test } from 'node:test';
import { refused } from './licence-check.mjs';

test('a licence on the list passes, and any other is named with its package', () => {
  const found = { MIT: [{ name: 'a', versions: ['1.0.0'] }], 'GPL-3.0-only': [{ name: 'b', versions: ['2.0.0', '2.1.0'] }], Unknown: [{ name: 'c', versions: ['3.0.0'] }] };
  assert.deepEqual(refused({ MIT: found.MIT }), []);
  assert.deepEqual(refused(found), ['b@2.0.0, 2.1.0: GPL-3.0-only', 'c@3.0.0: Unknown']);
});
