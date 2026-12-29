// Asks the registry for known advisories in every dependency, what products install and what builds and tests DATUM
// apart, and writes what to do about each (#381). audit.yml runs it each week; CI's own check is of the first alone.
//
//   node scripts/audit-report.mjs
//
// Exits 1 for any advisory, and 2 where an audit gave no answer, which is never taken for a clean one. It says
// nothing of signatures: the release checks those (scripts/release-publish.mjs).
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SCOPES = [
  { flag: '--prod', title: 'What products install' },
  { flag: '--dev', title: 'What builds and tests DATUM' },
];
const RANK = ['critical', 'high', 'moderate', 'low', 'info'];
// Advisory text is written by others: one line of plain text, with no markup of its own.
const plain = (text) => String(text ?? '').replace(/\s+/g, ' ').replace(/[\\`*_[\]<>|#@!]/g, (mark) => `&#${mark.charCodeAt(0)};`).trim();

/** One scope's part of the report, from the JSON `pnpm audit` prints. Throws where that is no audit. */
export function section(title, output) {
  let audit;
  try { audit = JSON.parse(output); } catch { /* Said below. */ }
  if (!audit?.advisories || !audit.metadata) throw new Error(`${title}: the audit gave no answer${audit?.error ? ` (${audit.error.code ?? audit.error.message})` : ''}`);
  const found = Object.values(audit.advisories).sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity));
  const lines = found.flatMap((each) => {
    const paths = [...new Set(each.findings.flatMap((finding) => finding.paths))];
    return [
      `- **${plain(each.severity)}: ${plain(each.module_name)}**, ${plain(each.title)}. ${/^https:\/\/\S+$/.test(each.url) ? `<${each.url}>` : ''}`,
      `  - Affected: ${plain(each.vulnerable_versions)}. Fixed in: ${plain(each.patched_versions) || 'no version yet'}.`,
      `  - Through: ${paths.slice(0, 3).map(plain).join('; ')}${paths.length > 3 ? `; and ${paths.length - 3} more` : ''}`,
    ];
  });
  return { count: found.length, text: [`## ${title}`, '', ...(lines.length ? lines : ['No known advisory.']), ''].join('\n') };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let exit = 0;
  const parts = SCOPES.map(({ flag, title }) => {
    try {
      const { stdout } = spawnSync('pnpm', ['audit', flag, '--json'], { encoding: 'utf8', maxBuffer: 1 << 28, shell: process.platform === 'win32' });
      const { count, text } = section(title, stdout);
      if (count) exit = Math.max(exit, 1);
      return text;
    } catch (error) {
      exit = 2;
      return `## ${title}\n\n${plain(error.message)}. Run it again.\n`;
    }
  });
  const report = [...parts, ...(exit === 1 ? ['What to do about each is in docs/releasing.md, "An advisory in a dependency".', ''] : [])].join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  process.exit(exit);
}
