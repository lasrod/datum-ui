// Runs the browser checks a family at a time, and says how long each took (#390). A family is one component's checks,
// or one journey across several, and stays whole. Used by interact.mjs; tested by families.test.mjs.
//
//   --group 1/2     only the first of two groups. Every family is in exactly one group, whatever the count.
//   --report file   what ran, as JSON: each family's time and each check's name and result, to compare two runs.
import { writeFileSync } from 'node:fs';

/** "1/2" as { index: 0, count: 2 }; none for the whole. */
export function groupOf(text) {
  if (text === undefined) return { index: 0, count: 1 };
  const [, index, count] = /^(\d+)\/(\d+)$/.exec(text) ?? [];
  if (!index || Number(index) < 1 || Number(index) > Number(count)) throw new Error(`--group is as 1/2, not ${text}`);
  return { index: Number(index) - 1, count: Number(count) };
}

/**
 * The families of one group. The longest first, each to the group with the least so far, by `seconds`: a measured
 * time is a weight, and one that is missing or out of date changes how even the groups are and never what is run.
 */
export function pick(families, { index, count }, seconds = {}) {
  const total = Array.from({ length: count }, () => 0);
  const group = new Map();
  const weight = (name) => seconds[name] ?? 10;
  for (const { name } of [...families].sort((a, b) => weight(b.name) - weight(a.name) || a.name.localeCompare(b.name))) {
    const least = total.indexOf(Math.min(...total));
    group.set(name, least);
    total[least] += weight(name);
  }
  return families.filter(({ name }) => group.get(name) === index);
}

/** Keeps the time and the results of each family, and prints the times, the longest first. */
export function recorder(about) {
  const families = [];
  let current = null;
  const started = performance.now();
  return {
    begin(name) { current = { name, ms: 0, checks: [], from: performance.now() }; families.push(current); },
    end() { const { from, ...rest } = current; Object.assign(families.at(-1), rest, { ms: Math.round(performance.now() - from) }); delete families.at(-1).from; current = null; },
    result(name, result) { current?.checks.push({ name, result }); },
    print() {
      console.log('\n--- Time by family');
      for (const { name, ms, checks } of [...families].sort((a, b) => b.ms - a.ms)) console.log(`${(ms / 1000).toFixed(1).padStart(7)} s  ${name}  (${checks.length} checks)`);
      console.log(`${((performance.now() - started) / 1000).toFixed(1).padStart(7)} s  in all`);
    },
    save(file) { writeFileSync(file, `${JSON.stringify({ ...about, ms: Math.round(performance.now() - started), families }, null, 1)}\n`); },
  };
}
