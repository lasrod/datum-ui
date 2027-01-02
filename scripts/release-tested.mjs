// Says whether the commit a release is made from passed every CI job, the browser checks in Chromium, Firefox and
// WebKit among them (#380). release.yml runs it before a person is asked to approve.
//
//   node scripts/release-tested.mjs --commit <sha> --repo owner/name
//
// Merging needs fewer jobs than this, on purpose: see docs/releasing.md.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/**
 * Every job of ci.yml, as GitHub names them. A new job is added here, or a release does not wait for it. The three
 * parts of a browser's checks are not here: that browser's job passes only when they all did (docs/decisions/0090).
 * Nor are `dependencies` and `sign-off`, which compare a pull request with master and so run on nothing else.
 */
export const REQUIRED = ['secrets', 'workflows', 'sbom', 'check', 'coverage', 'release', 'browser', 'browser-engines (firefox)', 'browser-engines (webkit)'];

/**
 * What is wrong with a commit's CI: one line per fault, none when it can be released. `runs` are the runs of ci.yml
 * for the commit, and `jobsOf(run)` the jobs of its last attempt. Only a push to master counts: a pull request's run
 * tested a merge that is not this commit.
 */
export function faultsOf({ commit, runs, jobsOf }) {
  const run = runs.filter((each) => each.head_sha === commit && each.event === 'push' && each.head_branch === 'master')
    .sort((a, b) => b.run_number - a.run_number)[0];
  if (!run) return [`CI has not run on master for ${commit}`];
  const jobs = jobsOf(run);
  return REQUIRED.flatMap((name) => {
    const job = jobs.find((each) => each.name === name);
    if (!job) return [`${name}: did not run`];
    if (job.status !== 'completed') return [`${name}: ${job.status.replaceAll('_', ' ')}`];
    return job.conclusion === 'success' ? [] : [`${name}: ${job.conclusion}`];
  });
}

function api(path, key) {
  const { status, stdout, stderr } = spawnSync('gh', ['api', path], { encoding: 'utf8' });
  if (status !== 0) throw new Error(`GitHub did not answer for ${path}: ${stderr.trim()}`);
  const answer = JSON.parse(stdout);
  if (answer.total_count > answer[key].length) throw new Error(`${path} has more than one page`);
  return answer[key];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { commit, repo } = Object.fromEntries(process.argv.slice(2).flatMap((each, i, all) => (each.startsWith('--') ? [[each.slice(2), all[i + 1]]] : [])));
  try {
    if (!commit || !repo) throw new Error('Give --commit and --repo.');
    const faults = faultsOf({
      commit,
      runs: api(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${commit}&per_page=100`, 'workflow_runs'),
      jobsOf: (run) => api(`repos/${repo}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`, 'jobs'),
    });
    if (faults.length) throw new Error(`${commit} cannot be released yet:\n- ${faults.join('\n- ')}\nWhen CI has passed on master, run this workflow's failed jobs again.`);
    console.log(`${commit} passed all ${REQUIRED.length} CI jobs on master, in Chromium, Firefox and WebKit.`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
