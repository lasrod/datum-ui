// Drives the Studio and Translation specimens by keyboard and pointer in a real
// browser, against a running dev server, and checks what unit tests cannot: real
// focus order, layout at sizes, playback staying in step, and emulated preferences.
//
//   node apps/workbench/scripts/interact.mjs [--url http://localhost:5180] [--engine chromium|firefox|webkit]
//     [--only listChecks,treeChecks] [--group 1/2] [--report file.json]
//
// The checks are in families (FAMILIES below): one component's, or a journey across several. --only runs those named;
// --group runs one of several groups that together have every family once. Each family's time is printed at the end,
// and --report saves it with every check's name and result, to compare two runs (families.mjs, #390).
//
// --engine is the browser every check opens its pages in (Chromium by default). A check that only Chromium can
// make (a CDP trace, Chromium's own accessibility tree) prints `skip` with why in another engine; a defect known
// in one engine and not fixed yet is listed in KNOWN below with its reason, prints `known`, and is not counted.
//
// Prints one line per check and exits 1 if any fail. It does not judge how anything
// looks; read the screenshots from shoot.mjs for that.
import { annotateFailure } from './browser-failure.mjs';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { timeAfterMove } from './timing.mjs';
import tableChecks from '../src/components/table/table.checks.mjs';
import treeChecks from '../src/components/tree/tree.checks.mjs';
import selectChecks from '../src/components/select/select.checks.mjs';
import buttonChecks from '../src/components/button/button.checks.mjs';
import noticeChecks from '../src/components/notice/notice.checks.mjs';
import consequencePopoverChecks from '../src/components/consequence-popover/consequence-popover.checks.mjs';
import toggletipChecks from '../src/components/toggletip/toggletip.checks.mjs';
import downloadLinkChecks from '../src/components/download-link/download-link.checks.mjs';
import externalLinkChecks from '../src/components/external-link/external-link.checks.mjs';
import listChecks from '../src/components/list/list.checks.mjs';
import reorderChecks from '../src/components/list/reorder.checks.mjs';
import resultsChecks from '../src/components/list/results.checks.mjs';
import searchFieldChecks from '../src/components/search-field/search-field.checks.mjs';
import markedTextChecks from '../src/components/marked-text/marked-text.checks.mjs';
import choiceFieldChecks from '../src/components/choice-field/choice-field.checks.mjs';
import codeBlockChecks from '../src/components/code-block/code-block.checks.mjs';
import disclosureListChecks from '../src/components/disclosure-list/disclosure-list.checks.mjs';
import arrivalMarkChecks from '../src/components/arrival-mark/arrival-mark.checks.mjs';
import changedTextChecks from '../src/components/changed-text/changed-text.checks.mjs';
import documentBlockChecks from '../src/components/document-block/document-block.checks.mjs';
import fieldChecks from '../src/components/field/field.checks.mjs';
import caretChecks from '../src/components/field/caret.checks.mjs';
import workspaceChecks from '../src/components/workspace/workspace.checks.mjs';
import quantityChecks from '../src/components/quantity/quantity.checks.mjs';
import unavailableWithAReasonChecks from '../src/components/unavailable-with-a-reason/unavailable-with-a-reason.checks.mjs';
import anchoredTooltipChecks from '../src/components/anchored-tooltip/anchored-tooltip.checks.mjs';
import segmentedControlChecks from '../src/components/segmented-control/segmented-control.checks.mjs';
import radioChecks from '../src/components/radio/radio.checks.mjs';
import menuChecks from '../src/components/menu/menu.checks.mjs';
import menuBarChecks from '../src/components/menu-bar/menu-bar.checks.mjs';
import contextMenuChecks from '../src/components/context-menu/context-menu.checks.mjs';
import dialogChecks from '../src/components/dialog/dialog.checks.mjs';
import toolbarChecks from '../src/components/toolbar/toolbar.checks.mjs';
import subjectCommitAndReferenceChecks from '../src/components/subject-commit-and-reference/subject-commit-and-reference.checks.mjs';
import statusChecks from '../src/components/status/status.checks.mjs';
import statusBarChecks from '../src/components/status-bar-button/status-bar.checks.mjs';
import panelAndSectionChecks from '../src/components/panel-and-section/panel-and-section.checks.mjs';
import rtlAndForcedColoursChecks from './rtl-and-forced-colours.mjs';
import narrowWindowChecks from './narrow-windows.mjs';
import exampleIndexChecks from './example-index.mjs';
import exampleAloneChecks from './example-alone.mjs';
import comparisonChecks from './comparison.mjs';
import studioJourneys from './journeys-studio.mjs';
import taskJourneys from './journeys-tasks.mjs';
import overlayJourneys from './journeys-overlays.mjs';
import { groupOf, pick, recorder } from './families.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const url = args.url ?? 'http://localhost:5180';
const hash = (settings = {}) =>
  `${url}/#${new URLSearchParams({ page: 'screen-studio', theme: 'dark', density: 'compact', locale: 'en', ...settings })}`;
