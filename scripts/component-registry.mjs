// The component registry (#59): check docs/components.json against the repository, compute each
// component's status from its evidence, and write docs/component-status.md.
//
//   node scripts/component-registry.mjs          write the status page
//   node scripts/component-registry.mjs --check  fail on a gap, a broken pointer or a stale page
//
// Status is computed, never set (owner decision on #59, 10 December 2026):
//   draft      a gate below is not met
//   candidate  a workbench matrix, a plain-HTML example, axe on the Components page, and keyboard evidence
//   stable     a candidate with a screen-reader record as well
//   deprecated set by hand, with "deprecated": "<why>"
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const at = (path) => resolve(root, path);
const read = (path) => readFileSync(at(path), 'utf8');
const check = process.argv.includes('--check');

const REGISTRY = 'docs/components.json';
const PAGE = 'docs/component-status.md';
const INDEX = 'packages/react/src/index.ts';
const MATRIX_PAGE = 'apps/workbench/src/pages/Components.tsx';
const CONTRACT = 'docs/component-contract.md';
const ACCEPT = 'scripts/accept.mjs';

const registry = JSON.parse(read(REGISTRY));
const problems = [];
const problem = (where, what) => problems.push(`${where}: ${what}`);

// The runtime exports of the React package, from the compiler, so a multi-line export or a
// re-export cannot hide one. Types are not components.
function runtimeExports() {
  const ts = createRequire(at('packages/react/package.json'))('typescript');
  const program = ts.createProgram([at(INDEX)], {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022, skipLibCheck: true, noEmit: true,
  });
  const checker = program.getTypeChecker();
  const module = checker.getSymbolAtLocation(program.getSourceFile(at(INDEX)));
  return checker.getExportsOfModule(module)
    .filter((s) => ((s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s).flags & ts.SymbolFlags.Value))
    .map((s) => s.name);
}

// Every runtime export has exactly one row, and every name a row gives is exported.
const exported = new Set(runtimeExports());
const claimed = new Map();
for (const row of [...registry.support.map((s) => ({ ...s, name: `support (${s.exports.join(', ')})` })), ...registry.components]) {
  for (const name of row.exports) {
    if (!exported.has(name)) problem(row.name, `names ${name}, which ${INDEX} does not export`);
    if (claimed.has(name)) problem(row.name, `names ${name}, which ${claimed.get(name)} names too`);
    claimed.set(name, row.name);
  }
}
for (const name of exported) if (!claimed.has(name)) problem(INDEX, `exports ${name}, which no row of ${REGISTRY} names`);
for (const s of registry.support) if (!existsSync(at(s.react))) problem(`support (${s.exports.join(', ')})`, `${s.react} is not there`);

// The evidence the rows point at.
// A block counts when the Components page renders it: on the page itself, or in a specimen in a
// component's own folder (apps/workbench/src/components/<name>/) that the page imports.
const specimens = [...read(MATRIX_PAGE).matchAll(/from '\.\.\/components\/([a-z0-9-]+\/[A-Za-z0-9]+)'/g)]
  .map((m) => `apps/workbench/src/components/${m[1]}.tsx`);
