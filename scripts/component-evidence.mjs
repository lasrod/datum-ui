// What a component's screen-reader records say, and the status they and its other evidence give (#389,
// docs/decisions/0089). Used by component-registry.mjs; tested by component-evidence.test.mjs. Nothing here is set by
// hand: a record lists the steps of the component's listening script with what each gave, and the outcome follows.
const RESULTS = ['pass', 'fail', 'not tried'];
const NEEDED = ['reader', 'version', 'browser', 'platform', 'datum', 'date', 'record'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The numbers of the steps in a listening script's "## Steps". */
export const stepsOf = (script) => {
  const part = script.split(/^## Steps\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  return [...part.matchAll(/^(\d+)\. /gm)].map((m) => m[1]);
};

/** What is wrong with a record's own fields, as sentences; none when it can be read. */
export function recordProblems(record, steps) {
  const found = NEEDED.filter((key) => typeof record[key] !== 'string' || !record[key].trim()).map((key) => `a record has no ${key}`);
  if (record.date && !(DAY.test(record.date) && !Number.isNaN(Date.parse(record.date)))) found.push(`"${record.date}" is not a date as 2026-12-31`);
  if ('outcome' in record) found.push('a record gives an outcome; it is worked out from its tasks');
  const tasks = record.tasks && typeof record.tasks === 'object' && !Array.isArray(record.tasks) ? record.tasks : null;
  if (!tasks) return [...found, 'a record has no tasks'];
  for (const [step, result] of Object.entries(tasks)) {
    if (!steps.includes(step)) found.push(`a record has a task "${step}", which is no step of the listening script`);
    if (!RESULTS.includes(result)) found.push(`task ${step} is "${result}", not ${RESULTS.join(', ')}`);
  }
  return found;
}

/** `fail` when a step failed; `pass` when every step of the script passed; else `incomplete`. */
export function outcomeOf(record, steps) {
  const results = Object.values(record.tasks ?? {});
  if (results.includes('fail')) return 'fail';
  return steps.length > 0 && steps.every((step) => record.tasks?.[step] === 'pass') ? 'pass' : 'incomplete';
}

/** The last record of each reader, browser and platform, with its outcome. On one day, the later in the list counts. */
export function latest(records, steps) {
  const last = new Map();
  for (const record of records) {
    const key = [record.reader, record.browser, record.platform].map((s) => String(s).replace(/\s+[\d.]+$/, '').toLowerCase()).join('|');
    if (!last.has(key) || record.date >= last.get(key).date) last.set(key, record);
  }
  return [...last.values()].map((record) => ({ record, outcome: outcomeOf(record, steps) }));
}

/**
 * draft: a gate is not met. stable: a candidate whose last NVDA record on Windows passed, with no reader's last record
 * failed (the owner's choice, decisions/0089). candidate: what is between. deprecated: set by hand.
 */
export function statusOf({ deprecated, missing, records, steps }) {
  if (deprecated) return { status: 'deprecated', next: `deprecated: ${deprecated}` };
  if (missing.length) return { status: 'draft', next: `needs ${missing.join(', ')}` };
  const last = latest(records, steps);
  const failed = last.filter((each) => each.outcome === 'fail');
  if (failed.length) return { status: 'candidate', next: `failed in ${failed.map(({ record }) => `${record.reader} with ${record.browser}`).join(', ')}` };
  const nvda = last.filter(({ record }) => /^nvda$/i.test(record.reader) && /^windows\b/i.test(record.platform));
  if (nvda.some((each) => each.outcome === 'pass')) return { status: 'stable', next: '' };
  return { status: 'candidate', next: nvda.length ? 'needs the rest of its NVDA pass' : 'needs an NVDA pass on Windows' };
}
