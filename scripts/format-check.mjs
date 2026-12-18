// What a formatter would catch here without rewriting the code's own style (#62): every text file the
// repository tracks follows .editorconfig. LF line ends, a final newline, no trailing spaces, and spaces, not
// tabs, to indent. The layout of the code itself (line length, where a list breaks) is the author's: the owner
// chose a check over a formatter that rewrites it.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const TEXT = /\.(ts|tsx|mts|js|mjs|cjs|css|json|md|html|py|yml|yaml|svg|txt|h|toml)$|(^|\/)(\.editorconfig|\.gitignore|\.gitattributes|CODEOWNERS|LICENSE)$/;
// Third-party text kept as its authors wrote it.
const VERBATIM = [/^packages\/fonts\/dist\/.*LICENSE[^/]*$/];

const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n')
  .filter((file) => file && TEXT.test(file) && !VERBATIM.some((pattern) => pattern.test(file)));

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // listed but not in the working tree: a deletion not yet committed
  }
  if (!text.length) continue;
  const lines = text.split('\n');
  if (text.includes('\r')) problems.push(`${file}: a CR in a line end; use LF`);
  if (!text.endsWith('\n')) problems.push(`${file}: no newline at the end`);
  lines.forEach((line, i) => {
    if (/[ \t]+$/.test(line)) problems.push(`${file}:${i + 1}: trailing space`);
    if (/^ *\t/.test(line)) problems.push(`${file}:${i + 1}: a tab indents the line; use spaces`);
  });
}

if (problems.length) {
  console.error(problems.slice(0, 50).join('\n'));
  if (problems.length > 50) console.error(`… and ${problems.length - 50} more`);
  console.error(`Format check: ${problems.length} problem${problems.length === 1 ? '' : 's'} (.editorconfig).`);
  process.exit(1);
}
console.log(`Format check: ${files.length} files follow .editorconfig.`);
