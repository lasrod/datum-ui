// The answers for the OpenSSF Best Practices badge, `.bestpractices.json`, which bestpractices.dev reads. Each needs a
// status the site knows and a justification that links to evidence, and evidence in this repository must be there:
// the file, and the heading a link names. `pnpm docs:check` runs it. Whether an answer is true is for a person.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = /https:\/\/github\.com\/lasrod\/datum-ui\/(?:blob|tree)\/master\/([^\s#]+)(?:#(\S+))?/g;

/** A heading's anchor, as GitHub makes it. */
const anchor = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replaceAll(' ', '-');

/** What is wrong with the answers, one line each. `read` gives a file's text, or null where there is none. */
export function faultsOf(answers, read) {
  const names = new Set(Object.keys(answers).map((key) => key.replace(/_(status|justification)$/, '')));
  return [...names].flatMap((name) => {
    const status = answers[`${name}_status`];
    const why = answers[`${name}_justification`] ?? '';
    if (!['Met', 'Unmet', 'N/A', '?'].includes(status)) return [`${name}: no status "${status}"`];
    if (status === '?') return []; // Not answered yet: the site leaves it out.
    if (!why.includes('https://')) return [`${name}: no link to evidence`];
    return [...why.matchAll(HERE)].flatMap(([, path, heading]) => {
      const text = read(path);
      if (text === null) return [`${name}: no ${path}`];
      if (heading && !text.split('\n').some((line) => /^#+ /.test(line) && anchor(line.replace(/^#+ /, '')) === heading)) return [`${name}: no #${heading} in ${path}`];
      return [];
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const answers = JSON.parse(readFileSync(join(root, '.bestpractices.json'), 'utf8'));
  const faults = faultsOf(answers, (path) => {
    if (!existsSync(join(root, path))) return null;
    return path.endsWith('.md') ? readFileSync(join(root, path), 'utf8') : '';
  });
  if (faults.length) {
    console.error(`Badge answers (.bestpractices.json): ${faults.length} to put right.\n- ${faults.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Badge answers: ${Object.keys(answers).length / 2} in .bestpractices.json, and their evidence is there.`);
}
