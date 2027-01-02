// What products install beside DATUM carries a licence on this list, or CI fails (SECURITY.md, "Dependencies"). A
// package under another is not added until someone has read its licence, listed it here and in THIRD_PARTY_NOTICES.md.
//
//   node scripts/licence-check.mjs
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Permissive licences: a product may ship what is under them, closed or open, if it keeps their notices. */
export const ALLOWED = ['0BSD', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MIT', 'OFL-1.1'];

/** One line for each package under a licence that is not on the list. `found` is what `pnpm licenses list --json` prints. */
export function refused(found) {
  return Object.entries(found).filter(([licence]) => !ALLOWED.includes(licence))
    .flatMap(([licence, packages]) => packages.map((each) => `${each.name}@${each.versions.join(', ')}: ${licence}`));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { stdout, stderr } = spawnSync('pnpm licenses list --prod --json', { encoding: 'utf8', shell: true });
  let found;
  try { found = JSON.parse(stdout); } catch { /* Said below. */ }
  const count = Object.values(found ?? {}).flat().length;
  // No answer, or an empty one, is not a clean one.
  if (!count) {
    console.error(`pnpm listed no licence. ${stderr}`);
    process.exit(2);
  }
  const faults = refused(found);
  if (faults.length) {
    console.error(`Not on the list of licences (scripts/licence-check.mjs):\n- ${faults.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Licences: ${count} packages that products install, each under ${ALLOWED.join(', ')}.`);
}
