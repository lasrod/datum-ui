// Three parts of `pnpm accept` together run what the whole does, each step once (docs/decisions/0090).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const steps = (...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/accept.mjs', '--list', ...args], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  return stdout.trim().split('\n').map((line) => line.trim());
};

for (const engine of ['chromium', 'firefox', 'webkit']) {
  test(`${engine}: every step is in one part, and the interaction's families in all`, () => {
    const whole = steps('--engine', engine);
    const parts = [1, 2, 3].map((part) => steps('--engine', engine, '--part', `${part}/3`));
    for (const part of parts) assert.equal(part.filter((name) => name === 'Interaction').length, 1);
    const others = (list) => list.filter((name) => name !== 'Interaction');
    assert.deepEqual(parts.flatMap(others).sort(), others(whole).sort());
    assert.equal(whole.includes('Visual comparison'), engine === 'chromium');
  });
}

test('a part that is not one of its count is refused', () => {
  assert.notEqual(spawnSync(process.execPath, ['scripts/accept.mjs', '--list', '--part', '4/3']).status, 0);
});

test('merging and releasing wait for all the parts, by the names they have', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const job = (name) => ci.split(/^(?= {2}[\w-]+:$)/m).find((each) => each.startsWith(`  ${name}:`));
  for (const [name, needs] of [['browser', ['chromium-parts']], ['browser-engines', ['firefox-parts', 'webkit-parts']]]) {
    assert.match(job(name), /^ {4}if: always\(\)$/m);
    assert.match(job(name), /test "\$RESULT" = success/);
    for (const part of needs) {
      assert.match(job(name).match(/needs: (.*)/)[1], new RegExp(part));
      assert.ok(job(name).includes(`needs.${part}.result`));
      assert.match(job(part), new RegExp(`engine: ${part.replace('-parts', '')}$`, 'm'));
    }
  }
});
