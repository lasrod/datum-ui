// What docs/style.md asks that a machine can check (#61): every live document is on the map, every relative
// link leads somewhere, and no live document makes a claim it cannot show. Exits non-zero on any finding.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const at = (...parts) => join(root, ...parts);
const SKIP = new Set(['node_modules', '.git', '.claude', 'dist', 'pkg', 'plugins', 'test-results', 'playwright-report', 'screenshots']);
const problems = [];
const shown = (file) => relative(root, file).split('\\').join('/');

/** Every Markdown file of the repository, outside what is built, installed or copied. */
function markdown(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return markdown(path);
    return name.endsWith('.md') ? [path] : [];
  });
}

// 1. The map: each document directly in docs/, and each of its folders, is linked from docs/README.md.
const map = readFileSync(at('docs/README.md'), 'utf8');
for (const name of readdirSync(at('docs'))) {
  if (name === 'README.md') continue;
  const folder = statSync(at('docs', name)).isDirectory();
  if (!folder && !name.endsWith('.md')) continue;
  const link = folder ? `](${name}/)` : `](${name})`;
  if (!map.includes(link)) problems.push(`docs/README.md does not list ${folder ? `${name}/` : name}`);
}

// 2. Links: a relative link names a file or folder that is there. Anchors are not checked.
const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
for (const file of markdown(root)) {
  const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  for (const [, target] of text.matchAll(LINK)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue;
    const path = decodeURIComponent(target.split('#')[0]);
    if (!path) continue;
    if (!existsSync(resolve(dirname(file), path))) problems.push(`${shown(file)}: no ${target}`);
  }
}

// 3. Claims: words that sell rather than say what was checked, in the live documents (not records, notes or history).
const CLAIMS = /\b(seamless(?:ly)?|robust|powerful|best-in-class|world-class|bulletproof|fully accessible|100% accessible|simply|obviously)\b/gi;
const live = [
  ...readdirSync(at('docs')).filter((name) => name.endsWith('.md')).map((name) => at('docs', name)),
  at('README.md'), at('CONTRIBUTING.md'), at('SECURITY.md'),
];
for (const file of live) {
  // Words named in code, as the style guide names these, are not used as claims.
  const lines = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').split('\n').map((line) => line.replace(/`[^`]*`/g, ''));
  lines.forEach((line, index) => {
    for (const [word] of line.matchAll(CLAIMS)) problems.push(`${shown(file)}:${index + 1}: "${word}" (docs/style.md)`);
  });
}

if (problems.length) {
  console.error(`Documentation check: ${problems.length} finding${problems.length === 1 ? '' : 's'}.\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('Documentation check: every document is on the map, every link leads somewhere, no claim word.');