const studio = hash();

const engine = args.engine ?? 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(engine)) throw new Error(`--engine is chromium, firefox or webkit, not ${engine}`);

/**
 * Defects known in one engine and left there, each with why (#63): the check still runs and prints `known`, and is
 * not counted as failed. Matched by the start of a check's name. One that passes again fails the run, so this list
 * is emptied as they are fixed.
 */
const KNOWN = {
  chromium: {},
  firefox: {},
  webkit: {},
};
/**
 * What an engine cannot be asked at all, by a pattern in a check's name, with why: the check runs, and is listed as
 * skipped whatever it finds.
 */
const NOT_IN = {
  chromium: [],
  firefox: [],
  webkit: [[/forced colou?rs/i, 'WebKit matches (forced-colors: active) when it is emulated but forces no colour: Safari has no forced-colours mode']],
};
const times = recorder({ engine, group: args.group ?? 'all' });
let failed = 0;
const check = (name, ok, detail = '') => {
  const cannot = NOT_IN[engine].find(([pattern]) => pattern.test(name));
  if (cannot) return skip(name, cannot[1]);
  const known = Object.entries(KNOWN[engine]).find(([start]) => name.startsWith(start));
  if (known) {
    console.log(`${ok ? 'FAIL' : 'known'}  ${name}${ok ? '  (passes now: take it out of KNOWN)' : `  (${known[1]})${detail ? `  (${detail})` : ''}`}`);
    times.result(name, ok ? 'fail' : 'known');
    if (ok) failed += 1;
    return;
  }
  times.result(name, ok ? 'pass' : 'fail');
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) {
    annotateFailure(`${engine}: ${name} ${detail}`);
    failed += 1;
  }
};
let skipped = 0;
/** A check this engine cannot make, said with why rather than left out. */
const skip = (name, reason) => {
  times.result(name, 'skip');
  console.log(`skip  ${name}  (${reason})`);
  skipped += 1;
};
/** `check` in Chromium; elsewhere the same check is listed as skipped, with `reason`. */
const chromiumOnly = (reason) => (engine === 'chromium' ? check : (name) => skip(name, reason));
const TRACE = 'a main-thread task is timed from a Chromium trace, through CDP; Firefox and WebKit give Playwright none';
const AX_TREE = 'reads Chromium\'s own accessibility tree through CDP; Firefox and WebKit give Playwright no access to theirs';
/**
 * The engines a check that compares engines, or one about a single engine's behaviour, runs in: all three in a
 * Chromium run, which stays the whole of what one run can say, and in another run only that engine.
 */
const enginesToCompare = engine === 'chromium' ? ['chromium', 'webkit', 'firefox'] : [engine];
/** What every component's checks are given about the engine they run in. */
const inEngine = { engine, skip, chromiumOnly, TRACE, AX_TREE, enginesToCompare };
/**
 * Runs one component's checks with the helpers they ask for. One that throws counts as a failed check and the
 * others still run, so a run in another engine says everything that is wrong there, not only the first thing.
 */
async function guard(checks, helpers) {
  times.begin(checks.name);
  try {
    await checks({ ...inEngine, ...helpers });
  } catch (error) {
    check(`${checks.name}: ran to the end`, false, String(error.message ?? error).split('\n')[0]);
  }
  times.end();
}

