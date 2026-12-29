// The workbench's styles stay in separate files, in one order (#391). Run by `pnpm scripts:test`.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = new URL('../src/', import.meta.url);
const read = (path) => readFileSync(new URL(path, src), 'utf8').replaceAll('\r\n', '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const files = readdirSync(new URL('styles/', src)).sort();
const classes = (file) => new Set([...read(`styles/${file}`).matchAll(/\.((?:wb|scr)-[\w-]+)/g)].map((m) => m[1]));

test('workbench.css names the layers, then imports every file once, the frame first', () => {
  const entry = read('workbench.css');
  assert.match(entry.trim(), /^@layer datum\.tokens, datum\.base, datum\.components, workbench;/);
  const imports = [...entry.matchAll(/@import '\.\/styles\/([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(imports, ['shell.css', 'examples.css', 'screens.css', 'compositions.css']);
  assert.deepEqual([...imports].sort(), files);
});

test('every rule is in the workbench layer', () => {
  for (const file of files) assert.match(read(`styles/${file}`).trim(), /^@layer workbench \{\n[\s\S]*\n\}$/, file);
  for (const file of files) assert.equal(read(`styles/${file}`).match(/^\}/gm).length, 1, `${file} has one block`);
});

test('a class is styled in one file, so the frame and the examples change apart', () => {
  const home = new Map();
  for (const file of files)
    for (const name of classes(file)) {
      assert.equal(home.get(name) ?? file, file, `.${name} is in ${home.get(name)} and ${file}`);
      home.set(name, file);
    }
  assert.ok(home.size > 100);
});