for (const path of specimens) if (!existsSync(at(path))) problem(MATRIX_PAGE, `imports ${path}, which is not there`);
const blocks = new Set([MATRIX_PAGE, ...specimens.filter((path) => existsSync(at(path)))]
  .flatMap((path) => [...read(path).matchAll(/<Block\s+title="([^"]+)"/g)].map((m) => m[1])));
// A block's id is its key in the workbench's index, in links and in checks (#383): each block has one of its own.
const ids = new Map();
for (const path of ['Components', 'Compositions', 'Foundations'].map((name) => `apps/workbench/src/pages/${name}.tsx`).concat(specimens)) {
  if (!existsSync(at(path))) continue;
  for (const [, title, id] of read(path).matchAll(/<Block\s+title="([^"]+)"(?:\s+id="([^"]*)")?/g)) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id ?? '')) problem(path, `block "${title}": needs an id, in lower-case words joined by "-", after its title`);
    else if (ids.has(id)) problem(path, `block "${title}": its id "${id}" is also that of "${ids.get(id)}"`);
    else ids.set(id, title);
  }
}
const headings = new Set([...read(CONTRACT).matchAll(/^#{2,4} (.+)$/gm)].map((m) => m[1].trim()));
const decisions = readdirSync(at('docs/decisions')).filter((f) => /^\d{4}-.*\.md$/.test(f));
// axe runs on the Components page, in both themes, as part of pnpm accept.
const axeOnComponents = /'--pages',\s*'[^']*\bcomponents\b[^']*',\s*'--themes',\s*'dark,light'/.test(read(ACCEPT));
if (!axeOnComponents) problem(ACCEPT, 'no longer runs axe on the Components page in both themes; every axe gate fails');
const texts = new Map();
const text = (path) => texts.get(path) ?? texts.set(path, existsSync(at(path)) ? read(path) : null).get(path);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A check in a browser script (check('…')) or a unit test (it('…') or test('…')) whose label starts so.
const countLabel = (file, label) => (text(file).match(new RegExp(`\\b(?:check|it|test)\\(\\s*['"\`]${escape(label)}`, 'g')) ?? []).length;

const rows = registry.components.map((row) => {
  const where = row.name;
  for (const field of ['react', 'css', 'tests']) {
    for (const path of row[field]) if (!existsSync(at(path))) problem(where, `${field}: ${path} is not there`);
  }
  // A test file counts when it imports one of the row's exports, or, for a pattern with none, imports
  // from one of its React files. A name in a comment, a string or a local stand-in does not count.
  for (const path of row.tests) {
    const body = text(path);
    if (body === null) continue;
    const imports = [...body.matchAll(/^import\s[^;]*?\sfrom\s+'([^']*)';/gm)];
    const names = imports.map((m) => m[0]).join('\n');
    const modules = imports.map((m) => m[1].split('/').pop());
    const uses = row.exports.length
      ? row.exports.some((e) => new RegExp(`\\b${e}\\b`).test(names))
      : row.react.some((r) => modules.includes(r.split('/').pop().replace(/\.tsx?$/, '')));
    if (!uses) problem(where, `tests: ${path} imports none of ${row.exports.join(', ') || row.react.join(', ')}`);
  }
  for (const title of row.matrix) if (!blocks.has(title)) problem(where, `matrix: no block "${title}" on the Components page or a specimen it imports`);
  for (const { in: path, contains } of row.html) {
    if (text(path) === null) problem(where, `html: ${path} is not there`);
    else if (!text(path).includes(contains)) problem(where, `html: ${path} does not contain ${contains}`);
  }
  for (const heading of row.contract) if (!headings.has(heading)) problem(where, `contract: no heading "${heading}" in ${CONTRACT}`);
  const decisionFiles = row.decisions.map((id) => {
    const file = decisions.find((f) => f.startsWith(`${id}-`));
    if (!file) problem(where, `decisions: no docs/decisions/${id}-*.md`);
    return file;
  });
  let keyboard;
  let keyboardChecks = 0;
  if (Array.isArray(row.keyboard)) {
    for (const { in: path, label } of row.keyboard) {
      if (text(path) === null) { problem(where, `keyboard: ${path} is not there`); continue; }
      const n = countLabel(path, label);
      if (!n) problem(where, `keyboard: no check or test in ${path} starts "${label}"`);
      keyboardChecks += n;
    }
    keyboard = keyboardChecks ? `${keyboardChecks} check${keyboardChecks === 1 ? '' : 's'}` : '';
  } else if (row.keyboard?.native) keyboard = `native ${row.keyboard.native}`;
  else if (row.keyboard?.none) keyboard = 'no focus of its own';
  else problem(where, 'keyboard: give checks, { "native": element } or { "none": why }');
  for (const record of row.screenReaders) {
    for (const key of ['reader', 'browser', 'date', 'record']) if (!record[key]) problem(where, `screenReaders: a record has no ${key}`);
    if (record.record && !existsSync(at(record.record))) problem(where, `screenReaders: ${record.record} is not there`);
  }

  const gates = {
    'workbench matrix': row.matrix.length > 0,
    'plain-HTML example': row.html.length > 0,
    'axe on the Components page': row.matrix.length > 0 && axeOnComponents,
    'keyboard evidence': Boolean(keyboard),
  };
  const missing = Object.entries(gates).filter(([, met]) => !met).map(([gate]) => gate);
  const status = row.deprecated ? 'deprecated' : missing.length ? 'draft' : row.screenReaders.length ? 'stable' : 'candidate';
  const next = row.deprecated ? `deprecated: ${row.deprecated}` : missing.length ? `needs ${missing.join(', ')}` : status === 'candidate' ? 'needs a screen-reader record' : '';
  return { row, status, next, keyboard, decisionFiles };
});

// The page.
// Backslashes first, so that the escape added for a pipe cannot be undone by one already there.
const cell = (s) => String(s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
const count = (status) => rows.filter((r) => r.status === status).length;
const lines = [
  '<!-- Generated by scripts/component-registry.mjs from docs/components.json. Edit the registry, then run: pnpm registry -->',
  '',
  '# Component status',
  '',
  'What is true of each DATUM component today, computed from the evidence in',
  '[components.json](components.json). A component is **draft** until it has a workbench state matrix, a',
  'plain-HTML example, axe on the Components page and keyboard evidence; **candidate** with all four;',
  '**stable** with a screen-reader record as well. **Deprecated** is set by hand.',
  '',
  `**Browsers:** ${registry.browsersChecked}`,
  '',
  `${rows.length} components: ${count('stable')} stable, ${count('candidate')} candidate, ${count('draft')} draft, ${count('deprecated')} deprecated. ` +
    `Supporting exports, not components: ${registry.support.flatMap((s) => s.exports).map((e) => `\`${e}\``).join(', ')}.`,
  '',
  '| Component | Status | What is missing | Exports | Matrix | Plain HTML | Keyboard | Screen readers | Contract | Decisions |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map(({ row, status, next, keyboard, decisionFiles }) => '| ' + [
    row.name,
    status,
    next || '',
    row.exports.map((e) => `\`${e}\``).join(', ') || 'none of its own',
    row.matrix.join('; ') || 'none',
    row.html.map((h) => h.in.split('/').pop()).join(', ') || 'none',
    keyboard || 'none',
    row.screenReaders.map((r) => `${r.reader}, ${r.browser}, ${r.date}`).join('; ') || 'none yet',
    row.contract.map((h) => `[${h}](component-contract.md#${h.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')})`).join(', ') || 'none',
    decisionFiles.filter(Boolean).map((f) => `[${f.slice(0, 4)}](decisions/${f})`).join(', ') || 'none',
  ].map(cell).join(' | ') + ' |'),
  '',
];
const page = lines.join('\n');

if (check && (!existsSync(at(PAGE)) || read(PAGE) !== page)) problems.push(`${PAGE} is stale. Run: pnpm registry`);
if (problems.length) {
  console.error(`Component registry: ${problems.length} problem${problems.length === 1 ? '' : 's'}\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
if (!check) writeFileSync(at(PAGE), page);
console.log(`Component registry: ${rows.length} components (${count('stable')} stable, ${count('candidate')} candidate, ${count('draft')} draft); every export has a row.${check ? '' : ` Wrote ${PAGE}.`}`);
