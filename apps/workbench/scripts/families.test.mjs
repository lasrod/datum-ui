// How the browser checks are put in groups (#390). Run by `pnpm scripts:test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupOf, pick } from './families.mjs';

const families = ['a', 'b', 'c', 'd', 'e'].map((name) => ({ name }));
const names = (group, seconds) => pick(families, groupOf(group), seconds).map((f) => f.name);

test('with no group, every family runs, in its order', () => assert.deepEqual(names(undefined), ['a', 'b', 'c', 'd', 'e']));
test('every family is in exactly one group, whatever the times say', () => {
  for (const seconds of [undefined, {}, { a: 500 }, { a: 1, b: 2, c: 3, d: 4, e: 5 }, { gone: 9 }]) {
    for (const count of [1, 2, 3, 7]) {
      const all = Array.from({ length: count }, (_, i) => names(`${i + 1}/${count}`, seconds)).flat();
      assert.deepEqual(all.sort(), ['a', 'b', 'c', 'd', 'e']);
    }
  }
});
test('a long family has a group of its own', () => assert.deepEqual(names('1/2', { a: 100, b: 1, c: 1, d: 1, e: 1 }), ['a']));
test('a group that is not there is refused', () => { for (const bad of ['0/2', '3/2', '2', 'x', '1/0', '']) assert.throws(() => groupOf(bad), /--group/); });
