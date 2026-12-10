// Copy the design docs the agents rely on into the plugin, so an installed
// plugin works without this repository, and the licence, so it carries its terms.
// `--check` fails when the copies are stale.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dest = resolve(root, 'plugins/datum-ui-experts/skills/datum-contract/reference');
const FILES = ['design-spec.md', 'component-contract.md', 'integration.md', 'component-status.md'];
const banner = '<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->\n\n';

let stale = [];
for (const name of FILES) {
  const content = banner + readFileSync(resolve(root, 'docs', name), 'utf8');
  const target = resolve(dest, name);
  if (process.argv.includes('--check')) {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== content) stale.push(name);
  } else {
    writeFileSync(target, content);
  }
}
const licence = readFileSync(resolve(root, 'LICENSE'), 'utf8');
const licenceTarget = resolve(root, 'plugins/datum-ui-experts/LICENSE');
if (process.argv.includes('--check')) {
  if (!existsSync(licenceTarget) || readFileSync(licenceTarget, 'utf8') !== licence) stale.push('LICENSE');
} else {
  writeFileSync(licenceTarget, licence);
}

if (stale.length) {
  console.error(`Plugin reference copies are stale: ${stale.join(', ')}. Run: pnpm plugin:sync`);
  process.exit(1);
}
console.log(process.argv.includes('--check') ? 'Plugin reference copies are current.' : `Synced ${FILES.length} files to ${dest}`);