// Every check opens its pages in `--engine`. A check of layout that engines draw differently also runs in the
// other two in a Chromium run (#326, where WebKit laid a fieldset's legend out of the grid); each engine is
// launched once, when first asked.
const browser = await { chromium, firefox, webkit }[engine].launch();
const engines = { [engine]: browser };
async function open(hash, { engine: wanted = engine, ...options } = {}) {
  engines[wanted] ??= await { chromium, firefox, webkit }[wanted].launch();
  const context = await engines[wanted].newContext({ viewport: { width: 1600, height: 1000 }, ...options });
  // As long as settle() allows for the first render: Firefox takes 5 to 25 s over the Components page, by the machine (#390).
  context.setDefaultNavigationTimeout(60000);
  const page = await context.newPage();
  await page.goto(hash);
  await settle(page, wanted);
  return page;
}
/**
 * A page in Chromium at the browser's own zoom, as Ctrl and + sets it: the window holds fewer CSS pixels, and the page's
 * pixel ratio rises. The zoom is a profile's default, which the headless shell does not read, so this is the full browser.
 */
async function zoomed(hash, zoom) {
  const profile = mkdtempSync(join(tmpdir(), 'datum-zoom-'));
  mkdirSync(join(profile, 'Default'));
  writeFileSync(join(profile, 'Default', 'Preferences'), JSON.stringify({ partition: { default_zoom_level: { x: Math.log(zoom) / Math.log(1.2) } } }));
  const context = await chromium.launchPersistentContext(profile, { channel: 'chromium', viewport: null, args: ['--window-size=1400,1000'] });
  context.setDefaultNavigationTimeout(60000);
  const page = await context.newPage();
  await page.goto(hash);
  await settle(page, 'chromium');
  return { page, close: async () => { await context.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } };
}
/** Waits for a page to load: its network quiet in Chromium, and its first render with its fonts in all. */
async function settle(page, name = engine) {
  // WebKit's network-idle does not come against the dev server, with nothing pending: there, the first render.
  if (name === 'chromium') await page.waitForLoadState('networkidle');
  else await page.waitForFunction(() => document.querySelector('#root')?.childElementCount > 0, null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
}

const active = (page) => page.evaluate(() => {
  const el = document.activeElement;
  return el?.getAttribute('aria-label') || el?.textContent?.trim().slice(0, 40) || el?.tagName;
});
const box = (page, selector) => page.locator(selector).first().boundingBox();

/**
 * Which way a drawn chevron points, run in the page on its element (`locator.evaluate(chevronPoints, '::after')`):
 * the corner its two drawn sides meet at, as the browser computed them, turned by its computed `rotate`. One of
 * up, down, left, right, or what it is between them.
 */
function chevronPoints(el, pseudo) {
  const s = getComputedStyle(el, pseudo);
  if (s.content === 'none' || s.display === 'none') return 'none';
  const drawn = (side) => parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== 'none';
  const x = (drawn('Right') ? 1 : 0) - (drawn('Left') ? 1 : 0);
  const y = (drawn('Bottom') ? 1 : 0) - (drawn('Top') ? 1 : 0);
  const turn = s.rotate === 'none' ? 0 : (parseFloat(s.rotate) * Math.PI) / 180;
  const px = Math.round(x * Math.cos(turn) - y * Math.sin(turn));
  const py = Math.round(x * Math.sin(turn) + y * Math.cos(turn));
  return { '0,1': 'down', '0,-1': 'up', '1,0': 'right', '-1,0': 'left' }[`${px},${py}`] ?? `${px},${py}`;
}

/**
 * The longest main-thread task while `action` runs and the page settles, in ms, from a Chromium
 * trace: what Assurance Forge's 50 ms budget is about (#40). This runs against the development
 * build, where React checks and logs more; the production build is recorded in decisions/0043.
 */
async function longestTask(page, action) {
  if (engine !== 'chromium') {
    await action();
    return NaN;
  }
  await browser.startTracing(page, { categories: ['toplevel', 'disabled-by-default-devtools.timeline'] });
  await action();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 200)))));
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString());
  const main = new Set(traceEvents.filter((e) => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`));
  return Math.max(0, ...traceEvents.filter((e) => e.ph === 'X' && /RunTask$/.test(e.name) && main.has(`${e.pid}:${e.tid}`)).map((e) => e.dur / 1000));
}
/** The rows a list renders, the most it may, and whether the focused row is inside its scroller's view. */
const windowState = (list) => list.evaluate((el) => {
  const rows = el.querySelectorAll(':scope > [role="treeitem"], :scope > [role="row"]');
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  const row = rows[0]?.getBoundingClientRect().height ?? 1;
  const active = document.activeElement;
  const r = active.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const head = el.closest('table')?.querySelector('thead')?.getBoundingClientRect().bottom ?? b.top;
  return {
    // The view, 10 rows at each end, and the kept rows (focused, Tab stop) with a tree's rows above them and above the view: at most 8.
    rendered: rows.length, most: Math.ceil(box.clientHeight / row) + 1 + 2 * 10 + 8,
    focusedIn: el.contains(active), inView: r.top >= Math.max(b.top, head) - 0.5 && r.bottom <= b.bottom + 0.5,
    text: active.textContent.trim().slice(0, 30), scrollHeight: box.scrollHeight, row,
  };
});

// What a family took on GitHub, in seconds, as the mean of the three engines: a weight for --group, and no limit. 10 for one not here.
const SECONDS = {
  toolbarChecks: 55, studioJourneys: 162, treeChecks: 44, taskJourneys: 21, menuBarChecks: 42, workspaceChecks: 34,
  contextMenuChecks: 14, anchoredTooltipChecks: 29, tableChecks: 89, selectChecks: 41, buttonChecks: 29,
  subjectCommitAndReferenceChecks: 9, overlayJourneys: 67, quantityChecks: 6, dialogChecks: 34, statusChecks: 34,
  noticeChecks: 20, toggletipChecks: 58, externalLinkChecks: 25, downloadLinkChecks: 13, listChecks: 123,
  reorderChecks: 8, fieldChecks: 123, caretChecks: 7, codeBlockChecks: 15, changedTextChecks: 12, arrivalMarkChecks: 12,
  documentBlockChecks: 10, disclosureListChecks: 26, choiceFieldChecks: 21, consequencePopoverChecks: 29,
  statusBarChecks: 17, unavailableWithAReasonChecks: 46, panelAndSectionChecks: 17, segmentedControlChecks: 21,
  radioChecks: 42, menuChecks: 19, rtlAndForcedColoursChecks: 60, narrowWindowChecks: 49, exampleIndexChecks: 20,
  exampleAloneChecks: 25,
  comparisonChecks: 13, resultsChecks: 20, searchFieldChecks: 20, markedTextChecks: 12,
};

// Every family of checks, in the order they run. One that is not here is not run.
const FAMILIES = [
  // --- Toolbar entry, before any arrow key -----------------------------------------
  [toolbarChecks, { open, studio, check, active, hash, zoomed, engine }],
  [studioJourneys, { active, box, browser, check, engine, hash, open, settle, studio }],
  // --- Tree: the outliner, and a long tree of 5,010 rows (decisions/0043) ----------------------
  [treeChecks, { open, hash, studio, check, active, box, windowState, longestTask }],
  [taskJourneys, { check, engine, hash, open, skip }],
  // --- Menu bar: titles, menus, submenus and unavailable items, by keyboard and pointer ----------------
  [menuBarChecks, { hash, check, open }],
  // --- Three stacked views: a seam moves only the end of its view -------------------------------------
  [workspaceChecks, { hash, check, open }],
  // --- Context menu: at the pointer, from the keyboard at the node, near the edges, what closes it, the light theme and forced colours ---
  [contextMenuChecks, { hash, check, open }],
  // --- A definition on a canvas: a tooltip at a rectangle, its timing, and what closes it ---------
  [anchoredTooltipChecks, { hash, check, open, timeAfterMove }],
  // --- Table: one Tab stop, rows, headings, sort, the sticky head, cut cells ----------------------
  [tableChecks, { open, hash, check, active, box, windowState, longestTask }],
  // --- Select: keys, an unavailable option's reason, the cut value's tooltip, right to left, forced colours ---
  [selectChecks, { hash, check, open, active }],
  [buttonChecks, { hash, check, open, chevronPoints }],
  // --- A reference in running text (#147, decisions/0059) -------------------
  [subjectCommitAndReferenceChecks, { hash, check, open }],
  [overlayJourneys, { check, hash, open, studio }],
  // --- A count: whole, with no unit column, and its Escape in a dialog (#171, #172) ---------------
  [quantityChecks, { hash, check, open }],
  // --- Dialog: its body's spacing, forced colours, and where its focus starts and returns (#125, #174) ---
  [dialogChecks, { hash, check, open, active }],
  // --- Status: a status that wraps keeps its glyph on its first line (#155), and what a button in a dialog did, beside it (#156) ---
  [statusChecks, { hash, check, open }],
  // --- Notice: arrives without focus, F6 in and back, Escape, and inside its corner ------------------
  [noticeChecks, { hash, check, open, active }],
  // --- Toggletip: keys, focus, what closes it, hover timing, its caret, the flip, its hit area ------
  [toggletipChecks, { hash, check, open, active, box, timeAfterMove }],
  [externalLinkChecks, { hash, check, open, active }],
  [downloadLinkChecks, { hash, check, open }],
  [listChecks, { hash, check, open }],
  [reorderChecks, { hash, check, open }],
  // --- A search field over its results: manual activation, more of a group, marks, a thousand rows (decisions/0093, 0094) ---
  [resultsChecks, { hash, check, open }],
  [searchFieldChecks, { hash, check, open }],
  [markedTextChecks, { hash, check, open }],
  [fieldChecks, { hash, check, open }],
  [caretChecks, { hash, check, open, engine }],
  [codeBlockChecks, { hash, check, open }],
  [changedTextChecks, { hash, check, open }],
  // --- Arrival mark: once for a change, never at first, none in reduced motion or forced colours (decisions/0099) ---
  [arrivalMarkChecks, { hash, check, open, engine }],
  [documentBlockChecks, { hash, check, open }],
  [disclosureListChecks, { hash, check, open, active }],
  [choiceFieldChecks, { hash, check, open }],
  // --- Consequence popover: informing with Undo, confirming after a menu command, and the menu's help ---
  [consequencePopoverChecks, { hash, check, open, active, box }],
  // --- Status-bar button, its progress, and the message slot (decisions/0037) ----------
  [statusBarChecks, { hash, check, open }],
  // --- Unavailable controls that say why (decisions/0038) -------------------------------------
  [unavailableWithAReasonChecks, { hash, studio, check, open, timeAfterMove }],
  // --- Subheadings; Section: a toggletip after its title, and the button form it needs (decisions/0041, #56) -------
  [panelAndSectionChecks, { hash, studio, check, open, chevronPoints }],
  // --- A segment's target is the control's full height, wrapped too (#246) -------------------
  [segmentedControlChecks, { hash, check, open }],
  // --- Radio: none chosen, the arrows across a list's groups, the (?)'s target, rings at a scroll area's edges (#325) ---
  [radioChecks, { hash, check, open }],
  // --- Menu: a note that is an address, an item with a note, and labels' one start (#123, #281, #248) ---
  [menuChecks, { hash, check, open }],
  // --- Right to left and forced colours across the page and screens (#63) ----------------------------
  [rtlAndForcedColoursChecks, { hash, check, open, chevronPoints }],
  // --- The workbench's own pages in narrow and low windows (#382) -------------------------------------
  [narrowWindowChecks, { hash, check, open }],
  [exampleIndexChecks, { hash, check, open }],
  [exampleAloneChecks, { hash, check, open }],
  [comparisonChecks, { hash, check, open }],
];

const all = FAMILIES.map(([checks, helpers]) => ({ name: checks.name, checks, helpers }));
const only = args.only?.split(',');
const unknown = only?.filter((name) => !all.some((family) => family.name === name)) ?? [];
if (unknown.length) throw new Error(`--only names ${unknown.join(', ')}, which is no family. There are: ${all.map((f) => f.name).join(', ')}`);
for (const { checks, helpers } of pick(all, groupOf(args.group), SECONDS).filter(({ name }) => !only || only.includes(name))) await guard(checks, helpers);

await Promise.all(Object.values(engines).map((b) => b.close()));
times.print();
if (args.report) times.save(args.report);
const skips = skipped ? `, ${skipped} skipped in ${engine} (each says why)` : '';
console.log(failed ? `\n${failed} failed in ${engine}${skips}` : `\nall passed in ${engine}${skips}`);
process.exit(failed ? 1 : 0);
