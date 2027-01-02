// The release gate's answers (#380), and that it names every job CI has. Run by `pnpm scripts:test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { REQUIRED, faultsOf } from './release-tested.mjs';

const commit = 'a'.repeat(40);
const run = { id: 1, run_number: 1, head_sha: commit, event: 'push', head_branch: 'master' };
const passed = REQUIRED.map((name) => ({ name, status: 'completed', conclusion: 'success' }));
const but = (name, change) => passed.map((job) => (job.name === name ? { ...job, ...change } : job));
const faults = (jobs, runs = [run]) => faultsOf({ commit, runs, jobsOf: () => jobs });

test('every job passed: it can be released', () => assert.deepEqual(faults(passed), []));
test('a job that is missing, pending, failed or skipped stops it, by name', () => {
  assert.deepEqual(faults(passed.filter((job) => job.name !== 'browser-engines (webkit)')), ['browser-engines (webkit): did not run']);
  assert.deepEqual(faults(but('browser-engines (firefox)', { status: 'in_progress', conclusion: null })), ['browser-engines (firefox): in progress']);
  assert.deepEqual(faults(but('browser-engines (firefox)', { conclusion: 'failure' })), ['browser-engines (firefox): failure']);
  assert.deepEqual(faults(but('browser', { conclusion: 'skipped' })), ['browser: skipped']);
});
test('no run, another commit\'s, or a pull request\'s does not count', () => {
  for (const runs of [[], [{ ...run, head_sha: 'b'.repeat(40) }], [{ ...run, event: 'pull_request', head_branch: 'fix' }]]) {
    assert.deepEqual(faults(passed, runs), [`CI has not run on master for ${commit}`]);
  }
});
test('the newest run is the one that counts', () => {
  const jobsOf = (each) => (each.id === 2 ? passed : but('check', { conclusion: 'failure' }));
  assert.deepEqual(faultsOf({ commit, runs: [run, { ...run, id: 2, run_number: 2 }], jobsOf }), []);
});
test('it asks for every job ci.yml has', () => {
  const jobs = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8').replaceAll('\r', '').split('\njobs:\n')[1];
  const engines = jobs.match(/engine: \[(.*)\]/)[1].split(', ');
  const names = [...jobs.matchAll(/^ {2}([\w-]+):$/gm)].flatMap(([, name]) => (name === 'browser-engines' ? engines.map((engine) => `${name} (${engine})`) : [name]));
  // The parts of a browser job are not asked for by name: a required job needs them, and fails unless all passed.
  const needed = [...jobs.matchAll(/^ {2}([\w-]+):\n([\s\S]*?)(?=^ {2}[\w-]+:$|(?![\s\S]))/gm)].filter(([, , body]) => /if: always\(\)/.test(body))
    .flatMap(([, , body]) => [...body.matchAll(/needs\.([\w-]+)\.result/g)].map((each) => each[1]));
  // These compare a pull request with master: a push to master has nothing to compare.
  const onPullRequests = [...jobs.matchAll(/^ {2}([\w-]+):\n {4}if: github\.event_name == 'pull_request'$/gm)].map(([, name]) => name);
  assert.deepEqual(onPullRequests, ['dependencies', 'sign-off']);
  assert.deepEqual(names.filter((name) => !onPullRequests.includes(name) && !(name.endsWith('-parts') && needed.includes(name))).sort(), [...REQUIRED].sort());
});
