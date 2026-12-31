// table-steps.css has a container query for every width React's Table may name (#426, decisions/0096), each the same
// but for its width: a width with no step would leave a column past the pane's edge, or draw its value twice.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../packages/${path}`, import.meta.url), 'utf8');
const css = read('css/src/components/table/table-steps.css');
const fit = read('react/src/components/table/fit.ts');
const bound = (name) => Number(new RegExp(`export const ${name} = (\\d+);`).exec(fit)[1]);

const step = (width) => `  @container datum-table (inline-size < ${width}rem) {
    .datum-table[data-below~="${width}"] > * { --_datum-table-tracks: var(--datum-table-columns-${width}); }
    :is(.datum-table-heading, .datum-table-cell)[data-below="${width}"] { display: none; }
    .datum-table-value[data-below="${width}"] { display: inline-flex; }
  }
`;

test('one step for every whole rem React may name, the widest first', () => {
  const first = bound('FIRST_STEP');
  const last = bound('LAST_STEP');
  const steps = Array.from({ length: last - first + 1 }, (_, i) => step(last - i)).join('');
  assert.equal(css.replaceAll('\r\n', '\n').slice(css.indexOf('@layer')), `@layer datum.components {\n${steps}}\n`);
});
