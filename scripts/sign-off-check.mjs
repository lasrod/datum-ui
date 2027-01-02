// Every commit of a pull request carries its author's sign-off, by which they certify the Developer Certificate of
// Origin (CONTRIBUTING.md, "Sign-off"). Merge commits are left out: GitHub's
// own, from "Update branch", carry none. What one changes by hand is not checked here, and is in the pull request's diff.
//
//   node scripts/sign-off-check.mjs --base <sha> --head <sha>
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Dependabot signs with another address than the one it commits with. */
const SIGNS_AS = { '49699333+dependabot[bot]@users.noreply.github.com': 'support@github.com' };

/** One line for each commit without its author's sign-off. */
export function unsigned(commits) {
  return commits.filter(({ email, signOffs }) => {
    const wanted = (SIGNS_AS[email] ?? email).toLowerCase();
    return !signOffs.some((each) => each.toLowerCase().endsWith(`<${wanted}>`));
  }).map(({ sha, subject, email }) => `${sha.slice(0, 7)} ${subject}: no sign-off by ${email}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { base, head } = Object.fromEntries(process.argv.slice(2).flatMap((each, i, all) => (each.startsWith('--') ? [[each.slice(2), all[i + 1]]] : [])));
  if (![base, head].every((each) => /^[0-9a-f]{40}$/.test(each ?? ''))) {
    console.error('Give --base and --head, each a whole commit SHA.');
    process.exit(2);
  }
  const format = '%H%x1f%ae%x1f%s%x1f%(trailers:key=Signed-off-by,valueonly,separator=%x1d)%x1e';
  const { status, stdout, stderr } = spawnSync('git', ['log', '--no-merges', `--format=${format}`, `${base}..${head}`], { encoding: 'utf8' });
  if (status !== 0) {
    console.error(stderr);
    process.exit(2);
  }
  const commits = stdout.split('\x1e').map((each) => each.trim()).filter(Boolean).map((each) => {
    const [sha, email, subject, signOffs = ''] = each.split('\x1f');
    return { sha, email, subject, signOffs: signOffs.split('\x1d') };
  });
  const faults = unsigned(commits);
  if (faults.length) {
    console.error(`${faults.join('\n')}\nSign with git commit -s. For commits already made: git rebase --signoff ${base.slice(0, 7)}`);
    process.exit(1);
  }
  console.log(`Sign-off: ${commits.length} commits, each signed off by its author.`);
}
