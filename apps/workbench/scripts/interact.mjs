// Drives the Studio and Translation specimens by keyboard and pointer in a real
// browser, against a running dev server, and checks what unit tests cannot: real
// focus order, layout at sizes, playback staying in step, and emulated preferences.
//
//   node apps/workbench/scripts/interact.mjs [--url http://localhost:5180]
//
// Prints one line per check and exits 1 if any fail. It does not judge how anything
// looks; read the screenshots from shoot.mjs for that.
import { chromium } from 'playwright';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const url = args.url ?? 'http://localhost:5180';
const hash = (settings = {}) =>
  `${url}/#${new URLSearchParams({ page: 'screen-studio', theme: 'dark', density: 'compact', locale: 'en', ...settings })}`;
const studio = hash();

const browser = await chromium.launch();
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed += 1;
};

async function open(hash, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, ...options });
  const page = await context.newPage();
  await page.goto(hash);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const active = (page) => page.evaluate(() => {
  const el = document.activeElement;
  return el?.getAttribute('aria-label') || el?.textContent?.trim().slice(0, 40) || el?.tagName;
});
const box = (page, selector) => page.locator(selector).first().boundingBox();

// --- Toolbar entry, before any arrow key -----------------------------------------
{
  const page = await open(studio);
  const bar = page.locator('.scr-studio-project');
  const buttons = bar.locator('.datum-button:not(:disabled)');
  const stops = await buttons.evaluateAll((items) => items.filter((b) => b.tabIndex === 0).length);
  check('project bar: one tab stop among its buttons, before any arrow key', stops === 1, `${stops}`);

  await buttons.first().focus();
  const first = await active(page);
  await page.keyboard.press('ArrowRight');
  const second = await active(page);
  check('project bar: an arrow moves between buttons', first !== second, `${first} -> ${second}`);
  await page.keyboard.press('Tab');
  const after = await page.evaluate(() => document.activeElement?.closest('.datum-segmented') !== null);
  check('project bar: Tab leaves the buttons for the mode control', after, await active(page));
  await page.context().close();
}

// --- Selection and focus together --------------------------------------------------
{
  const page = await open(studio);
  await page.locator('.scr-studio [role="treeitem"][aria-selected="true"]').first().focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const heading = await page.locator('.scr-studio-inspector .datum-panel-subject').textContent();
  check('outliner: arrow keys move selection, and the inspector follows', heading === 'Target 2', heading);
  const label = await page.locator('.scr-viewport-canvas').getAttribute('aria-label');
  check('viewport: its text alternative names the selection', label.includes('Target 2'), label);
  const ring = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return { offset: style.outlineOffset, edge: style.boxShadow };
  });
  // Geometry only: this says the numbers are as intended, not that it looks right.
  check('outliner: a focused selection shows its edge inside the ring', ring.offset === '-2px' && ring.edge.includes('3px 0px 0px 0px inset'), JSON.stringify(ring));
  await page.context().close();
}

// --- Outliner tree ---------------------------------------------------------------------
{
  const page = await open(studio);
  await page.getByRole('radio', { name: 'Road' }).check({ force: true });
  const lane = page.getByRole('treeitem', { name: /^Lane −1/ });
  const road = page.getByRole('treeitem', { name: /^road_0412/ });
  await lane.click();
  check('tree: a child row is one level deeper', (await lane.getAttribute('aria-level')) === '2');
  await page.keyboard.press('ArrowLeft');
  check('tree: Left on a child moves to its parent, and selects it', (await road.getAttribute('aria-selected')) === 'true' && await road.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('ArrowLeft');
  check('tree: Left on an open branch closes it', (await road.getAttribute('aria-expanded')) === 'false' && (await lane.count()) === 0);
  await page.keyboard.press('ArrowRight');
  check('tree: Right opens it again', (await road.getAttribute('aria-expanded')) === 'true');
  await lane.click();
  await road.locator('.datum-tree-toggle').click();
  check('tree: closing over the focused row moves focus to the branch, not <body>', await road.evaluate((el) => el === document.activeElement), await active(page));
  check('tree: the mark toggles without selecting', (await road.getAttribute('aria-selected')) === 'false');
  const target = await road.locator('.datum-tree-toggle').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const after = getComputedStyle(el, '::after');
    return { width: r.width - 2 * parseFloat(after.insetInlineStart), height: r.height - 2 * parseFloat(after.insetBlockStart) };
  });
  check('tree: the mark is a 24px target', target.width >= 24 && target.height >= 24, JSON.stringify(target));
  await page.context().close();
}

// --- Long names in narrow rows -------------------------------------------------------
{
  const page = await open(hash({ page: 'components' }));
  const spill = await page.evaluate(() => [...document.querySelectorAll('.datum-list-item')].flatMap((row) => {
    const r = row.getBoundingClientRect();
    const label = row.querySelector('.datum-list-item-label')?.getBoundingClientRect();
    const meta = row.querySelector('.datum-list-item-meta')?.getBoundingClientRect();
    const out = [];
    if (label && label.right > r.right + 0.5) out.push(`${row.textContent}: name past the row`);
    if (meta && meta.right > r.right + 0.5) out.push(`${row.textContent}: kind past the row`);
    if (label && meta && label.right > meta.left + 0.5) out.push(`${row.textContent}: name over the kind`);
    return out;
  }));
  check('list rows: a long identifier never pushes the name or the kind out of the row', spill.length === 0, spill.join('; '));
  await page.context().close();
}

// --- A long tree: 5,010 rows, only those in view rendered (decisions/0043) ------------------
/**
 * The longest main-thread task while `action` runs and the page settles, in ms, from a Chromium
 * trace: what Assurance Forge's 50 ms budget is about (#40). This runs against the development
 * build, where React checks and logs more; the production build is recorded in decisions/0043.
 */
async function longestTask(page, action) {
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
{
  const page = await open(hash({ page: 'components', fixture: 'stress' }));
  const tree = page.getByRole('tree', { name: 'Storyboard' });
  await tree.scrollIntoViewIfNeeded();
  const first = await windowState(tree);
  check('long tree: of 5,010 rows, only those in view and a few beyond are in the page', first.rendered <= first.most, `${first.rendered} rendered, at most ${first.most}`);
  check('long tree: its scroller is as tall as every row, so the scrollbar says where the view is', Math.abs(first.scrollHeight - (5010 * first.row + 8)) <= first.row, `${first.scrollHeight} px for rows of ${first.row} px`);
  await tree.locator('[role="treeitem"][tabindex="0"]').focus();
  const times = {};
  times.key = await longestTask(page, () => page.keyboard.press('ArrowDown'));
  times.end = await longestTask(page, () => page.keyboard.press('End'));
  let state = await windowState(tree);
  check('long tree: End reaches the last row: rendered, focused and in view', state.text.startsWith('Event 10.10.49') && state.focusedIn && state.inView, JSON.stringify(state));
  await page.keyboard.press('Home');
  state = await windowState(tree);
  check('long tree: Home returns to the first row, in view', state.text.startsWith('Act 1') && state.inView, JSON.stringify(state));
  // Typing a name reaches a row 500 rows on, far out of view.
  times.typeahead = await longestTask(page, () => page.keyboard.press('a'));
  state = await windowState(tree);
  check('long tree: typing a name reaches a row far out of view, and brings it into view', state.text.startsWith('Act 2') && state.inView, JSON.stringify(state));
  times.collapse = await longestTask(page, () => page.keyboard.press('ArrowLeft'));
  const closed = await page.evaluate(() => document.activeElement.getAttribute('aria-expanded'));
  times.expand = await longestTask(page, () => page.keyboard.press('ArrowRight'));
  state = await windowState(tree);
  check('long tree: closing and opening a branch of 490 rows keeps the focus on it', closed === 'false' && state.text.startsWith('Act 2') && state.focusedIn
    && await page.evaluate(() => document.activeElement.getAttribute('aria-expanded')) === 'true', JSON.stringify(state));
  // Scrolled away with the wheel, the focused row stays in the page with the focus; an arrow key
  // continues from it and brings the next row into view.
  await tree.hover();
  await page.mouse.wheel(0, 30000);
  await page.waitForTimeout(300);
  state = await windowState(tree);
  check('long tree: scrolled away, the focused row stays in the page and keeps the focus', state.text.startsWith('Act 2') && state.focusedIn && !state.inView && state.rendered <= state.most, JSON.stringify(state));
  // The rendered rows are a tree of their own: each follows its parent, so an engine that takes a
  // flat tree's parent from the nearest earlier row of a lower level gets it right.
  const orphans = await tree.evaluate((ul) => {
    const rows = [...ul.querySelectorAll(':scope > [role="treeitem"]')];
    const parent = (value) => value.match(/^(a\d+m\d+)e/)?.[1] ?? value.match(/^(a\d+)m/)?.[1] ?? null;
    return rows.flatMap((row, i) => {
      const level = Number(row.getAttribute('aria-level'));
      const before = rows.slice(0, i).reverse().find((r) => Number(r.getAttribute('aria-level')) < level);
      return (before?.dataset.value ?? null) === parent(row.dataset.value) ? [] : [row.dataset.value];
    });
  });
  check('long tree: every rendered row follows its parent, and so do the kept rows', orphans.length === 0, orphans.slice(0, 5).join(', '));
  await page.keyboard.press('ArrowDown');
  state = await windowState(tree);
  check('long tree: an arrow key then continues from the focused row, and brings it into view', state.text.startsWith('Maneuver 2.1') && state.inView, JSON.stringify(state));
  const bar = page.locator('[data-tree-stress]');
  times.rename = await longestTask(page, () => bar.getByRole('button', { name: 'Rename the selected row' }).click());
  const renamed = await tree.getByRole('treeitem', { name: /^Maneuver 2\.1 \(renamed\)/ }).count();
  times.add = await longestTask(page, () => bar.getByRole('button', { name: 'Add a row after it' }).click());
  const added = await tree.getByRole('treeitem', { name: /^Added event 1/ }).getAttribute('aria-selected');
  check('long tree: an edit renames a row, and another adds one', renamed === 1 && added === 'true', `${renamed}, ${added}`);
  times.open = await longestTask(page, () => bar.getByRole('button', { name: 'Open again' }).click());
  const summary = Object.entries(times).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
  // Assurance Forge's budget is 50 ms a task. The development build measured 8 to 22 ms here, the
  // production build 9 to 18 ms (decisions/0043), so 50 ms leaves more than twice the margin.
  check('long tree: no task over 50 ms, even in the development build: open, a key, End, typing, a branch of 490 rows, an edit',
    Object.values(times).every((t) => t < 50), `${summary} ms`);
  await page.context().close();
}

// --- Edit, validate, apply, by keyboard ----------------------------------------------
{
  const page = await open(studio);
  await page.getByRole('radio', { name: 'Road' }).check({ force: true });
  await page.getByRole('treeitem', { name: /^Lane −1/ }).click();
  const field = page.getByRole('spinbutton', { name: 'Lane width' });
  await field.fill('1.20');
  const apply = page.getByRole('button', { name: 'Apply' });
  check('apply: unavailable while a field is invalid', (await apply.getAttribute('aria-disabled')) === 'true');
  await field.press('Enter');
  check('lane width: an out-of-range entry is invalid', (await field.getAttribute('aria-invalid')) === 'true');
  check('enter: does not commit an invalid value', (await page.locator('.scr-studio-status').textContent()).includes('1 warning'));

  await field.fill('2.20');
  await field.press('Enter');
  const status = await page.locator('.scr-studio-status').textContent();
  check('enter: commits a valid value, and the count follows', status.includes('2 warnings'), status);
  check('the field keeps focus after Enter', await field.evaluate((el) => el === document.activeElement));
  await page.context().close();
}

// --- Playback: strip, charts and viewport on one clock --------------------------------
{
  const page = await open(studio);
  const clock = () => page.locator('.scr-studio-strip output').textContent();
  const value = () => page.locator('.datum-chart-value').first().textContent();
  const start = await clock();
  const startValue = await value();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Pause' }).click();
  const stopped = await clock();
  const movedValue = await value();
  await page.waitForTimeout(200);
  check('playback: the clock runs and stops', start !== stopped && stopped === (await clock()), `${start} -> ${stopped}`);
  check('playback: chart readouts follow the clock', startValue !== movedValue, `${startValue} -> ${movedValue}`);

  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await page.getByRole('button', { name: '00:24.60: go to this moment' }).click();
  check('events: a row seeks the shared clock', (await clock()) === '00:24.60', await clock());
  await page.getByRole('button', { name: /^Target 1: open/ }).click();
  check('events: a row selects its object', (await page.locator('.scr-studio-inspector .datum-panel-subject').textContent()) === 'Target 1');
  await page.context().close();
}

// --- Layout at the sizes that used to fail ---------------------------------------------
// Width and height minimums in CSS pixels: wide and medium tiers keep the column
// minimum, the narrow tier gives the viewport the whole width of what it has.
for (const [name, viewport, settings, minWidth, minHeight] of [
  ['1600 × 1000', { width: 1600, height: 1000 }, {}, 576, 208],
  ['1280 × 800', { width: 1280, height: 800 }, {}, 576, 208],
  ['1024 × 768', { width: 1024, height: 768 }, {}, 576, 208],
  // 800 wide: the 12rem page list, the 8px gaps and a 17rem inspector leave the viewport 440.
  ['800 × 600', { width: 800, height: 600 }, {}, 440, 208],
  ['640 × 800', { width: 640, height: 800 }, {}, 448, 208],
  ['both themes, 1600', { width: 1600, height: 1000 }, { theme: 'both' }, 448, 208],
  ['both themes, 1024', { width: 1024, height: 768 }, { theme: 'both' }, 576, 208],
  ['specimen only, 1600', { width: 1600, height: 1000 }, { view: 'specimen' }, 576, 208],
  ['touch, 1024', { width: 1024, height: 768 }, { density: 'touch' }, 448, 208],
  ['stress, 1024', { width: 1024, height: 768 }, { fixture: 'stress' }, 576, 208],
]) {
  const page = await open(hash(settings), { viewport });
  const canvas = await box(page, '.scr-viewport-canvas');
  const clipped = await page.evaluate(() => [...document.querySelectorAll('.wb-stage .datum-button, .wb-stage .datum-segmented, .wb-stage output')]
    .filter((el) => el.getBoundingClientRect().width > 0)
    .filter((el) => { const r = el.getBoundingClientRect(); return r.right > el.closest('.wb-stage').getBoundingClientRect().right + 1; }).length);
  check(`${name}: viewport keeps its minimum area`, canvas.width >= minWidth && canvas.height >= minHeight, `${Math.round(canvas.width)} × ${Math.round(canvas.height)}`);
  check(`${name}: no control runs off the stage`, clipped === 0, `${clipped}`);
  await page.context().close();
}

// --- Below the frame's minimums the stage scrolls, and nothing sits under the canvas -------
for (const [name, viewport, settings] of [
  ['640 × 400', { width: 640, height: 400 }, { view: 'specimen' }],
  ['320 × 568', { width: 320, height: 568 }, { view: 'specimen' }],
  ['1024 × 768 workbench', { width: 1024, height: 768 }, {}],
]) {
  const page = await open(hash(settings), { viewport });
  if (viewport.width === 1024) {
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await page.setViewportSize({ width: 1023, height: 768 });
    await page.waitForTimeout(200);
  }
  const hit = await page.evaluate(() => {
    const segment = document.querySelector('.scr-studio-project input[value="area"]').closest('label');
    segment.scrollIntoView({ block: 'center' });
    const r = segment.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('label') === segment;
  });
  check(`${name}: the mode control is on top, not under the canvas`, hit);
  const apply = await page.evaluate(() => {
    const button = [...document.querySelectorAll('.scr-studio .datum-button')].find((b) => b.textContent === 'Apply');
    if (!button) return 'in a tab';
    const stage = document.querySelector('.wb-stage');
    return stage.scrollHeight > stage.clientHeight || button.getBoundingClientRect().bottom <= innerHeight ? 'reachable' : 'stranded';
  });
  check(`${name}: Apply can be reached by pointer`, apply !== 'stranded', apply);
  await page.context().close();
}

// --- The geodata viewer: overlays never cover each other's controls --------------------------
for (const [name, viewport] of [['512 × 384', { width: 512, height: 384 }], ['320 × 568', { width: 320, height: 568 }], ['320 × 256', { width: 320, height: 256 }]]) {
  const page = await open(hash({ page: 'screen-geo', view: 'specimen' }), { viewport });
  const blocked = await page.evaluate(() => [...document.querySelectorAll('.scr-geo input, .scr-geo .datum-button')].filter((el) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const scope = el.closest('label') ?? el;
    return !(top && (scope.contains(top) || top.contains(scope)));
  }).length);
  check(`geodata, ${name}: every control is reachable`, blocked === 0, `${blocked} covered`);
  await page.context().close();
}

// --- Focus survives actions that remove the focused control ----------------------------------
{
  const page = await open(studio);
  await page.getByRole('button', { name: '−1: open lane' }).focus();
  await page.keyboard.press('Enter');
  const onSubject = await page.evaluate(() => document.activeElement?.classList.contains('datum-panel-subject'));
  check('reference: focus moves to the new subject', onSubject, await active(page));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.getByRole('button', { name: 'Switch to Road' }).focus();
  await page.keyboard.press('Enter');
  check('mode switch: focus moves to the subject', await page.evaluate(() => document.activeElement?.classList.contains('datum-panel-subject')));

  await page.getByRole('spinbutton', { name: 'Lane width' }).focus();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.waitForTimeout(200);
  const lost = await page.evaluate(() => document.activeElement === document.body);
  check('tier change: focus is not dropped on the body', !lost, await active(page));
  await page.context().close();
}

{
  // Focus someone already moved away must stay away.
  const page = await open(studio);
  await page.getByRole('spinbutton', { name: 's along road' }).focus();
  await page.locator('.scr-viewport-canvas').click();
  await page.evaluate(() => document.activeElement?.blur());
  await page.setViewportSize({ width: 640, height: 400 });
  await page.waitForTimeout(200);
  check('tier change: focus already left is not taken back', await page.evaluate(() => document.activeElement === document.body), await active(page));
  await page.context().close();
}

// --- Selected-plus-focused in forced colours is more than a shift ------------------------------
{
  const page = await open(studio, { forcedColors: 'active' });
  const ring = async () => page.evaluate(() => {
    const style = getComputedStyle(document.activeElement.matches('input') ? document.activeElement.nextElementSibling : document.activeElement);
    return `${style.outlineStyle} ${style.outlineWidth}`;
  });
  await page.locator('.scr-studio [role="treeitem"][aria-selected="true"]').first().focus();
  check('forced colours: a focused selected row has its own form', (await ring()).startsWith('double'), await ring());
  await page.keyboard.press('Tab');
  await page.locator('.scr-studio-project input:checked').first().focus();
  check('forced colours: a focused selected segment has its own form', (await ring()).startsWith('double'), await ring());
  await page.context().close();
}

// --- Panels: drag, keyboard, close, reopen, and the viewport's minimum --------------------------
{
  const page = await open(studio);
  const width = async (selector) => (await box(page, selector)).width;
  const dragBy = async (selector, dx, dy) => {
    const handle = await box(page, selector);
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + dx, handle.y + handle.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(800, 300);
    await page.waitForTimeout(100);
  };

  const before = await width('.scr-studio-outliner');
  await dragBy('.datum-workspace > .datum-splitter[data-dock="start"]', 64, 0);
  check('drag: the outliner follows the pointer', Math.abs((await width('.scr-studio-outliner')) - (before + 64)) <= 2, `${before} -> ${await width('.scr-studio-outliner')}`);

  await dragBy('.datum-workspace > .datum-splitter[data-dock="end"]', -900, 0);
  check('drag: the inspector cannot take the viewport below its minimum', (await width('.scr-studio-viewport')) >= 576, `${await width('.scr-studio-viewport')}`);

  const dock = (await box(page, '.scr-studio-dock')).height;
  await dragBy('.datum-workspace > .datum-splitter[data-dock="bottom"]', 0, -80);
  check('drag: the dock grows upward', (await box(page, '.scr-studio-dock')).height > dock + 70, `${dock} -> ${(await box(page, '.scr-studio-dock')).height}`);

  await page.setViewportSize({ width: 1300, height: 1000 });
  await page.waitForTimeout(250);
  const inTier = await page.locator('.datum-workspace').getAttribute('data-tier');
  check('window narrows: panels give the room back first', (await width('.scr-studio-viewport')) >= 384, `${inTier}, ${await width('.scr-studio-viewport')}`);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.waitForTimeout(250);

  const splitter = page.getByRole('separator', { name: 'Resize Outliner' });
  await splitter.focus();
  const value = Number(await splitter.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(100);
  check('keyboard: an arrow key resizes', Number(await splitter.getAttribute('aria-valuenow')) === value - 1, `${value} -> ${await splitter.getAttribute('aria-valuenow')}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  check('keyboard: Enter closes, and focus lands on the rail', await page.evaluate(() => document.activeElement?.dataset.workspaceShow === 'start'), await active(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  check('keyboard: the rail reopens it, and focus lands on its close button', await page.evaluate(() => document.activeElement?.dataset.workspaceHide === 'start'), await active(page));

  await dragBy('.datum-workspace > .datum-splitter[data-dock="start"]', -400, 0);
  check('drag: well past the minimum closes the panel', (await page.locator('[data-workspace-show="start"]').count()) === 1);
  await page.locator('[data-workspace-show="start"]').click();

  await page.getByRole('button', { name: 'Hide bottom dock' }).click();
  await page.waitForTimeout(100);
  await page.getByRole('button', { name: /^Diagnostics/ }).click();
  await page.waitForTimeout(100);
  check('dock: a rail button opens that view', (await page.getByRole('tab', { name: /^Diagnostics/ }).getAttribute('aria-selected')) === 'true');

  await page.getByRole('button', { name: 'View' }).click();
  await page.getByRole('menuitem', { name: 'Panel sizes…' }).click();
  await page.waitForTimeout(200);
  const sized = await width('.scr-studio-outliner');
  await page.getByRole('button', { name: 'Make Outliner larger' }).click();
  await page.waitForTimeout(150);
  check('panel sizes: a single click resizes, with no dragging', (await width('.scr-studio-outliner')) > sized, `${sized} -> ${await width('.scr-studio-outliner')}`);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(150);

  await page.getByRole('button', { name: 'View' }).click();
  await page.waitForTimeout(100);
  await page.getByRole('menuitem', { name: 'Viewport only' }).click();
  await page.waitForTimeout(250);
  check('viewport only: every panel leaves a rail', (await page.locator('.datum-rail').count()) === 3);
  check('a menu used by mouse leaves no keyboard ring on its trigger', await page.evaluate(() => {
    const el = document.activeElement;
    return getComputedStyle(el).outlineStyle === 'none' || !el.matches(':focus-visible');
  }), await active(page));
  await page.context().close();
}

// --- The dock splitter on short stages, where it used to report a false size --------------
for (const [name, viewport] of [['640 × 400', { width: 640, height: 400 }], ['320 × 568', { width: 320, height: 568 }], ['800 × 500', { width: 800, height: 500 }], ['1024 × 768', { width: 1024, height: 768 }]]) {
  const page = await open(hash({ view: 'specimen' }), { viewport });
  const splitter = page.getByRole('separator', { name: 'Resize bottom dock' });
  if (await splitter.isVisible()) {
    await splitter.focus();
    await page.keyboard.press('Home');
    await page.waitForTimeout(200);
    const [now, min, max] = await Promise.all(['valuenow', 'valuemin', 'valuemax'].map((a) => splitter.getAttribute(`aria-${a}`).then(Number)));
    const actual = (await box(page, '.scr-studio-dock')).height / 16;
    check(`${name}: the dock splitter tells the truth, and stays in range`, min <= now && now <= max && Math.abs(actual - now) <= 1, `${now} [${min}-${max}], actual ${actual.toFixed(1)}`);
  } else {
    check(`${name}: nothing to resize, so no splitter`, true);
  }
  const body = await page.evaluate(() => {
    const panel = document.querySelector('.scr-studio .datum-panel-body');
    return panel ? panel.getBoundingClientRect().height : 999;
  });
  check(`${name}: the inspector keeps a usable height`, body >= 120, `${Math.round(body)}px`);
  await page.context().close();
}

// --- A resize never destroys a pending decision --------------------------------------------
{
  const page = await open(studio);
  await page.getByRole('treeitem', { name: /^Target 2/ }).click();
  await page.getByRole('button', { name: 'Object actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete…' }).click();
  await page.waitForTimeout(200);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(300);
  check('tier change: an open dialog survives', (await page.getByRole('alertdialog').count()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('tier change: closing it does not lose focus', await page.evaluate(() => document.activeElement !== document.body), await active(page));
  await page.context().close();
}

{
  const page = await open(studio);
  await page.getByRole('button', { name: 'View' }).click();
  await page.getByRole('menuitem', { name: 'Viewport only' }).click();
  await page.waitForTimeout(200);
  await page.locator('[data-workspace-show="start"]').focus();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(300);
  check('tier change: with every panel closed, focus still lands somewhere', await page.evaluate(() => document.activeElement !== document.body), await active(page));
  await page.context().close();
}

{
  const page = await open(studio);
  const strip = page.locator('.scr-studio-strip .datum-button:not(:disabled)');
  const stops = await strip.evaluateAll((items) => items.filter((b) => b.tabIndex === 0).map((b) => b.textContent || b.getAttribute('aria-label')));
  check('playback: the tab stop is the first button, not a tooltip wrapper', stops.length === 1 && stops[0] === 'Play', stops.join(', '));
  const bar = page.locator('.scr-studio-project .datum-button:not(:disabled)');
  const barStops = await bar.evaluateAll((items) => items.filter((b) => b.tabIndex === 0).map((b) => b.textContent || b.getAttribute('aria-label')));
  check('project bar: the tab stop is the first available button', barStops.length === 1 && barStops[0] === 'View', barStops.join(', '));
  await page.context().close();
}

{
  // At touch density the seam's hit area must not take any of a neighbouring control.
  const page = await open(hash({ density: 'touch' }));
  const stolen = await page.evaluate(() => [...document.querySelectorAll('.scr-studio-dock [role="tab"], .scr-studio-strip .datum-button')].filter((el) => {
    const r = el.getBoundingClientRect();
    return [r.top + 1, r.bottom - 1].some((y) => document.elementFromPoint(r.x + r.width / 2, y)?.closest('.datum-splitter'));
  }).length);
  check('touch: splitter hit areas leave controls their full height', stolen === 0, `${stolen} overlapped`);
  await page.context().close();
}

// --- Overlays, by keyboard, in a real browser ------------------------------------------------
{
  const page = await open(studio);
  const view = page.getByRole('button', { name: 'View' });
  await view.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('menu: opening moves focus inside', await page.evaluate(() => document.activeElement?.closest('[role="menu"]') !== null), await active(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check('menu: Escape returns focus to the trigger', (await active(page)) === 'View', await active(page));

  await page.getByRole('treeitem', { name: /^Target 2/ }).click();
  await page.getByRole('button', { name: 'Object actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete…' }).click();
  await page.waitForTimeout(200);
  check('dialog: starts on the safe choice', (await active(page)) === 'Cancel', await active(page));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  check('dialog: Tab stays inside', (await active(page)) === 'Cancel', await active(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('dialog: Escape returns focus to the menu trigger', (await active(page)) === 'Object actions', await active(page));

  await page.getByRole('button', { name: 'Object actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete…' }).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForTimeout(250);
  check('dialog: focus is not left on the body after a delete', await page.evaluate(() => document.activeElement !== document.body), await active(page));

  await page.getByRole('button', { name: 'Hide Inspector' }).focus();
  await page.waitForTimeout(800);
  check('tooltip: shows on keyboard focus', (await page.getByRole('tooltip').count()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('tooltip: Escape dismisses it', (await page.getByRole('tooltip').count()) === 0);
  await page.context().close();
}

{
  // In a comparison, an overlay takes the theme of the stage that opened it.
  const page = await open(hash({ theme: 'both' }));
  await page.getByRole('button', { name: 'View' }).nth(1).click();
  await page.waitForTimeout(200);
  const theme = await page.locator('.datum-popover').first().getAttribute('data-datum-theme');
  check('menu in the light stage is light', theme === 'light', theme);
  await page.context().close();
}

// --- Every region stays reachable when the layout narrows ---------------------------------
{
  const page = await open(studio, { viewport: { width: 640, height: 800 } });
  const tabs = await page.locator('.scr-studio-dock [role="tab"]').allTextContents();
  check('narrow: the dock offers every view', ['Inspector', 'Outliner'].every((t) => tabs.includes(t)) && tabs.length === 6, tabs.join(', '));
  await page.getByRole('tab', { name: 'Outliner' }).click();
  await page.getByRole('treeitem', { name: /^Target 1/ }).click();
  await page.getByRole('tab', { name: 'Inspector' }).click();
  check('narrow: selection carries across tabs', (await page.locator('.datum-panel-subject').textContent()) === 'Target 1');
  await page.context().close();
}

// --- Text enlargement: the tier follows the rem ------------------------------------------
{
  const page = await open(studio);
  const before = await page.locator('.datum-workspace').getAttribute('data-tier');
  await page.addStyleTag({ content: 'html { font-size: 32px; }' });
  await page.waitForTimeout(200);
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await page.setViewportSize({ width: 1599, height: 1000 });
  await page.waitForTimeout(200);
  const after = await page.locator('.datum-workspace').getAttribute('data-tier');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check('200% text: moves to a simpler tier, no page overflow', before === 'wide' && after !== 'wide' && !overflow, `${before} -> ${after}`);
  await page.context().close();
}

// --- Specimen view keeps the settings and a way back -----------------------------------------
{
  const page = await open(hash({ theme: 'light', density: 'touch', fixture: 'validation' }));
  await page.getByRole('button', { name: 'Specimen only' }).click();
  check('specimen view: workbench chrome is gone', (await page.locator('.wb-bar').count()) === 0 && (await page.locator('.wb-nav').count()) === 0);
  const address = await page.evaluate(() => location.hash);
  check('specimen view: settings stay in the URL', ['theme=light', 'density=touch', 'fixture=validation', 'view=specimen'].every((s) => address.includes(s)), address);
  await page.getByRole('link', { name: 'Back to workbench' }).click();
  await page.waitForTimeout(100);
  check('specimen view: the way back restores the chrome', (await page.locator('.wb-bar').count()) === 1);
  await page.context().close();
}

// --- Forced colours and reduced motion --------------------------------------------------------
{
  const page = await open(studio, { forcedColors: 'active' });
  const selected = await page.locator('.scr-studio [role="treeitem"][aria-selected="true"]').first().evaluate((el) => getComputedStyle(el).outlineStyle);
  const segment = await page.locator('.scr-studio-project input:checked + span').first().evaluate((el) => getComputedStyle(el).outlineStyle);
  check('forced colours: outliner and mode selections keep an outline', selected !== 'none' && segment !== 'none', `${selected}, ${segment}`);
  await page.context().close();
}


// --- Quantity geometry: one set of coordinates, in every state ---------------------------
/** Where each row's value ends and its unit starts, read from the rendered text. */
const quantityEdges = (page, scope) => page.evaluate((root) => [...document.querySelectorAll(`${root} .datum-property-row`)].map((row) => {
  const input = row.querySelector('.datum-quantity-input');
  const value = row.querySelector('.datum-quantity-value');
  const unit = row.querySelector('.datum-quantity-unit');
  if (!input && !value) return null;
  let end;
  if (input) end = input.getBoundingClientRect().right - parseFloat(getComputedStyle(input).paddingInlineEnd);
  else if (value.hasAttribute('data-empty')) end = value.getBoundingClientRect().right;
  else {
    const range = document.createRange();
    range.selectNodeContents(value);
    end = range.getBoundingClientRect().right;
  }
  return { label: row.querySelector('dt')?.textContent, editable: Boolean(input), end, unit: unit?.getBoundingClientRect().x ?? null, labelStart: row.querySelector('dt')?.getBoundingClientRect().x };
}).filter((row) => row && row.end > 0), scope);

const spread = (values) => Math.max(...values) - Math.min(...values);

async function checkQuantityColumns(page, scope, name) {
  const rows = await quantityEdges(page, scope);
  const withUnit = rows.filter((row) => row.unit !== null);
  check(`${name}: read-only and editable values end together`, withUnit.some((r) => r.editable) && withUnit.some((r) => !r.editable) && spread(withUnit.map((r) => r.end)) <= 0.5, `${withUnit.length} rows, spread ${spread(withUnit.map((r) => r.end)).toFixed(2)}px`);
  check(`${name}: units share a start`, spread(withUnit.map((r) => r.unit)) <= 0.5, `spread ${spread(withUnit.map((r) => r.unit)).toFixed(2)}px`);
  check(`${name}: labels share a start`, spread(rows.map((r) => r.labelStart)) <= 0.5);
  return rows;
}

for (const [label, settings, viewport] of [
  ['inspector, dark compact', {}, undefined],
  ['inspector, light touch', { theme: 'light', density: 'touch' }, undefined],
  ['inspector, Japanese', { locale: 'ja' }, undefined],
]) {
  const page = await open(hash(settings), viewport ? { viewport } : {});
  await checkQuantityColumns(page, '.scr-studio-inspector', label);
  await page.context().close();
}

{
  // A group holding metres, degrees and km/h, in wide and narrow panels and enlarged text.
  const page = await open(hash({ page: 'compositions' }));
  await page.locator('[data-quantity-group]').first().scrollIntoViewIfNeeded();
  await checkQuantityColumns(page, '[data-quantity-panel="wide"]', 'quantity group, wide panel');
  await checkQuantityColumns(page, '[data-quantity-panel="narrow"]', 'quantity group, narrow panel');
  await page.context().close();
}

{
  const page = await open(hash({ page: 'compositions', locale: 'ja' }));
  const narrow = page.locator('[data-quantity-group]').nth(1);
  const rows = await narrow.evaluate((group) => [...group.querySelectorAll('.datum-quantity')].map((q) => {
    const value = q.querySelector('.datum-quantity-input, .datum-quantity-value');
    const unit = q.querySelector('.datum-quantity-unit');
    return { end: value.getBoundingClientRect().right, unit: unit?.getBoundingClientRect().x, stacked: q.closest('.datum-property-row').querySelector('dt').getBoundingClientRect().bottom <= q.getBoundingClientRect().top + 2 };
  }));
  check('narrow panel, Japanese: the label stacks over the value', rows.every((r) => r.stacked));
  check('narrow panel, Japanese: units keep their column', spread(rows.filter((r) => r.unit !== undefined).map((r) => r.unit)) <= 0.5);
  await page.context().close();
}

{
  const page = await open(hash({ page: 'compositions' }));
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await page.waitForTimeout(200);
  await checkQuantityColumns(page, '[data-quantity-panel="wide"]', 'quantity group, 200% text');
  await page.context().close();
}

{
  // Nothing moves as a field changes state, or as its digits change.
  const page = await open(studio);
  const field = page.getByRole('spinbutton', { name: 'Set speed' });
  const before = await quantityEdges(page, '.scr-studio-inspector');
  const same = async (name) => {
    const after = await quantityEdges(page, '.scr-studio-inspector');
    const moved = after.some((row, i) => Math.abs(row.end - before[i].end) > 0.5 || (row.unit ?? 0) !== (before[i].unit ?? 0));
    check(`no movement: ${name}`, !moved);
  };
  await field.focus();
  await same('focus');
  await field.fill('55');
  await same('a pending draft');
  await field.fill('9999999');
  await same('digits growing');
  await field.blur();
  await same('an invalid entry');
  await field.focus();
  await same('invalid and focused');
  await page.context().close();
}

// --- Editing: the string is the person's until they leave ----------------------------------
{
  const page = await open(studio);
  const field = page.getByRole('spinbutton', { name: 't lateral' });
  check('a field at rest reads like the read-only value', (await field.inputValue()) === '−1.250', await field.inputValue());
  await field.focus();
  check('focus opens plain text', (await field.inputValue()) === '-1.250', await field.inputValue());
  await page.keyboard.press('Control+A');
  await page.keyboard.type('-');
  check('a lone minus stays as typed, and says nothing yet', (await field.inputValue()) === '-' && (await field.getAttribute('aria-invalid')) === null);
  await page.keyboard.type('.');
  await page.keyboard.type('5');
  check('an intermediate string keeps its text', (await field.inputValue()) === '-.5', await field.inputValue());
  const caret = await field.evaluate((el) => el.selectionStart);
  check('the caret stays at the end of the string', caret === 3, `${caret}`);
  await field.blur();
  check('blur formats a valid draft for display', (await field.inputValue()) === '−0.500', await field.inputValue());

  await field.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('1,5');
  check('a comma is refused at once, with what to do', (await page.locator('.scr-studio-inspector .datum-field-message').first().textContent()).includes('Use a point'));
  await page.keyboard.press('Escape');
  check('Escape returns to the text at focus', (await field.inputValue()) === '-.5', await field.inputValue());

  await page.keyboard.press('ArrowUp');
  check('an arrow key steps by the quantity\'s step', (await field.inputValue()) === '-0.400', await field.inputValue());
  await page.keyboard.press('Shift+ArrowUp');
  check('Shift steps ten times further', (await field.inputValue()) === '0.600', await field.inputValue());
  await page.keyboard.press('Alt+ArrowDown');
  check('Alt steps a tenth', (await field.inputValue()) === '0.590', await field.inputValue());
  await page.context().close();
}

{
  // Clicking a field puts the caret where the click was, including with grouped digits.
  const page = await open(studio);
  const field = page.getByRole('spinbutton', { name: 's along road' });
  const box = await field.boundingBox();
  await page.mouse.click(box.x + box.width - 16, box.y + box.height / 2);
  await page.waitForTimeout(50);
  const state = await field.evaluate((el) => ({ value: el.value, start: el.selectionStart, end: el.selectionEnd }));
  check('a click opens the field with a caret in it, not a selection', state.value === '1204.375' && state.start === state.end && state.start > 0, JSON.stringify(state));
  await page.mouse.click(box.x + box.width + 6, box.y + box.height / 2);
  await page.context().close();
}

{
  // The unit is part of the target, and the heading wraps by step but never by typing.
  const page = await open(studio);
  const heading = page.getByRole('spinbutton', { name: 'Heading' });
  await page.locator('.scr-studio-inspector .datum-quantity-unit').nth(2).click();
  check('clicking the unit focuses its field', await heading.evaluate((el) => el === document.activeElement));
  await heading.fill('359.5');
  await page.keyboard.press('ArrowUp');
  check('stepping a heading wraps', (await heading.inputValue()) === '0.5', await heading.inputValue());
  await heading.fill('400');
  await heading.blur();
  check('typing a heading out of range is refused, not wrapped', (await heading.getAttribute('aria-invalid')) === 'true');
  check('apply stays unavailable', (await page.getByRole('button', { name: 'Apply' }).getAttribute('aria-disabled')) === 'true');
  await page.context().close();
}

// --- Telemetry takes the room it is given ----------------------------------------------------
const plots = (page) => page.evaluate(() => [...document.querySelectorAll('.scr-studio-dock .datum-chart')].map((chart) => {
  const plot = chart.querySelector('.datum-chart-plot').getBoundingClientRect();
  return { width: plot.width, height: plot.height, top: plot.top, left: plot.left, bottom: plot.bottom, header: chart.querySelector('.datum-chart-header').getBoundingClientRect().height, compact: chart.hasAttribute('data-compact') };
}));

const dragDock = async (page, dy) => {
  const handle = await box(page, '.datum-workspace > .datum-splitter[data-dock="bottom"]');
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 + dy, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(800, 300);
  await page.waitForTimeout(200);
};

{
  const page = await open(studio);
  const before = await plots(page);
  check('telemetry: plots start level', spread(before.map((p) => p.top)) <= 0.5, before.map((p) => p.top).join(', '));
  check('telemetry: plots end level, so their axes line up', spread(before.map((p) => p.bottom)) <= 0.5);
  check('telemetry: three plots side by side at the default dock', spread(before.map((p) => p.top)) <= 0.5 && before[0].left < before[1].left);
  check('telemetry: the default plot is taller than the fixed 72px it replaced', before[0].height > 72, `${before[0].height}`);
  const dock = (await box(page, '.scr-studio-dock')).height;
  await dragDock(page, -200);
  const after = await plots(page);
  const grown = (await box(page, '.scr-studio-dock')).height - dock;
  check('telemetry: enlarging the dock gives the plots that height', after[0].height - before[0].height >= grown - 2, `dock +${grown}, plot +${after[0].height - before[0].height}`);
  check('telemetry: enlarged plots stay level', spread(after.map((p) => p.top)) <= 0.5);
  await page.context().close();
}

for (const [name, viewport, settings, expect] of [
  ['short, 1280 × 640', { width: 1280, height: 640 }, {}, { compact: true }],
  ['medium, 1024 × 768', { width: 1024, height: 768 }, {}, {}],
  ['narrow, 640 × 800', { width: 640, height: 800 }, {}, { stacked: true }],
  ['200% text', { width: 1600, height: 1000 }, {}, { text: true }],
]) {
  const page = await open(hash(settings), { viewport });
  if (expect.text) {
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await page.setViewportSize({ width: 1599, height: 1000 });
    await page.waitForTimeout(300);
  }
  await page.getByRole('tab', { name: /telemetry/ }).click();
  await page.waitForTimeout(200);
  const measured = await plots(page);
  // A stack's upper plots share the last one's time labels, so they may be shorter.
  const minimum = 56 * (expect.text ? 2 : 1);
  const stacked = measured[0].bottom <= measured[1].top;
  const least = (i) => (stacked && i < measured.length - 1 ? minimum * (40 / 56) : minimum);
  check(`telemetry, ${name}: every plot keeps its minimum`, measured.every((p, i) => p.height >= least(i) - 1), measured.map((p) => Math.round(p.height)).join(', '));
  if (expect.compact) check(`telemetry, ${name}: headers fold to one line`, measured.every((p) => p.compact));
  if (expect.stacked) check(`telemetry, ${name}: charts stack`, measured[0].bottom <= measured[1].top);
  const axis = await page.evaluate(() => [...document.querySelectorAll('.datum-chart-plot')].length);
  check(`telemetry, ${name}: time context stays visible`, await page.locator('.scr-studio-dock .datum-time-context').isVisible() && axis === 3);
  await page.context().close();
}

{
  // Values change; nothing around them moves.
  const page = await open(studio);
  const before = await plots(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(700);
  const during = await plots(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  check('telemetry: running moves no plot or header', JSON.stringify(before) === JSON.stringify(during));
  await page.context().close();
}

// --- One clock, through pause, seek and rate -----------------------------------------------
{
  const page = await open(studio);
  const clock = () => page.locator('.scr-studio-strip output').textContent();
  const context = () => page.locator('.scr-studio-dock .datum-time-context').textContent();
  const latest = async () => {
    const plot = page.getByRole('slider', { name: 'Speed' });
    await plot.focus();
    const text = await plot.getAttribute('aria-valuetext');
    await page.keyboard.press('Escape');
    await plot.blur();
    return text;
  };
  check('the time line starts on the clock', (await context()).includes(await clock()), await context());

  await page.getByRole('radio', { name: '4×' }).check({ force: true });
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.waitForTimeout(100);
  const paused = await clock();
  check('rate 4×: charts stop on the same moment as the clock', (await context()).includes(paused) && (await latest()).startsWith(paused), `${paused}`);

  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await page.getByRole('button', { name: '00:24.60: go to this moment' }).click();
  await page.getByRole('tab', { name: /telemetry/ }).click();
  await page.waitForTimeout(250);
  check('seek: the charts follow the clock', (await clock()) === '00:24.60' && (await context()).includes('00:24.60'), await context());
  const plot = page.getByRole('slider', { name: 'Speed' });
  await plot.focus();
  await page.keyboard.press('Home');
  await page.waitForTimeout(100);
  const earliest = await plot.getAttribute('aria-valuetext');
  check('seek: history is there, not a single sample', /^Inspecting: 00:0[45]/.test(earliest), earliest.slice(0, 40));
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Stop scenario' }).click();
  await page.waitForTimeout(200);
  check('stop: the clock parks at the start', (await clock()) === '00:00.00');
  await page.context().close();
}

{
  // Inspecting moves the readings and says so. It moves neither the clock nor the inspector.
  const page = await open(studio);
  const clock = await page.locator('.scr-studio-strip output').textContent();
  const reading = () => page.locator('.scr-studio-dock .datum-chart-reading').first().textContent();
  const observed = () => page.locator('.scr-studio-inspector .datum-section', { hasText: 'Observed at simulation time' }).textContent();
  const latestReading = await reading();
  const latestObserved = await observed();
  const plot = await box(page, '.scr-studio-dock .datum-chart-plot');
  await page.mouse.move(plot.x + plot.width * 0.4, plot.y + plot.height / 2);
  await page.waitForTimeout(150);
  const context = page.locator('.scr-studio-dock .datum-time-context');
  check('inspecting: the line says so, with the time', (await context.textContent()).startsWith('Inspecting') && (await context.getAttribute('data-state')) === 'inspected', await context.textContent());
  check('inspecting: every header marks its readings', (await page.locator('.scr-studio-dock .datum-chart[data-inspecting]').count()) === 3);
  check('inspecting: readings change', (await reading()) !== latestReading);
  check('inspecting: the clock stays', (await page.locator('.scr-studio-strip output').textContent()) === clock);
  check('inspecting: the inspector stays on the clock', (await observed()) === latestObserved);
  const before = await plots(page);
  await page.mouse.move(800, 300);
  await page.waitForTimeout(150);
  check('leaving: back to simulation time', (await context.textContent()).startsWith('Simulation time') && (await reading()) === latestReading);
  check('inspecting moves no layout', JSON.stringify(before) === JSON.stringify(await plots(page)));
  await page.context().close();
}

// --- What each number means ------------------------------------------------------------------
{
  const page = await open(studio);
  const inspector = page.locator('.scr-studio-inspector');
  check('configured and observed differ, and are named', (await inspector.textContent()).includes('Start position') && (await inspector.textContent()).includes('Observed at simulation time'));
  check('start t is the committed value', (await page.getByRole('spinbutton', { name: 't lateral' }).inputValue()) === '−1.250');
  check('observed t is the run\'s, and matches the chart', (await page.locator('.scr-studio-dock .datum-chart').nth(2).locator('.datum-chart-reading').textContent()).includes('−1.179'));
  const legend = await page.locator('.scr-studio-dock .datum-chart-legend').first().textContent();
  check('a limit and a target are named apart', legend.includes('Limit') && legend.includes('Set speed'), legend);
  check('the reference kinds differ', (await page.locator('[data-reference="limit"]').count()) === 1 && (await page.locator('[data-reference="target"]').count()) === 1);
  check('the schematic says what it is', (await page.locator('.scr-viewport-key').textContent()).includes('not to scale'));
  await page.context().close();
}

// --- The task, end to end, by keyboard --------------------------------------------------------
{
  const page = await open(studio);
  const field = page.getByRole('spinbutton', { name: 'Set speed' });
  const note = page.locator('.datum-commit-note');
  const reference = () => page.locator('[data-reference="target"]').textContent();

  await field.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('55');
  check('task: a draft is marked, and says when it takes effect', (await page.locator('.datum-quantity[data-state="pending"]').count()) === 1 && (await note.textContent()).includes('next run'), await note.textContent());
  check('task: a draft changes nothing else', (await reference()).includes('50'));

  await page.keyboard.press('Control+A');
  await page.keyboard.type('550');
  await page.keyboard.press('Enter');
  check('task: an invalid entry is not applied, and says what to enter', (await page.locator('.datum-field-message[data-tone="error"]').textContent()).includes('130 km/h or less'), await page.locator('.datum-field-message[data-tone="error"]').textContent());
  check('task: focus stays', await field.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Backspace');
  check('task: the message clears as the text becomes valid', (await page.locator('.datum-field-message[data-tone="error"]').count()) === 0);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('task: applied, with a way back', (await note.textContent()).includes('Applied') && (await field.inputValue()) === '55', await note.textContent());
  check('task: a recorded chart does not pretend the change has run', (await reference()).includes('50'));

  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await page.getByRole('button', { name: '00:12.00: go to this moment' }).click();
  check('task: an event seeks the clock', (await page.locator('.scr-studio-strip output').textContent()) === '00:12.00');

  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForTimeout(150);
  check('task: Undo restores the value', (await field.inputValue()) === '50', await field.inputValue());
  await page.context().close();
}

// --- Findings from the design review, kept fixed ------------------------------------------------
{
  const page = await open(studio);
  const field = page.getByRole('spinbutton', { name: 'Set speed' });
  await field.fill('55');
  const apply = page.getByRole('button', { name: 'Apply' });
  await apply.click();
  await page.waitForTimeout(150);
  const fill = await apply.evaluate((el) => getComputedStyle(el).backgroundColor);
  const rest = await page.getByRole('button', { name: 'Revert' }).evaluate((el) => getComputedStyle(el).backgroundColor);
  check('an unavailable primary has no fill under the pointer', fill === rest, `${fill} vs ${rest}`);
  await page.getByRole('treeitem', { name: /^road_0412/ }).click();
  check('nothing observed is offered for a road', !(await page.locator('.scr-studio-inspector').textContent()).includes('Observed at simulation time'));
  await page.context().close();
}

for (const [name, settings] of [['compact', {}], ['touch', { density: 'touch' }], ['touch, Japanese', { density: 'touch', locale: 'ja' }]]) {
  const page = await open(hash(settings), { viewport: { width: 640, height: 800 } });
  const body = await page.evaluate(() => document.querySelector('.scr-studio-dock .datum-panel-body').clientHeight);
  check(`narrow, ${name}: the inspector opens with room to read`, body >= 96, `${body}px`);
  const blank = await page.evaluate(() => {
    const stage = document.querySelector('.wb-stage');
    return stage.scrollHeight - stage.clientHeight - (document.querySelector('.scr-studio').scrollHeight - stage.clientHeight);
  });
  check(`narrow, ${name}: hidden text adds no blank scroll to the stage`, blank <= 1, `${blank}px`);
  await page.context().close();
}

// --- Findings from the accessibility audit, kept fixed --------------------------------------------
{
  const page = await open(studio);
  const field = page.getByRole('spinbutton', { name: 'Set speed' });
  await field.fill('550');
  await field.press('Enter');
  const spoken = await page.locator('.scr-studio-inspector .datum-quantity-cell [role="status"]').allTextContents();
  check('audit: a problem reaches a live region', spoken.some((text) => text.includes('130 km/h or less')), spoken.join('|'));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  check('audit: coming back to an invalid field keeps its error', (await field.getAttribute('aria-invalid')) === 'true');
  check('audit: an out-of-range entry claims no value on the scale', (await field.getAttribute('aria-valuenow')) === null);

  await field.fill('55');
  await field.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  check('audit: Escape does not go back past an apply', (await field.inputValue()) === '55', await field.inputValue());
  await field.blur();
  check('audit: and leaves no phantom draft', (await page.locator('.datum-quantity[data-state="pending"]').count()) === 0);

  await page.locator('.scr-studio-inspector .datum-commit').waitFor();
  await field.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('5');
  const region = page.locator('.datum-commit [role="status"]');
  const quiet = await region.textContent();
  await page.keyboard.type('6');
  check('audit: typing is not narrated key by key', (await region.textContent()) === quiet);
  await page.waitForTimeout(1200);
  check('audit: the note is spoken after a pause', (await region.textContent()).includes('1 change'), await region.textContent());
  await page.context().close();
}

{
  // At 320 px the reason stays on screen.
  const page = await open(hash({ view: 'specimen' }), { viewport: { width: 320, height: 800 } });
  await page.getByRole('radio', { name: 'Chase' }).focus();
  await page.waitForTimeout(150);
  const reason = await page.locator('.datum-tooltip[data-reason]').boundingBox();
  check('audit: at 320 px a reason stays on screen', reason.x >= 0 && reason.x + reason.width <= 320, `${Math.round(reason.x)} to ${Math.round(reason.x + reason.width)}`);
  await page.context().close();
}

// --- A late font reaches a paused chart ----------------------------------------------------------
{
  // It changes the labels and the plot's inset without moving the layout, so no resize redraws it.
  const plots = (page) => page.evaluate(() => [...document.querySelectorAll('.datum-chart-plot canvas')].map((canvas) => canvas.toDataURL()));
  const quick = await open(studio);
  await quick.waitForTimeout(600);
  const expected = await plots(quick);
  await quick.context().close();
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();
  await page.route(/ibm-plex-sans-latin-400/, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.goto(studio);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2000);
  const late = await plots(page);
  check('charts: a font that arrives late redraws them', late.length > 0 && late.every((plot, i) => plot === expected[i]), `${late.length} plots`);
  await context.close();
}

// --- The final review: a focused plot's ring stays clear of the legend ------------------------
{
  const page = await open(studio);
  const gap = await page.evaluate(() => {
    const chart = document.querySelector('.scr-studio-dock .datum-chart');
    return chart.querySelector('.datum-chart-plot').getBoundingClientRect().top - chart.querySelector('.datum-chart-header').getBoundingClientRect().bottom;
  });
  check('charts: a plot sits clear of its legend, with room for the ring', gap >= 4, `${gap}px`);
  await page.context().close();
}

{
  const page = await open(studio, { forcedColors: 'active' });
  const read = await page.locator('.scr-studio-inspector .datum-property-row > .datum-quantity').first().evaluate((el) => getComputedStyle(el).borderTopColor);
  const canvas = await page.evaluate(() => getComputedStyle(document.querySelector('.scr-studio')).backgroundColor);
  check('forced colours: a read-only value is not boxed like a field', read === canvas, `${read} on ${canvas}`);
  await page.context().close();
}

// --- Line weights: thin marks, and a focus ring that stays strong ---------------------------------
{
  const page = await open(studio);
  const weights = await page.evaluate(() => {
    const root = getComputedStyle(document.querySelector('.scr-studio'));
    return { active: root.getPropertyValue('--datum-stroke-active').trim(), focus: root.getPropertyValue('--datum-focus-width').trim() };
  });
  check('line weights: active marks are 1px, focus is 2px', weights.active === '1px' && weights.focus === '2px', JSON.stringify(weights));
  await page.getByRole('slider', { name: 'Speed' }).focus();
  await page.keyboard.press('ArrowLeft');
  const plot = await page.getByRole('slider', { name: 'Speed' }).evaluate((el) => getComputedStyle(el).outlineWidth);
  check('line weights: a focused plot keeps a 2px ring', plot === '2px', plot);
  await page.context().close();
}

// --- Controls with nothing behind them stay, and say why ---------------------------------------
{
  const page = await open(studio);
  const cockpit = page.getByRole('radio', { name: 'Cockpit' });
  check('camera: its modes are there, and say they are unavailable', (await cockpit.getAttribute('aria-disabled')) === 'true');
  // The reason's surface is hidden from assistive technology: the description carries it (decisions/0038).
  const reasons = () => page.locator('.datum-tooltip[data-reason]').count();
  await cockpit.focus();
  await page.waitForTimeout(100);
  check('camera: the reason shows on focus, and is not a tooltip in the accessibility tree', (await reasons()) === 1 && (await page.getByRole('tooltip').count()) === 0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('camera: Escape dismisses the reason', (await reasons()) === 0);
  await page.locator('.scr-studio-inspector .datum-panel-subject').focus();
  await page.locator('.datum-segmented label[data-unavailable]').nth(1).hover({ force: true });
  await page.waitForTimeout(150);
  const early = await reasons();
  await page.waitForTimeout(250);
  check('camera: the reason shows on hover after 300 ms, not before, as a button\'s does', early === 0 && (await reasons()) === 1, `${early}`);
  const reason = await page.locator('.datum-tooltip[data-reason]').boundingBox();
  await page.mouse.move(reason.x + reason.width / 2, reason.y + reason.height / 2, { steps: 5 });
  await page.waitForTimeout(400);
  check('camera: the pointer can move onto the reason', (await reasons()) === 1);
  await page.mouse.move(800, 300);
  await page.waitForTimeout(400);
  check('camera: the reason closes when the pointer leaves it', (await reasons()) === 0);
  await page.waitForTimeout(400);
  await page.locator('.datum-segmented label[data-unavailable]').nth(1).hover({ force: true });
  await page.waitForTimeout(450);
  const hovered = await reasons();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('camera: Escape dismisses a hovered reason, with focus elsewhere', hovered === 1 && (await reasons()) === 0, `${hovered}`);
  await page.mouse.move(800, 300);
  await cockpit.check({ force: true }).catch(() => {});
  check('camera: choosing one changes nothing', await page.getByRole('radio', { name: 'Chase' }).isChecked());
  check('camera: Recenter says it is unavailable', (await page.getByRole('button', { name: 'Recenter' }).getAttribute('aria-disabled')) === 'true');
  await page.context().close();
}

{
  // A heading is drawn: the schematic follows the committed value, not a draft.
  const page = await open(studio);
  const canvas = page.locator('.scr-viewport-canvas');
  const before = await canvas.screenshot();
  const heading = page.getByRole('spinbutton', { name: 'Heading' });
  await heading.fill('267.5');
  check('schematic: a draft is not drawn', Buffer.compare(before, await canvas.screenshot()) === 0);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('schematic: an applied heading is', Buffer.compare(before, await canvas.screenshot()) !== 0);
  await page.context().close();
}

// --- Translation: the same rules on another task -----------------------------------------------
{
  const page = await open(hash({ page: 'screen-translation' }));
  const approve = page.getByRole('button', { name: 'Approve' });
  check('translation: Approve waits for the open segments', (await approve.getAttribute('aria-disabled')) === 'true');
  await page.getByRole('textbox', { name: 'Target 3' }).fill('The ego vehicle target speed is 50 km/h.');
  await page.getByRole('button', { name: 'Mark reviewed' }).click();
  check('translation: Approve becomes available when none are open', (await approve.getAttribute('aria-disabled')) === null);
  await page.getByRole('textbox', { name: 'Target 4' }).focus();
  const terms = await page.locator('.scr-tl-glossary').textContent();
  check('translation: the glossary follows the segment in focus', terms.includes('waiting to turn right') && !terms.includes('pedestrian'), terms.slice(0, 60));
  await page.context().close();
}

// --- Diagram canvas: one Tab stop, tree keys, scroll pans, Ctrl zooms, it follows the theme ----------
{
  const page = await open(hash({ page: 'components' }));
  const diagram = page.getByRole('tree', { name: 'Assurance diagram' });
  await diagram.scrollIntoViewIfNeeded();
  const world = page.locator('.wb-diagram-main .wb-diagram-world');
  const view = async () => {
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(await world.getAttribute('style'));
    return { x: Number(m[1]), y: Number(m[2]), zoom: Number(m[3]) };
  };
  const stops = await diagram.evaluate((el) => [el, ...el.querySelectorAll('*')].filter((n) => n.tabIndex >= 0).length);
  check('diagram: one Tab stop for the whole canvas', stops === 1, `${stops}`);

  await diagram.focus();
  const named = async () => diagram.evaluate((el) => document.getElementById(el.getAttribute('aria-activedescendant'))?.getAttribute('aria-label'));
  const first = await named();
  await page.keyboard.press('ArrowDown');
  const second = await named();
  await page.keyboard.press('ArrowLeft');
  const back = await named();
  check('diagram: ↓ moves to the next node, ← to its parent, and each is named by its text first', first?.startsWith('The braking system') && second?.startsWith('Urban roads') && back === first, `${first} → ${second} → ${back}`);
  await page.keyboard.press('End');
  const selected = await diagram.evaluate((el) => document.getElementById(el.getAttribute('aria-activedescendant'))?.getAttribute('aria-selected'));
  check('diagram: selection follows the keyboard, and a status is spoken', selected === 'true' && (await named())?.endsWith('No evidence linked'), await named());

  const rect = await diagram.boundingBox();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  const before = await view();
  await page.mouse.wheel(40, 60);
  await page.waitForTimeout(50);
  const panned = await view();
  check('diagram: scroll pans on both axes, and does not zoom', panned.x === before.x - 40 && panned.y === before.y - 60 && panned.zoom === before.zoom, JSON.stringify(panned));

  // Pointer events land on whole pixels, so measure from where the pointer really is.
  const px = Math.round(rect.x + rect.width * 0.3) - rect.x;
  const py = Math.round(rect.y + rect.height * 0.4) - rect.y;
  await page.mouse.move(rect.x + px, rect.y + py);
  const at = await view();
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -40);
  await page.keyboard.up('Control');
  await page.waitForTimeout(50);
  const zoomed = await view();
  const under = (v) => [(px - v.x) / v.zoom, (py - v.y) / v.zoom];
  const drift = Math.hypot(under(zoomed)[0] - under(at)[0], under(zoomed)[1] - under(at)[1]);
  check('diagram: Ctrl with the wheel zooms, and the point under the pointer stays', zoomed.zoom > at.zoom && drift < 0.01, `${at.zoom.toFixed(2)} → ${zoomed.zoom.toFixed(2)}, drift ${drift.toFixed(3)}`);

  await diagram.focus();
  await page.keyboard.press('Shift+Digit1');
  await page.waitForTimeout(50);
  const fitted = await page.evaluate(() => {
    const host = document.querySelector('.wb-diagram-main').getBoundingClientRect();
    return [...document.querySelectorAll('.wb-diagram-main [role=treeitem]')].every((item) => {
      const r = item.getBoundingClientRect();
      return r.left >= host.left && r.right <= host.right && r.top >= host.top && r.bottom <= host.bottom;
    });
  });
  check('diagram: Shift+1 fits every node in the view', fitted);
  await page.keyboard.press('Shift+Digit0');
  await page.waitForTimeout(50);
  check('diagram: Shift+0 returns to 100%', (await view()).zoom === 1);

  // The ground is drawn from surface.canvas, so a theme change must reach the pixels.
  const ground = () => page.evaluate(() => {
    const canvas = document.querySelector('.wb-diagram-main canvas');
    const [r, g, b] = canvas.getContext('2d').getImageData(2, 2, 1, 1).data;
    return `${r},${g},${b}`;
  });
  const dark = await ground();
  await page.evaluate(() => { location.hash = location.hash.replace('theme=dark', 'theme=light'); });
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.wb-diagram-main canvas');
    return canvas?.getContext('2d').getImageData(2, 2, 1, 1).data[3] === 255;
  }, undefined, { timeout: 3000 }).catch(() => {});
  const light = await ground();
  check('diagram: a theme change redraws the canvas in the new theme', dark === '21,24,25' && light === '243,243,236', `${dark} → ${light}`);

  // A redraw after the pixel ratio changes uses the new ratio, not the one read at the last theme
  // change. Chrome's emulation fires no resolution media query, so the event that starts a redraw
  // when a window moves to another screen is not reached here: a scroll starts this one.
  const cdp = await page.context().newCDPSession(page);
  const width = () => page.evaluate(() => document.querySelector('.wb-diagram-main canvas').width);
  const one = await width();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 2, mobile: false });
  const host = await page.locator('.wb-diagram-main').boundingBox();
  await page.mouse.move(host.x + host.width / 2, host.y + host.height / 2);
  await page.mouse.wheel(0, 10);
  await page.waitForFunction((before) => document.querySelector('.wb-diagram-main canvas').width !== before, one, { timeout: 3000 }).catch(() => {});
  const two = await width();
  check('diagram: a redraw after a pixel ratio change sizes the backing store for it', two === one * 2, `${one} → ${two}`);
  await page.context().close();
}

// --- Menu bar: titles, menus, submenus and unavailable items, by keyboard and pointer ----------------
{
  const page = await open(hash({ page: 'components' }));
  const bar = page.locator('.wb-menubar-demo');
  await bar.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  const said = () => page.evaluate(() => {
    const el = document.activeElement;
    return `${el?.getAttribute('role')}:${el?.querySelector('.datum-menu-item-label')?.firstChild?.textContent ?? el?.textContent?.trim()}`;
  });
  // Open menus only: the Context menu block draws whole menus in place, on the same surface.
  const menus = () => page.locator('.datum-popover:not(.wb-static-overlay) [role=menu]').count();
  const titleOf = (name) => bar.locator('.datum-menubar-item', { hasText: name });

  check('menu bar: one Tab stop among its titles', (await bar.locator('.datum-menubar-item[tabindex="0"]').count()) === 1);
  await titleOf('File').focus();
  await page.keyboard.press('ArrowRight');
  const second = await said();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('menu bar: → moves between titles, and Enter opens a menu on its first item', second === 'menuitem:Edit' && (await said()) === 'menuitem:New case…', `${second}, ${await said()}`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const unavailable = await page.evaluate(() => [document.activeElement.getAttribute('aria-disabled'), document.activeElement.textContent]);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  check('menu bar: an unavailable item is reached and says why, and choosing it does nothing',
    unavailable[0] === 'true' && unavailable[1].includes('Nothing has changed') && (await menus()) === 1 && (await bar.locator('.datum-meta').textContent()).includes('none yet'), unavailable.join(' '));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const inSubmenu = await said();
  const geometry = await page.evaluate(() => {
    const [parent, child] = [...document.querySelectorAll('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)')].map((menu) => menu.getBoundingClientRect());
    const item = document.querySelector('.datum-popover:not(.wb-static-overlay) .datum-menu-item[aria-expanded=true]').getBoundingClientRect();
    return { overlap: parent.right - child.left, level: document.activeElement.getBoundingClientRect().top - item.top };
  });
  check('submenu: → opens it on its first item, level with the item, sharing the boundary of its parent',
    inSubmenu === 'menuitem:PDF…' && geometry.overlap > 0 && geometry.overlap <= 2 && Math.abs(geometry.level) < 0.6, `${inSubmenu} ${JSON.stringify(geometry)}`);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(150);
  check('submenu: ← returns to its item, and the menu stays', (await said()) === 'menuitem:Export' && (await menus()) === 1, await said());
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const next = await said();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  check('menu bar: in a menu, → opens the neighbouring menu on its first item, from a submenu too', next === 'menuitem:Undo' && (await said()) === 'menuitemcheckbox:Cases', `${next}, ${await said()}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const ring = await titleOf('View').evaluate((el) => [document.activeElement === el, getComputedStyle(el).outlineStyle]);
  check('menu bar: Escape returns to the title of the menu that was open, with its ring', ring[0] && ring[1] === 'solid', ring.join(' '));

  await page.mouse.move(5, 5);
  await titleOf('File').click();
  await page.waitForTimeout(150);
  const edit = await titleOf('Edit').boundingBox();
  await page.mouse.move(edit.x + edit.width / 2, edit.y + edit.height / 2, { steps: 4 });
  await page.waitForTimeout(200);
  check('menu bar: with a menu open, pointing at another title opens that one', await page.getByRole('menu', { name: 'Edit' }).isVisible());
  const view = await titleOf('View').boundingBox();
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2, { steps: 4 });
  await page.waitForTimeout(200);
  await page.getByRole('menuitem', { name: 'Appearance' }).hover();
  await page.waitForTimeout(400);
  await page.getByRole('menuitem', { name: 'Theme' }).hover();
  await page.waitForTimeout(400);
  await page.getByRole('menuitemradio', { name: 'Light' }).click();
  await page.waitForTimeout(250);
  const quiet = await titleOf('View').evaluate((el) => [document.activeElement === el, getComputedStyle(el).outlineStyle]);
  check('menu bar: a choice two submenus deep is made, every menu closes, and focus returns without a ring',
    (await bar.locator('.datum-meta').textContent()).includes('Theme: light') && (await menus()) === 0 && quiet[0] && quiet[1] === 'none', quiet.join(' '));
  await titleOf('File').click();
  await page.waitForTimeout(150);
  await page.mouse.click(1200, 800);
  await page.waitForTimeout(200);
  check('menu bar: a click away closes the menu', (await menus()) === 0);
  await page.context().close();
}

// --- Stacked dock: the seam, hiding a view to a rail, and the View menu on the same layout ----------
{
  const page = await open(hash({ page: 'compositions' }));
  const frame = page.locator('.wb-diagram-workspace');
  await frame.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const parts = () => frame.evaluate((el) => Object.fromEntries([...el.querySelectorAll('.datum-workspace-stack > *')]
    .map((node) => [`${node.dataset.view}:${node.classList.contains('datum-rail') ? 'rail' : node.classList.contains('datum-splitter') ? 'seam' : 'view'}`, node.getBoundingClientRect().toJSON()])));
  let b = await parts();
  const cases = b['cases:view'];
  const outline = b['outline:view'];
  check('stacked dock: two blocks, one above the other, 8px apart, in equal shares',
    Math.abs(outline.top - cases.bottom - 8) < 0.6 && Math.abs(cases.left - outline.left) < 0.6 && Math.abs(cases.height - outline.height) < 1.5, `${cases.height} ${outline.height}`);
  const seam = frame.locator('.datum-workspace-stack > .datum-splitter');
  const grip = b['cases:seam'];
  check('stacked dock: the hit area of the seam is centred on the gap', Math.abs(grip.y + grip.height / 2 - (cases.bottom + 4)) < 0.6, `${grip.y} ${grip.height}`);
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 48, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  b = await parts();
  check('stacked dock: dragging the seam resizes the view before it, and the other takes the rest',
    Math.abs(b['cases:view'].height - cases.height - 48) < 2 && Math.abs(b['outline:view'].height - outline.height + 48) < 2, `${b['cases:view'].height} ${b['outline:view'].height}`);
  await seam.focus();
  await page.keyboard.press('End');
  await page.waitForTimeout(150);
  b = await parts();
  const atEnd = b['outline:view'].height / rem;
  await page.keyboard.press('Home');
  await page.waitForTimeout(150);
  b = await parts();
  check('stacked dock: End leaves the other view its minimum, and Home goes to this one\'s',
    Math.abs(atEnd - 8) < 0.6 && Math.abs(b['cases:view'].height / rem - Number(await seam.getAttribute('aria-valuemin'))) < 0.6, `${atEnd} ${b['cases:view'].height / rem}`);
  await seam.dblclick();
  await page.waitForTimeout(150);
  b = await parts();
  check('stacked dock: double-click returns to equal shares', Math.abs(b['cases:view'].height - b['outline:view'].height) < 1.5);

  await frame.locator('[data-workspace-hide-view="outline"]').click();
  await page.waitForTimeout(200);
  b = await parts();
  check('stacked dock: a hidden view leaves a rail in its place, the other takes the room, and focus moves to the rail',
    !!b['outline:rail'] && Math.abs(b['outline:rail'].top - b['cases:view'].bottom - 8) < 0.6 && b['cases:view'].height > cases.height + outline.height - 60
    && (await page.evaluate(() => document.activeElement.dataset.workspaceShowView)) === 'outline');
  await frame.locator('.datum-menubar-item').nth(2).click();
  await page.waitForTimeout(200);
  const panels = await page.locator('.datum-popover [role=menuitemcheckbox]').evaluateAll((items) => items.map((item) => item.getAttribute('aria-checked')).join(' '));
  await page.locator('.datum-popover [role=menuitemcheckbox]').nth(1).click();
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  b = await parts();
  check('stacked dock: the View menu shows the same layout, and checking a panel shows the view again', panels === 'true false true true false' && !!b['outline:view'], panels);
  await frame.locator('[data-workspace-hide-view="cases"]').click();
  await page.waitForTimeout(150);
  await frame.locator('[data-workspace-hide-view="outline"]').click();
  await page.waitForTimeout(200);
  const rail = frame.locator('.datum-workspace > .datum-rail[data-dock="start"] .datum-button');
  const names = await rail.allTextContents();
  await rail.nth(1).click();
  await page.waitForTimeout(200);
  b = await parts();
  check('stacked dock: hiding the last view closes the dock to a rail with a button per view, which opens on the one chosen',
    names.length === 2 && !!b['outline:view'] && !!b['cases:rail'], `${names.join(' | ')} → ${Object.keys(b).join(' ')}`);
  await page.context().close();

  // Touch: the seam's hit area reaches into both blocks, and both keep it clear of their controls.
  const touch = await open(hash({ page: 'compositions', density: 'touch' }));
  const clear = await touch.locator('.wb-diagram-workspace').evaluate((el) => {
    const seam = el.querySelector('.datum-workspace-stack > .datum-splitter').getBoundingClientRect();
    const controls = [...el.querySelectorAll('.datum-workspace-stack :is(.datum-button, .datum-list-item)')].map((node) => node.getBoundingClientRect());
    return { height: seam.height, overlaps: controls.filter((box) => box.bottom > seam.top + 0.5 && box.top < seam.bottom - 0.5).length };
  });
  check('stacked dock: at touch the seam is a 24px target that covers no control', clear.height === 24 && clear.overlaps === 0, JSON.stringify(clear));

  // Narrower than the wide tier, the stacked views are tabs.
  const medium = await open(hash({ page: 'compositions' }), { viewport: { width: 1024, height: 900 } });
  const tabs = await medium.locator('.wb-diagram-workspace').evaluate((el) => ({
    tier: el.querySelector('.datum-workspace').dataset.tier, stacks: el.querySelectorAll('.datum-workspace-stack').length, tabs: [...el.querySelectorAll('[role=tab]')].map((tab) => tab.textContent),
  }));
  check('stacked dock: below the wide tier its views are tabs', tabs.tier !== 'wide' && tabs.stacks === 0 && tabs.tabs.includes('Cases') && tabs.tabs.includes('Outline'), JSON.stringify(tabs));
  await touch.context().close();
  await medium.context().close();
}

// --- Three stacked views: a seam moves only the end of its view -------------------------------------
{
  const page = await open(hash({ page: 'components' }));
  const example = page.locator('.wb-example', { hasText: 'three stacked views' });
  await example.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const edges = () => example.evaluate((el) => Object.fromEntries([...el.querySelectorAll('.datum-workspace-stack-view')].map((view) => [view.dataset.view, view.getBoundingClientRect().toJSON()])));
  const before = await edges();
  const seam = await example.locator('.datum-workspace-stack > .datum-splitter[data-view="nav"]').boundingBox();
  await page.mouse.move(seam.x + seam.width / 2, seam.y + seam.height / 2);
  await page.mouse.down();
  await page.mouse.move(seam.x + seam.width / 2, seam.y + seam.height / 2 + 40, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const after = await edges();
  check('stacked dock: with three views, the second seam follows the pointer, and the first seam stays',
    Math.abs(after.nav.bottom - before.nav.bottom - 40) < 2 && Math.abs(after.cases.bottom - before.cases.bottom) < 1,
    `seam moved ${after.nav.bottom - before.nav.bottom}, the one before it ${after.cases.bottom - before.cases.bottom}`);
  await page.context().close();
}

// --- A View menu asks the workspace: right at the wide tier and below it ---------------------------
{
  const marks = (page) => page.locator('.datum-popover [role=menuitemcheckbox]').evaluateAll((items) => items.map((item) => `${item.textContent.trim()}:${item.getAttribute('aria-checked')}`).join(' '));
  const openView = async (page) => {
    await page.locator('.wb-diagram-workspace .datum-menubar-item').nth(2).click();
    await page.waitForTimeout(200);
  };
  const medium = await open(hash({ page: 'compositions' }), { viewport: { width: 1024, height: 900 } });
  const frame = medium.locator('.wb-diagram-workspace');
  await frame.scrollIntoViewIfNeeded();
  await medium.waitForTimeout(300);
  await openView(medium);
  const first = await marks(medium);
  await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(1).click();
  await medium.waitForTimeout(250);
  const selected = await frame.locator('[role=tab][aria-selected=true]').first().textContent();
  const second = await marks(medium);
  check('view menu: below the wide tier it marks the tab that shows, and checking a panel selects its tab',
    first === 'Cases:false Outline:false Details:true Problems:true Evidence:false' && selected === 'Outline' && second === 'Cases:false Outline:true Details:false Problems:true Evidence:false', `${first} → ${second}, tab ${selected}`);
  await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(0).click();
  await medium.waitForTimeout(250);
  const third = await marks(medium);
  await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(0).click();
  await medium.waitForTimeout(250);
  const closed = await frame.locator('.datum-workspace').getAttribute('data-end');
  check('view menu: unchecking the tab that shows closes the dock it is in, and every panel in it is unmarked',
    third === 'Cases:true Outline:false Details:false Problems:true Evidence:false' && closed === 'closed' && (await marks(medium)) === 'Cases:false Outline:false Details:false Problems:true Evidence:false', `${third} → ${await marks(medium)}, ${closed}`);
  await medium.context().close();
}

// --- Context menu: at the pointer, from the keyboard at the node, near the edges, and what closes it ---
{
  const page = await open(hash({ page: 'compositions' }));
  const frame = page.locator('.wb-diagram-workspace');
  await frame.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const canvas = frame.locator('.wb-diagram[role=tree]');
  const node = (ident) => canvas.locator(`[role=treeitem][aria-label*=", "][aria-label$="${ident}"], [role=treeitem][aria-label*=" ${ident}."]`).first();
  const surface = () => page.evaluate(() => {
    const menus = [...document.querySelectorAll('.datum-popover[data-kind="menu"]')];
    const menu = menus[0];
    if (!menu) return null;
    const box = menu.getBoundingClientRect();
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, count: menus.length, name: menu.querySelector('[role=menu]')?.getAttribute('aria-label') };
  });
  const focused = () => page.evaluate(() => {
    const el = document.activeElement;
    const label = el?.matches('[role^=menuitem]') ? el.querySelector('[slot=label]')?.textContent : undefined;
    return `${el?.getAttribute('role')}:${label ?? el?.getAttribute('aria-label')}`;
  });
  const prevented = () => page.evaluate(() => window.__wbPrevented);
  await page.evaluate(() => document.addEventListener('contextmenu', (event) => { window.__wbPrevented = event.defaultPrevented; }));
  const viewport = page.viewportSize();

  const g3 = await node('G3').boundingBox();
  const at = { x: g3.x + g3.width / 2, y: g3.y + g3.height / 2 };
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await page.waitForTimeout(250);
  let s = await surface();
  check('context menu: a right click on a node opens it at the pointer, named for the node, and not the browser\'s',
    s && Math.abs(s.left - at.x) < 1.5 && Math.abs(s.top - at.y) < 1.5 && s.name === 'Goal G3' && (await prevented()) === true, JSON.stringify({ at, s }));
  check('context menu: opened by the pointer, it has focus itself', (await focused()) === 'menu:Goal G3', await focused());
  await page.keyboard.press('ArrowDown');
  const first = await focused();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('context menu: ↓ reaches the first item, and Escape closes it and returns focus to the canvas',
    first === 'menuitem:Add Goal' && (await surface()) === null && (await focused()) === 'tree:Assurance diagram', `${first}, ${await focused()}`);

  const sn1 = await node('Sn1').boundingBox();
  await page.mouse.click(sn1.x + sn1.width / 2, sn1.y + sn1.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown');
  const leaf = await page.evaluate(() => {
    const el = document.activeElement;
    const why = (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).filter(Boolean).join(' ');
    const open = document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)');
    return { name: el.querySelector('[slot=label]')?.textContent, disabled: el.getAttribute('aria-disabled'), why, lines: open.querySelectorAll('.datum-menu-item-note').length,
      items: open.querySelectorAll('[role=menuitem][aria-disabled=true]').length, tips: document.querySelectorAll('.datum-tooltip[role="tooltip"]').length };
  });
  check('context menu: on a leaf, each Add item stays in reach, described by its reason, with no line under its name and nothing shown on arriving',
    leaf.name === 'Add Goal' && leaf.disabled === 'true' && leaf.why === 'A Solution is a leaf: nothing goes under it.' && leaf.lines === 0 && leaf.items === 6 && leaf.tips === 0, JSON.stringify(leaf));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const refused = await page.evaluate(() => {
    const tip = document.querySelector('.datum-tooltip[role="tooltip"]')?.getBoundingClientRect();
    const menu = document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').getBoundingClientRect();
    const item = document.activeElement.getBoundingClientRect();
    return { text: document.querySelector('.datum-tooltip[role="tooltip"]')?.textContent, gap: tip ? Math.min(Math.abs(tip.left - menu.right), Math.abs(menu.left - tip.right)) : null, level: tip ? tip.top - item.top : null,
      said: document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay) > [role="status"]')?.textContent };
  });
  check('context menu: choosing an unavailable item shows its reason beside the menu, level with it, says it, adds nothing and leaves the menu open',
    (await surface()) !== null && refused.text === 'A Solution is a leaf: nothing goes under it.' && Math.abs(refused.gap - 4) <= 0.5 && Math.abs(refused.level) <= 0.5 && refused.said === refused.text
      && (await frame.locator('.datum-statusbar [role=status]').textContent()) === '' && (await frame.locator('.datum-statusbar').textContent()).includes('do nothing more'), JSON.stringify(refused));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('context menu: the first Escape closes the reason and the menu stays', (await surface()) !== null && (await page.locator('.datum-tooltip[role="tooltip"]').count()) === 0);
  check('context menu: a right click on a node selects it', (await node('Sn1').getAttribute('aria-selected')) === 'true');

  // A right click elsewhere while it is open opens it there.
  const g1 = await node('G1').boundingBox();
  await page.mouse.click(g1.x + 10, g1.y + 10, { button: 'right' });
  await page.waitForTimeout(250);
  s = await surface();
  check('context menu: a right click elsewhere while it is open opens it there, once', s && s.name === 'Goal G1' && s.count === 1 && Math.abs(s.left - g1.x - 10) < 1.5, JSON.stringify(s));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  // Near the end edge of the viewport it opens back from the point; near the bottom, above it. The canvas
  // does not reach the viewport's edges here, so the event comes to it with a point that does.
  const box = await canvas.boundingBox();
  const contextAt = (x, y) => canvas.evaluate((el, [cx, cy]) => el.dispatchEvent(new MouseEvent('contextmenu', { clientX: cx, clientY: cy, button: 2, bubbles: true, cancelable: true })), [x, y]);
  const edge = { x: viewport.width - 20, y: box.y + 40 };
  await contextAt(edge.x, edge.y);
  await page.waitForTimeout(250);
  s = await surface();
  check('context menu: near the end edge it opens back from the point, inside the viewport',
    s && Math.abs(s.right - edge.x) < 1.5 && s.left >= 0 && s.right <= viewport.width, JSON.stringify({ edge, s }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const low = { x: box.x + 40, y: viewport.height - 6 };
  await contextAt(low.x, low.y);
  await page.waitForTimeout(250);
  s = await surface();
  check('context menu: near the bottom it opens above the point, inside the viewport',
    s && Math.abs(s.bottom - low.y) < 1.5 && s.top >= 0, JSON.stringify({ low, s }));
  check('context menu: on the ground it is the diagram\'s, and only a goal can be added', s?.name === 'Diagram'
    && (await page.locator('.datum-popover [role=menuitem]:not([aria-disabled])').allTextContents()).join('|').startsWith('Add Goal|Fit all'));

  // What closes it.
  await page.mouse.move(box.x + 200, box.y + 200);
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(200);
  check('context menu: a wheel over the canvas closes it', (await surface()) === null);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(200);
  check('context menu: a window blur closes it', (await surface()) === null);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await page.waitForTimeout(200);
  await page.mouse.click(5, 5);
  await page.waitForTimeout(200);
  check('context menu: a click outside closes it', (await surface()) === null);

  // From the keyboard, at the active node, on the first item.
  await canvas.focus();
  await page.keyboard.press('Home');
  await page.waitForTimeout(150);
  const active = await node('G1').boundingBox();
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  s = await surface();
  check('context menu: Shift+F10 opens it below the start of the active node, on its first item',
    s && Math.abs(s.left - active.x) < 1.5 && Math.abs(s.top - active.y - active.height) < 1.5 && (await focused()) === 'menuitem:Add Goal', `${JSON.stringify({ active, s })} ${await focused()}`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  check('context menu: Enter chooses, the menu closes, and focus is back on the canvas',
    (await surface()) === null && (await focused()) === 'tree:Assurance diagram' && (await frame.locator('.datum-statusbar [role=status]').textContent()).includes('Add Strategy'));
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(250);
  check('context menu: the context-menu key opens it too', (await surface())?.name === 'Goal G1' && (await focused()) === 'menuitem:Add Goal', await focused());
  // Another container's scroll moves nothing under the menu (#48): a panel scrolling a row into view.
  await page.evaluate(() => {
    const other = document.createElement('div');
    other.id = 'other-scroller';
    other.style.cssText = 'position:fixed;inset-block-end:0;inset-inline-end:0;inline-size:40px;block-size:40px;overflow:auto;';
    other.innerHTML = '<div style="block-size:400px"></div>';
    document.body.append(other);
    other.scrollBy(0, 30);
  });
  await page.waitForTimeout(200);
  check('context menu: a scroll of a container that does not hold the canvas leaves it open', (await surface())?.name === 'Goal G1');
  await page.evaluate(() => document.getElementById('other-scroller').remove());
  // The workbench page scrolls in its main column, not the document.
  await page.evaluate(() => document.querySelector('.wb-main').scrollBy(0, 30));
  await page.waitForTimeout(200);
  check('context menu: a scroll of the page closes it', (await surface()) === null);
  await page.context().close();
}

// --- Context menu in the light theme and in forced colours ------------------------------------------
{
  const page = await open(hash({ page: 'compositions', theme: 'light' }));
  const frame = page.locator('.wb-diagram-workspace');
  await frame.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const canvas = frame.locator('.wb-diagram[role=tree]');
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + 60, box.y + 60, { button: 'right' });
  await page.waitForTimeout(250);
  const theme = await page.locator('.datum-popover[data-kind="menu"]').getAttribute('data-datum-theme');
  check('context menu: in the light theme it is light', theme === 'light', theme);
  await page.context().close();

  const forced = await open(hash({ page: 'compositions' }), { forcedColors: 'active' });
  const f = forced.locator('.wb-diagram-workspace');
  await f.scrollIntoViewIfNeeded();
  await forced.waitForTimeout(500);
  await f.locator('.wb-diagram[role=tree]').focus();
  await forced.keyboard.press('Home');
  await forced.keyboard.press('c');
  await forced.keyboard.press('Shift+F10');
  await forced.waitForTimeout(250);
  const ring = await forced.evaluate(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return [el.getAttribute('aria-disabled'), style.outlineStyle, style.color];
  });
  check('context menu: in forced colours a focused unavailable item keeps a visible outline', ring[0] === 'true' && ring[1] !== 'none', ring.join(' '));
  await forced.context().close();
}

// --- A definition on a canvas: a tooltip at a rectangle, its timing, and what closes it ---------
{
  const page = await open(hash({ page: 'compositions' }));
  const frame = page.locator('.wb-diagram-workspace');
  await frame.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const canvas = frame.locator('.wb-diagram[role=tree]');
  const node = (ident) => canvas.locator(`[role=treeitem][aria-label*=" ${ident}"]`).first();
  const term = () => canvas.getAttribute('data-term');
  const tip = () => page.evaluate(() => {
    const el = document.querySelector('[role=tooltip]');
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, text: el.textContent, theme: el.getAttribute('data-datum-theme') };
  });
  // The terms on a node's first statement line, found as the pointer finds them: where the canvas
  // says a term is under it. The line is the identifier's line plus half a line down, at the zoom.
  const termsOn = async (ident) => {
    const b = await node(ident).boundingBox();
    const zoom = b.width / 240;
    const y = b.y + (8 + 16 + 10) * zoom;
    const found = [];
    for (let x = b.x + 4; x < b.x + b.width - 4; x += 1) {
      await page.mouse.move(x, y);
      const id = await term();
      const last = found[found.length - 1];
      if (id && last?.id === id) last.right = x;
      else if (id) found.push({ id, left: x, right: x, y, lineBottom: b.y + (8 + 16 + 20) * zoom, lineTop: b.y + (8 + 16) * zoom });
    }
    await page.mouse.move(b.x + b.width + 40, y);
    return { found, zoom };
  };
  const { found: g3, zoom } = await termsOn('G3');
  check('definitions: G3\'s first line has its terms under the pointer, as the line boxes of the text', g3.length >= 2 && g3[0].id === 'g3:0', JSON.stringify(g3.map((t) => [t.id, Math.round(t.left), Math.round(t.right)])));
  const [hazard, unintended] = g3;
  await page.waitForTimeout(400);

  // Opens after the delay the product set (300 ms), below the term, start-aligned, 4px clear.
  await page.mouse.move(hazard.left + 6, hazard.y);
  await page.waitForTimeout(200);
  const early = await tip();
  await page.waitForTimeout(250);
  let t = await tip();
  check('definitions: none before the delay, then the definition, after 300 ms', early === null && t?.text?.startsWith('A potential source of harm'), JSON.stringify({ early, t }));
  check('definitions: below the term\'s line box, start-aligned with the term, 4px clear',
    t && Math.abs(t.left - hazard.left) <= 1.5 && Math.abs(t.top - (hazard.lineBottom + 4)) <= 1.5, JSON.stringify({ t, hazard }));
  check('definitions: plain text on the tooltip surface, through the overlay root', await page.evaluate(() => document.querySelector('[role=tooltip]')?.matches('.datum-tooltip[data-datum]')) === true);
  const hovered = await canvas.evaluate((el) => el.dataset.term);
  check('definitions: the term under the pointer is drawn hovered', hovered === 'g3:0', hovered);

  // It does not follow the pointer, and it stays while the pointer crosses to it and rests on it.
  await page.mouse.move(hazard.right - 2, hazard.y);
  const same = await tip();
  await page.mouse.move(t.left + 20, (t.top + t.bottom) / 2, { steps: 4 });
  await page.waitForTimeout(600);
  const kept = await tip();
  // The way down to it crosses the statement's next line, and a term there does not take over.
  check('definitions: it does not follow the pointer along the term, and stays while the pointer crosses to it and rests on it (WCAG 1.4.13)',
    same && Math.abs(same.left - t.left) < 0.5 && kept?.text === t.text && Math.abs(kept.top - t.top) < 0.5, JSON.stringify({ same, kept }));
  await page.mouse.move(t.right + 300, t.bottom + 200);
  await page.waitForTimeout(150);
  const bridging = await tip();
  await page.waitForTimeout(150);
  check('definitions: it closes 200 ms after the pointer leaves it', bridging !== null && (await tip()) === null);

  // Within 300 ms of one closing, the next opens at once.
  await page.mouse.move(unintended.left + 6, unintended.y);
  await page.waitForTimeout(60);
  t = await tip();
  check('definitions: within 300 ms of one closing, the next term\'s opens at once', t?.text?.startsWith('Braking that the driver'), JSON.stringify(t));
  // While one is open, another term takes over when it closes, 200 ms later.
  await page.mouse.move(hazard.left + 6, hazard.y);
  await page.waitForTimeout(100);
  const still = await tip();
  await page.waitForTimeout(160);
  t = await tip();
  check('definitions: while one is open, another term takes over after the close delay', still?.text?.startsWith('Braking that') && t?.text?.startsWith('A potential source of harm'), JSON.stringify({ still: still?.text, t: t?.text }));

  // Escape dismisses it without moving focus, and the canvas keeps its own Escape for later.
  await canvas.focus();
  const before = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  const after = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  check('definitions: Escape dismisses it, and focus stays where it was', (await tip()) === null && before === after && after === 'Assurance diagram', `${before} → ${after}`);
  await page.mouse.move(hazard.left + 9, hazard.y);
  await page.waitForTimeout(500);
  check('definitions: dismissed, it stays closed while the pointer stays on that term', (await tip()) === null);

  // A press, a wheel, a window blur close it.
  const reopen = async () => {
    await page.mouse.move(hazard.left - 30, hazard.y + 200);
    await page.waitForTimeout(400);
    await page.mouse.move(hazard.left + 6, hazard.y);
    await page.waitForTimeout(400);
    return (await tip()) !== null;
  };
  let opened = await reopen();
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(50);
  check('definitions: a pointer press closes it', opened && (await tip()) === null);
  opened = await reopen();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(50);
  check('definitions: a window blur closes it', opened && (await tip()) === null);
  opened = await reopen();
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(50);
  check('definitions: a wheel closes it', opened && (await tip()) === null);

  // The same text is in a panel: the details list the terms the selected node uses.
  const listed = await frame.locator('.wb-diagram-terms dt').allTextContents();
  check('definitions: never the only route: the node\'s details list its terms with their definitions',
    listed.includes('Hazard') && listed.includes('Mitigated') && (await frame.locator('.wb-diagram-terms dd').first().textContent()).length > 20, listed.join(', '));

  // Near the bottom of the viewport it goes above the term.
  const { found: again } = await termsOn('G3');
  const first = again[0];
  const viewport = page.viewportSize();
  await page.evaluate((dy) => document.querySelector('main').scrollBy(0, dy), first.lineBottom - (viewport.height - 24));
  const { found: low } = await termsOn('G3');
  await page.waitForTimeout(400);
  await page.mouse.move(low[0].left + 6, low[0].y);
  await page.waitForTimeout(400);
  t = await tip();
  check('definitions: where it does not fit below, it goes above the term, inside the viewport',
    t && t.bottom <= low[0].lineTop - 3 && t.top >= 0, JSON.stringify({ t, term: low[0] }));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);

  // Far out, where only identifiers are drawn, there is no underline and no hit.
  await canvas.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('-');
  await page.waitForTimeout(200);
  const far = await node('G3').boundingBox();
  let any = null;
  for (let x = far.x; x < far.x + far.width; x += 2) {
    for (let y = far.y; y < far.y + far.height; y += 2) {
      await page.mouse.move(x, y);
      any = any ?? (await term());
    }
  }
  check('definitions: far out, where only identifiers are drawn, a term is not hit', any === null, `${any}, zoom ${(far.width / 240).toFixed(2)}`);
  await page.context().close();
}

// --- Table: one Tab stop, rows, headings, sort, the sticky head, cut cells ----------------------
{
  const page = await open(hash({ page: 'components' }));
  const surface = page.locator('[data-table-demo="live"]');
  const grid = surface.getByRole('grid', { name: 'Evidence' });
  // Every row, the heading row too, has the same columns.
  const xs = await grid.evaluate((table) => [...table.querySelectorAll('[role="row"]')]
    .map((row) => [...row.children].map((cell) => Math.round(cell.getBoundingClientRect().left * 2) / 2)));
  check('table: a column starts at one x in the heading row and every row', xs.every((row) => row.every((x, i) => Math.abs(x - xs[0][i]) <= 0.5)), JSON.stringify(xs[0]));
  // The selected row is the Tab stop, and keys move from it.
  await page.keyboard.press('Tab');
  await grid.locator('[tabindex="0"]').focus();
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => document.activeElement?.getAttribute('aria-selected'));
  check('table: ↓ moves the focus and the selection together', second === 'true', String(second));
  // A focused selection keeps its edge inside the ring, as a list's does.
  const ring = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return { offset: style.outlineOffset, edge: style.boxShadow };
  });
  check('table: a focused selection shows its edge inside the ring', ring.offset === '-2px' && ring.edge.includes('3px 0px 0px 0px inset'), JSON.stringify(ring));
  // Up from the first row reaches the sorted heading; Enter sorts.
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowUp');
  const onHeading = await page.evaluate(() => document.activeElement?.closest('[role="columnheader"]')?.getAttribute('aria-sort'));
  check('table: ↑ from the first row goes to the sorted heading', onHeading === 'ascending', String(onHeading));
  await page.keyboard.press('Enter');
  const flipped = await grid.locator('[role="columnheader"][aria-sort="descending"]').count();
  check('table: Enter on a heading flips its direction', flipped === 1);
  await page.keyboard.press('Enter');
  // The heading row stays at the top of the scroller, and End leaves the focused row below it.
  await surface.evaluate((el) => { el.scrollTop = 0; });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  const placed = await surface.evaluate((el) => {
    const head = el.querySelector('.datum-table-head').getBoundingClientRect();
    const row = document.activeElement.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { headTop: head.top - box.top, headBottom: head.bottom, rowTop: row.top, rowBottom: row.bottom, boxBottom: box.bottom, scrolled: el.scrollTop };
  });
  check('table: the heading row sticks to the top of the scroller', placed.scrolled > 0 && Math.abs(placed.headTop) <= 1, JSON.stringify(placed));
  check('table: End leaves the focused row in view, below the heading row', placed.rowTop >= placed.headBottom - 0.5 && placed.rowBottom <= placed.boxBottom + 0.5, JSON.stringify(placed));
  // Up a row at a time from the end: a row that would pass under the heading row is brought
  // out from under it, though it is still inside the scroller.
  const hidden = [];
  const rowCount = await grid.locator('tbody [role="row"]').count();
  for (let i = 0; i < rowCount - 1; i++) {
    await page.keyboard.press('ArrowUp');
    const under = await surface.evaluate((el) => {
      const head = el.querySelector('.datum-table-head').getBoundingClientRect();
      return document.activeElement.getBoundingClientRect().top < head.bottom - 0.5;
    });
    if (under) hidden.push(i);
  }
  check('table: moving up never leaves the focused row under the heading row', hidden.length === 0, hidden.join(','));
  await page.keyboard.press('Home');
  // A cut cell shows its full text on the focused row, and Escape closes it.
  const cut = await grid.evaluate((table) => {
    const rows = [...table.querySelectorAll('tbody [role="row"]')];
    return rows.findIndex((row) => [...row.querySelectorAll('[data-truncate] .datum-table-cell-text')].some((t) => t.scrollWidth > t.clientWidth));
  });
  for (let i = 0; i < cut; i++) await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(900);
  const tip = page.locator('.datum-table-tooltip');
  const tipText = await tip.textContent().catch(() => null);
  const full = await page.evaluate(() => document.activeElement.querySelector('[data-truncate] .datum-table-cell-text')?.textContent);
  check('table: the focused row shows its cut cell in full', tipText === full, `${tipText} / ${full}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('table: Escape closes it, and the row keeps the focus', (await tip.count()) === 0 && await page.evaluate(() => document.activeElement?.getAttribute('role') === 'row'));
  // A tooltip waiting to open goes when the focus leaves its row before it opens.
  const firstCut = grid.locator('tbody [role="row"]').nth(cut);
  await firstCut.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(900);
  check('table: a tooltip waiting to open goes when the focus leaves the row', (await tip.count()) === 0);
  // The focused row's tooltip stays while the pointer passes over other cells.
  await firstCut.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(900);
  const before = await tip.count();
  const others = grid.locator('tbody [role="row"]').nth(cut + 3).locator('[data-truncate]');
  await others.hover();
  await page.mouse.move(5, 5, { steps: 4 });
  await page.waitForTimeout(400);
  check('table: the focused row\'s tooltip stays while the pointer passes over other cells', before === 1 && (await tip.count()) === 1, `${before}`);
  await page.keyboard.press('Escape');
  // A tooltip the pointer opened closes on Escape though the focus is elsewhere.
  await page.evaluate(() => document.activeElement?.blur());
  await grid.locator('tbody [role="row"]').nth(cut).locator('[data-truncate]').hover();
  await page.waitForTimeout(900);
  const opened = await tip.count();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('table: Escape closes a tooltip the pointer opened, wherever the focus is', opened === 1 && (await tip.count()) === 0, `${opened}`);
  // The selected row keeps its surface under the pointer.
  const selectedRow = grid.locator('tbody [aria-selected="true"]');
  await page.mouse.move(5, 5);
  await page.waitForTimeout(100);
  const rest = await selectedRow.evaluate((row) => getComputedStyle(row).backgroundColor);
  await selectedRow.hover();
  await page.waitForTimeout(100);
  const hovered = await selectedRow.evaluate((row) => getComputedStyle(row).backgroundColor);
  check('table: the selected row keeps its surface under the pointer', rest === hovered, `${rest} / ${hovered}`);
  await page.context().close();
  // 3,000 rows: only those in view are in the page; the keys reach the others.
  const stress = await open(hash({ page: 'components', fixture: 'stress' }));
  const longSurface = stress.locator('[data-table-demo="live"]');
  await longSurface.scrollIntoViewIfNeeded();
  const long = longSurface.getByRole('grid');
  const body = long.locator('tbody');
  let rowsNow = await windowState(body);
  check('long table: of 3,000 rows, only those in view and a few beyond are in the page, and it says how many there are',
    rowsNow.rendered <= rowsNow.most && await long.getAttribute('aria-rowcount') === '3001', `${rowsNow.rendered} rendered, at most ${rowsNow.most}`);
  await long.locator('tbody [tabindex="0"]').focus();
  // The stress diagram above renders its 1,505 nodes in a task of its own after the page scrolls
  // to the table (about 100 ms in a development build): it is let finish first, so the timing is the table's.
  await stress.waitForTimeout(1000);
  const tableTimes = {};
  tableTimes.key = await longestTask(stress, () => stress.keyboard.press('ArrowDown'));
  tableTimes.end = await longestTask(stress, () => stress.keyboard.press('End'));
  rowsNow = await windowState(body);
  const lastIndex = await stress.evaluate(() => document.activeElement.getAttribute('aria-rowindex'));
  check('long table: End reaches the last row: rendered, focused, row 3,001 of 3,001, in view below the heading row', lastIndex === '3001' && rowsNow.focusedIn && rowsNow.inView, `${lastIndex} ${JSON.stringify(rowsNow)}`);
  tableTimes.pageUp = await longestTask(stress, () => stress.keyboard.press('PageUp'));
  const pagedTo = await stress.evaluate(() => Number(document.activeElement.getAttribute('aria-rowindex')));
  rowsNow = await windowState(body);
  check('long table: PageUp moves a screenful, and the row is in view', pagedTo < 3001 && pagedTo > 3001 - 40 && rowsNow.inView, `${pagedTo} ${JSON.stringify(rowsNow)}`);
  await stress.keyboard.press('Control+Home');
  await longSurface.hover();
  await stress.mouse.wheel(0, 20000);
  await stress.waitForTimeout(300);
  rowsNow = await windowState(body);
  check('long table: scrolled away, the focused row stays in the page with the focus', rowsNow.focusedIn && !rowsNow.inView, JSON.stringify(rowsNow));
  await stress.keyboard.press('ArrowDown');
  rowsNow = await windowState(body);
  const secondIndex = await stress.evaluate(() => document.activeElement.getAttribute('aria-rowindex'));
  check('long table: an arrow key then continues from the focused row, and brings it into view', secondIndex === '3' && rowsNow.inView, `${secondIndex} ${JSON.stringify(rowsNow)}`);
  tableTimes.sort = await longestTask(stress, () => longSurface.getByRole('button', { name: 'Name' }).click());
  tableTimes.open = await longestTask(stress, () => stress.locator('[data-table-stress]').getByRole('button', { name: 'Open again' }).click());
  const { sort, ...bounded } = tableTimes;
  // The development build measured up to 47 ms for End alone and 83 ms within a full accept run, too
  // near 50 ms to hold it to the budget;
  // the production build is under 20 ms (decisions/0043).
  check('long table: no task over 100 ms in the development build: open, a key, End, PageUp',
    Object.values(bounded).every((t) => t < 100), `${Object.entries(tableTimes).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')} ms; a sort includes the page's own sort of 3,000 records`);
  await stress.context().close();
  // Right to left, the selected row's edge is on its inline start, the right.
  const rtl = await open(hash({ page: 'components' }));
  const edge = await rtl.evaluate(() => {
    const row = document.querySelector('[data-table-demo="live"] [aria-selected="true"]');
    row.closest('table').setAttribute('dir', 'rtl');
    return getComputedStyle(row).boxShadow;
  });
  check('table: right to left, the selected edge is on the right', edge.includes('-1px 0px 0px 0px inset'), edge);
  await rtl.context().close();
  // In forced colours a selected row keeps an outline.
  const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
  const outline = await forced.evaluate(() => getComputedStyle(document.querySelector('[data-table-demo="live"] [aria-selected="true"]')).outlineStyle);
  check('table: in forced colours a selected row keeps an outline', outline !== 'none', outline);
  await forced.context().close();
}

// --- Select: keys, an unavailable option's reason, the cut value's tooltip, right to left, forced colours ---
{
  // The list that opened; the Components page also shows lists in place.
  const opened = (p) => p.locator('.datum-popover[data-kind="listbox"] [role="listbox"][data-rac]');
  const page = await open(hash({ page: 'components', theme: 'light', density: 'touch' }));
  const live = page.locator('[data-select-demo="live"]');
  const field = live.locator('.datum-select').first();
  await field.scrollIntoViewIfNeeded();
  await field.focus();
  await page.keyboard.press('Enter');
  const list = opened(page);
  await list.waitFor();
  const popover = await list.evaluate((el) => {
    const pop = el.closest('.datum-popover');
    return { theme: pop.getAttribute('data-datum-theme'), density: pop.getAttribute('data-datum-density'), width: pop.getBoundingClientRect().width };
  });
  const fieldWidth = (await field.boundingBox()).width;
  check('select: the list carries the root\'s theme and density', popover.theme === 'light' && popover.density === 'touch', JSON.stringify(popover));
  check('select: the list is at least as wide as the field', popover.width >= fieldWidth - 0.5, `${popover.width} / ${fieldWidth}`);
  check('select: it opens on the chosen option', await page.evaluate(() => document.activeElement?.getAttribute('aria-selected')) === 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const reached = await page.evaluate(() => {
    const el = document.activeElement;
    const note = document.getElementById(el?.getAttribute('aria-describedby')?.split(' ')[0] ?? '');
    return { name: el?.querySelector('[slot="label"]')?.textContent, disabled: el?.getAttribute('aria-disabled'), note: note?.textContent };
  });
  check('select: ↓ reaches an unavailable option, described by its reason', reached.disabled === 'true' && reached.note === 'No goals', JSON.stringify(reached));
  await page.keyboard.press('Enter');
  check('select: Enter on it does nothing, and the list stays open', await list.isVisible());
  await page.keyboard.press('ArrowDown');
  const skipped = await page.evaluate(() => document.activeElement?.querySelector('[slot="label"]')?.textContent);
  check('select: ↓ goes on past a disabled option', skipped === 'Sensor fusion and object tracking', String(skipped));
  await page.keyboard.press('Escape');
  await list.waitFor({ state: 'detached' });
  check('select: Escape closes it, and the field has the focus', await page.evaluate(() => document.activeElement?.classList.contains('datum-select')));
  // The cut value: whole in one tooltip on keyboard focus, and Escape dismisses it.
  const narrow = page.locator('[data-select-demo="narrow"] .datum-select');
  const cut = await narrow.evaluate((el) => { const t = el.querySelector('.datum-select-value-text'); return t.scrollWidth > t.clientWidth; });
  await live.locator('.datum-select').nth(1).focus();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const tips = await page.locator('.datum-tooltip:not(.wb-static-overlay)', { hasText: 'Sensor fusion and object tracking' }).count();
  check('select: a cut value shows whole in one tooltip on keyboard focus', cut && tips === 1, `cut ${cut}, ${tips} tooltips`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('select: Escape dismisses that tooltip, and the field keeps the focus',
    (await page.locator('.datum-tooltip', { hasText: 'Sensor fusion and object tracking' }).count()) === 0 && await page.evaluate(() => document.activeElement?.classList.contains('datum-select')));
  // Right to left: the list hangs from the field's end, the right.
  await page.evaluate(() => document.querySelector('[data-select-demo="narrow"]').setAttribute('dir', 'rtl'));
  await narrow.click();
  await opened(page).waitFor();
  const ends = await page.evaluate(() => ({
    field: document.querySelector('[data-select-demo="narrow"] .datum-select').getBoundingClientRect().right,
    list: document.querySelector('[role="listbox"][data-rac]').closest('.datum-popover').getBoundingClientRect().right,
  }));
  check('select: right to left, the list is aligned to the field\'s end', Math.abs(ends.field - ends.list) <= 1, JSON.stringify(ends));
  await page.keyboard.press('Escape');
  await page.context().close();
  // Forced colours: a focused unavailable option keeps an outline, so where focus is still shows.
  const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
  const first = forced.locator('[data-select-demo="live"] .datum-select').first();
  await first.scrollIntoViewIfNeeded();
  await first.focus();
  await forced.keyboard.press('Enter');
  await opened(forced).waitFor();
  await forced.keyboard.press('ArrowDown');
  await forced.keyboard.press('ArrowDown');
  const outline = await forced.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  check('select: in forced colours a focused unavailable option keeps an outline', outline !== 'none', outline);
  await forced.context().close();
  // The composition: the dialog from the Diagram workspace's Edit menu, chosen by keyboard.
  const comp = await open(hash({ page: 'compositions' }));
  await comp.locator('.wb-diagram-workspace .datum-menubar').getByRole('menuitem', { name: 'Edit' }).click();
  await comp.getByRole('menuitem', { name: 'Add an away goal…' }).click();
  const dialog = comp.getByRole('dialog', { name: 'Add an away goal' });
  await dialog.waitFor();
  await dialog.locator('.datum-select').focus();
  await comp.keyboard.press('Enter');
  await opened(comp).waitFor();
  await comp.keyboard.press('ArrowDown');
  await comp.keyboard.press('Enter');
  await opened(comp).waitFor({ state: 'detached' });
  const rows = await dialog.getByRole('grid').locator('tbody [role="row"]').count();
  check('away goal: choosing a module lists only its goals, and the dialog stays open', rows === 4 && await dialog.isVisible(), `${rows} rows`);
  await comp.context().close();
}

// --- A dialog's body: its paragraphs, and what follows them, are apart ---------------------------
for (const density of ['compact', 'touch']) {
  const page = await open(hash({ page: 'components', density }));
  const body = page.locator('[data-testid="dialog-paragraphs"] .datum-dialog-body');
  await body.scrollIntoViewIfNeeded();
  const spacing = await body.evaluate((el) => {
    const kids = [...el.children].map((child) => child.getBoundingClientRect());
    const gaps = kids.slice(1).map((r, i) => Math.round(r.top - kids[i].bottom));
    return { gaps, checkbox: Math.round(kids.at(-1).width), body: Math.round(el.getBoundingClientRect().width) };
  });
  check(`dialog body (${density}): 8px between paragraphs and before the checkbox`, spacing.gaps.length === 3 && spacing.gaps.every((g) => g === 8), JSON.stringify(spacing.gaps));
  check(`dialog body (${density}): a checkbox keeps its own width`, spacing.checkbox < spacing.body, `${spacing.checkbox} of ${spacing.body}`);
  await page.context().close();
}

// --- Notice: arrives without focus, F6 in and back, Escape, and inside its corner ------------------
{
  const page = await open(hash({ page: 'components', theme: 'light', density: 'touch' }));
  const live = page.locator('[data-notice-demo="live"]');
  await live.scrollIntoViewIfNeeded();
  const status = live.locator('.datum-notice [role="status"]');
  check('notice: its live region is in the page before it opens, and empty', (await status.count()) === 1 && (await status.textContent()) === '');
  await live.getByRole('button', { name: 'Arrive in 2 seconds' }).click();
  const name = live.getByRole('textbox', { name: 'Name' });
  await name.click();
  await page.keyboard.type(' renamed');
  await page.waitForSelector('[data-notice-demo="live"] .datum-notice[data-open]', { timeout: 4000 });
  await page.keyboard.type(' again');
  check('notice: typing goes on in the field as it arrives', (await name.inputValue()) === 'Target 2 renamed again' && await name.evaluate((el) => el === document.activeElement), await name.inputValue());
  check('notice: its message fills the region that was there', ((await status.textContent()) ?? '').startsWith('Route checker proposed P1'));
  const placed = await live.evaluate((host) => {
    const h = host.getBoundingClientRect();
    const n = host.querySelector('.datum-notice').getBoundingClientRect();
    return { end: Math.round(h.right - n.right), bottom: Math.round(h.bottom - n.bottom), shadow: getComputedStyle(host.querySelector('.datum-notice')).boxShadow };
  });
  check('notice: at the end corner of its host, 8px in, with its shadow', placed.end === 8 && placed.bottom === 8 && placed.shadow.includes('16px'), JSON.stringify(placed));
  await page.keyboard.press('F6');
  check('notice: F6 moves to its first action', (await active(page)) === 'Not now', await active(page));
  await page.keyboard.press('F6');
  check('notice: F6 again returns to the field', await name.evaluate((el) => el === document.activeElement), await active(page));
  await page.keyboard.press('F6');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  const after = await live.evaluate((host) => ({ open: host.querySelector('.datum-notice').hasAttribute('data-open'), said: host.querySelector('.datum-meta[role="status"]').textContent }));
  check('notice: Escape inside dismisses it and focus returns to the field', !after.open && await name.evaluate((el) => el === document.activeElement), JSON.stringify(after));
  await page.context().close();

  // F6 back to a control the page scrolled away from on the way in (#74): at 360px the page scrolls
  // sideways to the notice, and focus coming back must bring its control into view.
  {
    const narrow = await open(hash({ page: 'components' }), { viewport: { width: 360, height: 700 } });
    const host = narrow.locator('[data-notice-demo="live"]');
    await host.scrollIntoViewIfNeeded();
    const arrive = host.getByRole('button', { name: 'Arrive in 2 seconds' });
    await arrive.focus();
    await narrow.keyboard.press('Enter');
    await narrow.waitForSelector('[data-notice-demo="live"] .datum-notice[data-open]', { timeout: 4000 });
    await narrow.keyboard.press('F6');
    await narrow.keyboard.press('F6');
    const seen = await arrive.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { focused: el === document.activeElement, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    });
    check('notice: F6 back at 360px brings the control it returns to into view (#74)',
      seen.focused && seen.left >= 0 && seen.right <= 360 && seen.top >= 0 && seen.bottom <= 700, JSON.stringify(seen));
    await narrow.context().close();
  }

  // In the Diagram workspace: inside the workspace above its status bar, at full width and narrow.
  for (const width of [1600, 720]) {
    const comp = await open(hash({ page: 'compositions' }), { viewport: { width, height: 1000 } });
    const ws = comp.locator('.wb-diagram-workspace');
    await ws.scrollIntoViewIfNeeded();
    await comp.waitForSelector('.wb-diagram-workspace .datum-notice[data-open]');
    const fit = await ws.evaluate((el) => {
      const w = el.getBoundingClientRect();
      const n = el.querySelector('.datum-notice').getBoundingClientRect();
      const bar = el.querySelector('.datum-statusbar').getBoundingClientRect();
      return { inside: n.left >= w.left && n.right <= w.right, aboveBar: Math.round(bar.top - n.bottom), width: Math.round(n.width) };
    });
    check(`notice (${width}px): inside the workspace, 8px above its status bar`, fit.inside && fit.aboveBar === 8, JSON.stringify(fit));
    if (width === 1600) {
      await comp.keyboard.press('F6');
      await comp.keyboard.press('Tab');
      await comp.keyboard.press('Enter');
      const viewed = await ws.evaluate((el) => ({ open: el.querySelector('.datum-notice').hasAttribute('data-open'), said: el.querySelector('.datum-statusbar').textContent }));
      check('notice: View in the workspace selects G2 and closes it', !viewed.open && viewed.said.includes('G2'), JSON.stringify(viewed));
    }
    await comp.context().close();
  }
}

// --- Notice: rests above a status bar that wraps to two rows (#72) ---------------------------------
{
  // At 640px, in Japanese at touch density, hiding Problems from the status bar puts a message with
  // Undo in it, and the bar wraps to a second row: the notice rests 8px above both.
  const comp = await open(hash({ page: 'compositions', locale: 'ja', density: 'touch' }), { viewport: { width: 640, height: 900 } });
  const ws = comp.locator('.wb-diagram-workspace');
  await ws.scrollIntoViewIfNeeded();
  await comp.waitForSelector('.wb-diagram-workspace .datum-notice[data-open]');
  await ws.locator('.datum-statusbar button').first().click();
  await comp.waitForSelector('.wb-diagram-workspace .datum-statusbar-message button');
  const fit = await ws.evaluate((el) => {
    const n = el.querySelector('.datum-notice').getBoundingClientRect();
    const bar = el.querySelector('.datum-statusbar').getBoundingClientRect();
    return { bar: Math.round(bar.height), aboveBar: Math.round(bar.top - n.bottom) };
  });
  check('notice: rests 8px above a status bar that wraps to two rows (#72)', fit.bar === 48 && fit.aboveBar === 8, JSON.stringify(fit));
  await comp.context().close();
}

// --- Notice: rises clear of keyboard focus it covers, and rests again (#54, WCAG 2.4.11) ----------
{
  // In the Diagram workspace at 1600 by 1000, the Problems dock's Hide button is under the notice at
  // rest, and the dock's header does not scroll.
  const comp = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
  const ws = comp.locator('.wb-diagram-workspace');
  await ws.scrollIntoViewIfNeeded();
  await comp.waitForSelector('.wb-diagram-workspace .datum-notice[data-open]');
  const HIDE = '.wb-diagram-workspace .datum-workspace-tabs .datum-tabs-bar button[aria-label^="Hide"]';
  // How much of the focused element the notice covers, sampled on a 7 by 7 grid; and where the notice is.
  const cover = () => comp.evaluate(() => {
    const el = document.activeElement;
    const notice = document.querySelector('.wb-diagram-workspace .datum-notice');
    const r = el.getBoundingClientRect();
    const n = notice.getBoundingClientRect();
    const bar = document.querySelector('.wb-diagram-workspace > .datum-statusbar').getBoundingClientRect();
    let under = 0;
    for (let i = 0; i < 7; i += 1) for (let j = 0; j < 7; j += 1) {
      const top = document.elementFromPoint(r.left + (r.width * (i + 0.5)) / 7, r.top + (r.height * (j + 0.5)) / 7);
      if (top && notice.contains(top)) under += 1;
    }
    return {
      focused: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), under: under / 49,
      lifted: notice.hasAttribute('data-lift'), gap: Math.round(r.top - n.bottom), aboveBar: Math.round(bar.top - n.bottom),
    };
  });
  // The Tab stop before it, then Tab: real keyboard focus.
  await comp.evaluate((selector) => {
    const target = document.querySelector(selector);
    const all = [...document.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
    all[all.indexOf(target) - 1].focus();
  }, HIDE);
  const before = await cover();
  check('notice rise: at rest while focus is on the Tab stop before Hide Problems', !before.lifted && before.aboveBar === 8, JSON.stringify(before));
  const atRest = await comp.evaluate((selector) => {
    const r = document.querySelector(selector).getBoundingClientRect();
    const n = document.querySelector('.wb-diagram-workspace .datum-notice').getBoundingClientRect();
    return r.top < n.bottom && r.bottom > n.top && r.left < n.right && r.right > n.left;
  }, HIDE);
  check('notice rise: at rest it covers Hide Problems (the case of #54)', atRest);
  await comp.keyboard.press('Tab');
  const risen = await cover();
  check('notice rise: Tab to Hide Problems, and none of it is under the notice', risen.focused.startsWith('Hide') && risen.under === 0 && risen.lifted, JSON.stringify(risen));
  check('notice rise: its foot 8px above the focused control', risen.gap === 8, JSON.stringify(risen));
  const risenLift = await comp.evaluate(() => document.querySelector('.wb-diagram-workspace .datum-notice').style.getPropertyValue('--datum-notice-lift'));
  await comp.keyboard.press('F6');
  const inside = await comp.evaluate(() => ({ focused: document.activeElement.textContent.trim(), lifted: document.querySelector('.wb-diagram-workspace .datum-notice').hasAttribute('data-lift') }));
  check('notice rise: F6 into it keeps it risen', inside.lifted && inside.focused === 'Not now', JSON.stringify(inside));
  await comp.keyboard.press('F6');
  const back = await cover();
  check('notice rise: F6 back to Hide Problems, still risen and clear of it', back.focused.startsWith('Hide') && back.lifted && back.under === 0 && back.gap === 8, JSON.stringify(back));
  // The Problems list is under it at rest too, but already clear of it where it is: it does not move.
  await comp.keyboard.press('Tab');
  const next = await cover();
  const lift = () => comp.evaluate(() => document.querySelector('.wb-diagram-workspace .datum-notice').style.getPropertyValue('--datum-notice-lift'));
  const kept = await lift();
  check('notice rise: Tab on to the Problems list, covered at rest but already clear, and it stays where it is', next.lifted && next.under === 0 && next.gap >= 8 && kept === risenLift, `${kept} ${JSON.stringify(next)}`);
  await comp.keyboard.press('Shift+Tab');
  check('notice rise: and Shift+Tab back to Hide Problems does not move it either', (await lift()) === risenLift && (await cover()).gap === 8, await lift());
  await comp.keyboard.press('Shift+Tab');
  const rest = await cover();
  check('notice rise: Shift+Tab back, and it rests 8px above the status bar', !rest.lifted && rest.aboveBar === 8, JSON.stringify(rest));
  // A press on a control the risen notice uncovered lands there: it does not move under the pointer.
  // Risen for the Problems dock's separator, a click on Hide Problems hides the dock.
  const SEP = '.wb-diagram-workspace [role="separator"][aria-label="Resize Problems"]';
  await comp.evaluate((selector) => {
    const target = document.querySelector(selector);
    const all = [...document.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
    all[all.indexOf(target) - 1].focus();
  }, SEP);
  await comp.keyboard.press('Tab');
  const forSeparator = await lift();
  const problemsButton = comp.locator('.wb-diagram-workspace > .datum-statusbar button[aria-expanded]').first();
  const shown = await problemsButton.getAttribute('aria-expanded');
  await comp.locator(HIDE).click();
  const pressed = { lift: forSeparator, before: shown, after: await problemsButton.getAttribute('aria-expanded') };
  check('notice rise: risen for the separator, a click on Hide Problems reaches it and hides the dock', forSeparator !== '' && pressed.before === 'true' && pressed.after === 'false', JSON.stringify(pressed));
  await comp.context().close();
}

// --- Toggletip: keys, focus, what closes it, hover timing, its caret, the flip, its hit area ------
{
  const page = await open(hash({ page: 'components' }));
  const live = page.locator('[data-help-demo="live"]');
  await live.scrollIntoViewIfNeeded();
  const snap = live.getByRole('button', { name: 'More information: Snap to grid' });
  const lane = live.getByRole('button', { name: 'Warning: Lane width' });
  const regionOf = (button) => button.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')));
  const tipOf = (mark) => mark.evaluate((el) => {
    const tip = document.getElementById(el.getAttribute('aria-controls'));
    const b = el.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const caret = tip.querySelector('.datum-toggletip-caret')?.getBoundingClientRect();
    const glyph = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    return { open: tip.hasAttribute('data-open'), expanded: el.getAttribute('aria-expanded'), text: tip.textContent, placement: tip.dataset.placement,
      focus: document.activeElement === el, top: t.top - glyph.y, bottom: glyph.y - t.bottom, start: t.left - glyph.x,
      caretX: caret ? caret.left + caret.width / 2 - glyph.x : null };
  });
  check('toggletip: its live region is in the page, empty, before it opens', (await regionOf(snap)) !== null
    && (await snap.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')).textContent)) === '');

  await snap.focus();
  let tip = await tipOf(snap);
  check('toggletip: focus alone does not open it', !tip.open && tip.expanded === 'false', JSON.stringify(tip));
  await page.keyboard.press('Enter');
  tip = await tipOf(snap);
  check('toggletip: Enter opens it, fills the region, and focus stays on the mark', tip.open && tip.expanded === 'true' && tip.focus && tip.text.startsWith('Points snap'), JSON.stringify(tip));
  // The caret is under the glyph's centre; the surface 19px below it (12px chip, 2px clear, a 5px caret);
  // the caret's centre 14px from the surface's start.
  check('toggletip: below the mark, its caret under the glyph', tip.placement === 'bottom' && Math.abs(tip.caretX) <= 1 && Math.abs(tip.top - 19) <= 1 && Math.abs(tip.start + 14) <= 1, JSON.stringify(tip));
  await page.keyboard.press('Tab');
  check('toggletip: Tab from an open one reaches its link', (await active(page)) === 'Snapping guideline', await active(page));
  await page.keyboard.press('Shift+Tab');
  check('toggletip: Shift+Tab goes back to the mark', await snap.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  tip = await tipOf(snap);
  check('toggletip: Tab past its link goes on to what follows the mark, and it closes', !tip.open && await lane.evaluate((el) => el === document.activeElement), JSON.stringify(tip));
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  tip = await tipOf(lane);
  check('toggletip: Escape closes it, and focus stays on the mark', !tip.open && tip.focus && tip.text === '', JSON.stringify(tip));
  await page.keyboard.press('Enter');
  check('toggletip: a warning leads with its word, kept on a line with the first', /^Warning:\u00a0\S/.test((await tipOf(lane)).text), (await tipOf(lane)).text);
  await page.mouse.click(5, 500);
  check('toggletip: a press outside closes it', !(await tipOf(lane)).open);

  // Hover: 300 ms to open, stays while the pointer is on its text, 200 ms after it leaves both.
  const b = await snap.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(150);
  const early = (await tipOf(snap)).open;
  await page.waitForTimeout(250);
  const late = (await tipOf(snap)).open;
  check('toggletip: hover opens it after 300 ms, not before', !early && late, `${early} ${late}`);
  const text = await page.locator('.datum-toggletip-content[data-open][role="status"]').boundingBox();
  await page.mouse.move(b.x + b.width / 2, text.y + 2, { steps: 4 });
  await page.mouse.move(text.x + text.width / 2, text.y + text.height / 2, { steps: 4 });
  await page.waitForTimeout(500);
  check('toggletip: it stays while the pointer is on its text', (await tipOf(snap)).open);
  await page.mouse.move(5, 500);
  await page.waitForTimeout(100);
  const leaving = (await tipOf(snap)).open;
  await page.waitForTimeout(250);
  check('toggletip: it closes 200 ms after the pointer leaves both', leaving && !(await tipOf(snap)).open);

  // The hit area reaches into the column gap, never onto the value.
  const hits = await live.evaluate((host) => [...host.querySelectorAll('.datum-property-row')].map((row) => {
    const value = row.querySelector('dd').getBoundingClientRect();
    const mark = row.querySelector('.datum-toggletip').getBoundingClientRect();
    const onValue = document.elementFromPoint(value.left + 1, mark.top + mark.height / 2);
    return !onValue?.closest('.datum-toggletip');
  }));
  check('toggletip: its hit area stops short of the value', hits.every(Boolean), JSON.stringify(hits));

  // Near the bottom of the window, it opens above, its caret below it, still on the glyph.
  await snap.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await snap.click();
  tip = await tipOf(snap);
  check('toggletip: with no room below it opens above, its caret on the glyph', tip.placement === 'top' && Math.abs(tip.bottom - 19) <= 1 && Math.abs(tip.caretX) <= 1, JSON.stringify(tip));
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(100);
  check('toggletip: a scroll of the page closes it', !(await tipOf(snap)).open);
  await page.context().close();

  // At touch density a checkbox's mark has a 48px square on the glyph; a property label's is a row tall and
  // only as wide as the glyph and the column gap either side, so it ends where the value starts. The line
  // does not grow.
  const touch = await open(hash({ page: 'components', density: 'touch' }));
  const area = await touch.evaluate(() => {
    const live = document.querySelector('[data-help-demo="live"]');
    const mark = live.querySelector('.datum-property-row .datum-toggletip');
    const r = mark.getBoundingClientRect();
    const box = live.querySelector('.datum-checkbox-group .datum-toggletip').getBoundingClientRect();
    return { w: r.width, h: r.height, toValue: Math.round(mark.closest('.datum-property-row').querySelector('dd').getBoundingClientRect().left - r.right),
      labelLine: mark.parentElement.getBoundingClientRect().height, checkbox: [box.width, box.height] };
  });
  check('toggletip: at touch density the hit areas are 48px, or up to the value in a property label, and the line does not grow',
    area.w === 32 && area.h === 48 && area.toValue >= 0 && area.checkbox.join() === '48,48' && area.labelLine < 48, JSON.stringify(area));
  await touch.context().close();

}

// --- Consequence popover: informing with Undo, confirming after a menu command, and the menu's help ---
{
  const page = await open(hash({ page: 'components' }));
  const live = page.locator('[data-help-demo="live"]');
  await live.scrollIntoViewIfNeeded();
  const box = live.getByRole('checkbox', { name: 'Show hidden nodes' });
  const inform = page.locator('.datum-consequence[data-mode="inform"]:not(.wb-static-consequence)');
  const isOpen = (loc) => loc.evaluate((el) => el.hasAttribute('data-open'));
  await box.click();
  const shown = await page.evaluate(() => {
    const pop = document.querySelector('.datum-consequence[data-mode="inform"]:not(.wb-static-consequence)');
    const row = document.querySelector('[data-help-demo="live"] .wb-help-demo-row');
    const p = pop.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    return { open: pop.hasAttribute('data-open'), said: pop.querySelector('[role="status"]').textContent, gap: Math.round(p.top - r.bottom), start: Math.round(p.left - r.left),
      focus: document.activeElement?.getAttribute('type'), border: getComputedStyle(pop).borderTopStyle, shadow: getComputedStyle(pop).boxShadow };
  });
  check('consequence: informing opens under its control, start-aligned, 4px clear, without taking focus',
    shown.open && shown.said === 'Hidden nodes are no longer exported.' && shown.gap === 4 && shown.start === 0 && shown.focus === 'checkbox' && shown.border === 'solid' && shown.shadow === 'none', JSON.stringify(shown));
  await page.keyboard.press('F6');
  check('consequence: F6 moves to its Undo', (await active(page)) === 'Undo', await active(page));
  await page.keyboard.press('F6');
  check('consequence: F6 again goes back, and it stays open', await box.evaluate((el) => el === document.activeElement) && await isOpen(inform));
  await page.keyboard.press('Shift');
  const held = await isOpen(inform);
  await page.keyboard.press('ArrowDown');
  check('consequence: a modifier alone leaves it; the next key closes it', held && !(await isOpen(inform)));
  await box.click();
  await box.click();
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(50);
  check('consequence: a wheel closes it', !(await isOpen(inform)));
  await box.click();
  await box.click();
  await page.keyboard.press('F6');
  await page.keyboard.press('Enter');
  const undone = await live.evaluate((host) => ({ checked: host.querySelector('input[type="checkbox"]').checked, said: host.querySelector('.wb-help-demo-panel > .datum-meta').textContent }));
  check('consequence: Undo puts it back, closes, and focus returns to the checkbox',
    undone.checked && undone.said.endsWith('undone') && !(await isOpen(inform)) && await box.evaluate((el) => el === document.activeElement), JSON.stringify(undone));

  // A menu item's help: a mark at the item's end, its text in a tooltip beside the menu.
  const wall = live.getByRole('button', { name: 'Wall 3' });
  await wall.click();
  const item = page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' });
  await item.hover();
  await page.waitForTimeout(450);
  const help = await page.evaluate(() => {
    const tip = [...document.querySelectorAll('.datum-tooltip')].find((t) => t.textContent.includes('template'));
    const live = '.datum-popover:not(.wb-static-overlay)';
    const menu = document.querySelector(`${live} .datum-menu`).getBoundingClientRect();
    const mark = document.querySelector(`${live} .datum-menu-item-help`).getBoundingClientRect();
    const row = document.querySelector(`${live} .datum-menu-item-help`).closest('.datum-menu-item').getBoundingClientRect();
    return { tip: tip ? tip.textContent : null, beside: tip ? Math.round(tip.getBoundingClientRect().left - menu.right) : null, markEnd: Math.round(row.right - mark.right) };
  });
  check("menu: an item's help shows beside the menu after 300 ms, its mark at the item's end", /^Warning:\u00a0Later changes/.test(help.tip ?? '') && help.beside >= 0 && help.beside <= 8 && help.markEnd <= 16, JSON.stringify(help));
  check("menu: the item's help is its description", (await item.getAttribute('aria-describedby')) !== null
    && (await item.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '))).includes('Later changes'));

  // Confirming: under the menu's trigger once the menu has gone, on its action, Tab between two.
  await item.click();
  const confirm = page.getByRole('dialog', { name: /Detach Wall 3 from its template/ });
  await confirm.waitFor();
  await page.waitForTimeout(50);
  const asked = await page.evaluate(() => {
    const d = document.querySelector('.datum-consequence[data-mode="confirm"]:not(.wb-static-consequence)').getBoundingClientRect();
    const t = [...document.querySelectorAll('[data-help-demo="live"] .datum-button')].find((b) => b.textContent === 'Wall 3').getBoundingClientRect();
    return { gap: Math.round(d.top - t.bottom), start: Math.round(d.left - t.left), focus: document.activeElement?.textContent };
  });
  check('consequence: confirming opens under the menu trigger, on its action', asked.gap === 4 && asked.start === 0 && asked.focus === 'Detach', JSON.stringify(asked));
  await page.keyboard.press('Tab');
  const one = await active(page);
  await page.keyboard.press('Tab');
  check('consequence: Tab stays between its two buttons', one === 'Cancel' && (await active(page)) === 'Detach', `${one} ${await active(page)}`);
  // It follows its control when the page scrolls, and does not close.
  const before = await confirm.boundingBox();
  // On the page, not on the popover: it is in a portal, outside what scrolls.
  const onPage = await live.locator('.datum-property-grid').boundingBox();
  await page.mouse.move(onPage.x + 10, onPage.y + 10);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(200);
  const after = await confirm.boundingBox();
  const moved = await wall.boundingBox();
  check('consequence: confirming follows its control on a scroll, and stays open', Math.abs((before.y - after.y) - 120) <= 2 && Math.abs(after.y - (moved.y + moved.height + 4)) <= 1, `${before.y} -> ${after.y}`);
  await page.keyboard.press('Escape');
  const cancelled = await live.evaluate((host) => host.querySelector('.wb-help-demo-panel > .datum-meta').textContent);
  check('consequence: Escape is Cancel, and focus returns to the trigger', cancelled.endsWith('cancelled') && await wall.evaluate((el) => el === document.activeElement), cancelled);

  // After a context menu command, at the point it was asked for.
  const board = live.locator('.wb-help-demo-board');
  const bb = await board.boundingBox();
  await page.mouse.click(bb.x + 40, bb.y + 10, { button: 'right' });
  await page.locator('.datum-popover').getByRole('menuitem', { name: 'Hide G3' }).click();
  await page.waitForTimeout(50);
  const point = await inform.evaluate((el) => ({ open: el.hasAttribute('data-open'), said: el.textContent, ...el.getBoundingClientRect().toJSON() }));
  check('consequence: after a context menu command it opens at the point it was asked for',
    point.open && point.said.includes('G3 is hidden') && Math.abs(point.left - (bb.x + 40)) <= 1 && Math.abs(point.top - (bb.y + 14)) <= 1, JSON.stringify(point));
  await page.context().close();
}

// --- Consequence popover inside its anchor's region (#53, decisions/0036 D15) ----------------------
/** The open, live confirming popover, its anchor's region, its buttons and focus, in client pixels. */
const regionGeometry = `(regionSelector) => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width }; };
  const pop = document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)');
  const region = document.querySelector(regionSelector);
  if (!pop || !region) return null;
  const buttons = [...pop.querySelectorAll('.datum-button')].map((b) => {
    const box = r(b);
    const hit = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
    return { label: b.textContent, inside: box.left >= r(pop).left && box.right <= r(pop).right && box.bottom <= r(pop).bottom && box.bottom <= innerHeight, reachable: !!hit && b.contains(hit) };
  });
  return { pop: r(pop), region: r(region), buttons, focus: document.activeElement?.textContent, vh: innerHeight };
}`;
{
  for (const settings of [{}, { density: 'touch', locale: 'ja' }]) {
    const tag = settings.density ? ' (touch, Japanese)' : '';
    const page = await open(hash({ page: 'components', ...settings }));
    for (const at of ['end', 'narrow', 'foot', 'short']) {
      const frame = page.locator(`[data-region-demo="${at}"]`);
      // In the middle of the window, so the window has room below and above: what bounds it is the region.
      await frame.evaluate((f) => f.scrollIntoView({ block: 'center' }));
      const drawn = await frame.evaluate((f) => f.querySelector('.wb-region-consequence').getBoundingClientRect().toJSON());
      const anchor = frame.locator('.wb-region-anchored :is(.datum-panel-actions, .datum-panel-footer) > .datum-button');
      await anchor.click();
      await page.waitForTimeout(100);
      const g = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
      const a = await anchor.boundingBox();
      const inside = g.pop.left >= g.region.left + 7.5 && g.pop.right <= g.region.right - 7.5;
      // Down, inside the region too (D16): 8px from its top and foot.
      const insideDown = g.pop.top >= g.region.top + 7.5 && g.pop.bottom <= g.region.bottom - 7.5;
      const gap = Math.round(g.pop.top - (a.y + a.height));
      const gapAbove = Math.round(a.y - g.pop.bottom);
      const same = Math.abs(g.pop.left - drawn.left) <= 1 && Math.abs(g.pop.top - drawn.top) <= 1 && Math.abs(g.pop.width - drawn.width) <= 1;
      // Room below in the window, which the rule before D16 would have used.
      const windowRoomBelow = g.vh - 12 - (a.y + a.height + 4) >= g.pop.bottom - g.pop.top;
      if (at === 'end') {
        check(`consequence region${tag}: at its region's end edge it moves back inside, 8px from the end, 4px under its control, where the specimen draws it`,
          inside && insideDown && Math.abs(g.region.right - 8 - g.pop.right) <= 1 && gap === 4 && same, JSON.stringify({ ...g, gap, drawn }));
      } else if (at === 'narrow') {
        check(`consequence region${tag}: in a 14rem region it is no wider than the region less 8px each side, and its buttons are inside it and reachable`,
          inside && insideDown && g.pop.width <= g.region.width - 16 + 0.5 && g.buttons.every((b) => b.inside && b.reachable) && same, JSON.stringify({ ...g, drawn }));
      } else if (at === 'foot') {
        check(`consequence region${tag}: its control in a bar at its region's foot, it goes above it, 4px clear, inside the region, though the window has room below, where the specimen draws it`,
          inside && insideDown && gapAbove === 4 && windowRoomBelow && g.buttons.every((b) => b.reachable) && same, JSON.stringify({ ...g, gapAbove, windowRoomBelow, drawn }));
      } else {
        check(`consequence region${tag}: in a region too short for it on either side, the window decides: below, 4px clear, across the region's foot, where the specimen draws it`,
          inside && gap === 4 && g.pop.bottom > g.region.bottom && g.pop.bottom <= g.vh - 12 + 0.5 && g.buttons.every((b) => b.reachable) && same, JSON.stringify({ ...g, gap, drawn }));
      }
      if (at === 'foot') {
        // Above, inside the region. The region shrinks under it, too short for it on either side of its
        // control, while the window has room on both: the window decides, and its step starts below, so it
        // does not keep the side the region chose and cross the region's top over what is above it.
        await page.evaluate(() => {
          const style = document.createElement('style');
          style.id = 'wb-check-shrink';
          style.textContent = '[data-region-demo="foot"] .wb-region-anchored .datum-panel-body { min-block-size: 0 !important; block-size: 0; padding-block: 0; overflow: hidden; }';
          document.head.append(style);
        });
        await page.waitForTimeout(200);
        const k = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
        const ka = await anchor.boundingBox();
        const height = k.pop.bottom - k.pop.top;
        const regionTooShort = ka.y - 4 - height < k.region.top + 8 && ka.y + ka.height + 4 + height > k.region.bottom - 8;
        const windowBoth = ka.y - 4 - height >= 12 && ka.y + ka.height + 4 + height <= k.vh - 12;
        check(`consequence region${tag}: above inside its region, which then shrinks too short for it on either side while the window has room on both, the window decides from below: below, 4px clear, across the region's foot`,
          regionTooShort && windowBoth && Math.round(k.pop.top - (ka.y + ka.height)) === 4 && k.pop.bottom > k.region.bottom && k.focus === g.focus,
          JSON.stringify({ ...k, anchor: ka, regionTooShort, windowBoth }));
        await page.evaluate(() => document.getElementById('wb-check-shrink')?.remove());
        await page.waitForTimeout(200);
        const kb = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
        const kba = await anchor.boundingBox();
        check(`consequence region${tag}: the region tall enough again, it is above its control inside the region again, 4px clear`,
          Math.round(kba.y - kb.pop.bottom) === 4 && kb.pop.top >= kb.region.top + 7.5 && kb.pop.bottom <= kb.region.bottom - 7.5, JSON.stringify({ ...kb, anchor: kba.y }));
        // It follows its control through a scroll, still above it inside the region; scrolled so that the
        // region's part in view is too short above the control, the window decides, below.
        const panel = await frame.locator('.wb-region-anchored').boundingBox();
        const body = await frame.locator('.wb-region-anchored .datum-panel-body').boundingBox();
        await page.mouse.move(body.x + 10, body.y + 10);
        await page.mouse.wheel(0, 40);
        await page.waitForTimeout(200);
        const s1 = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
        const a1 = await anchor.boundingBox();
        check(`consequence region${tag}: scrolled, it stays open, above its control, 4px clear, inside the region`,
          !!s1 && Math.round(a1.y - s1.pop.bottom) === 4 && s1.pop.top >= Math.max(12, s1.region.top + 8) - 0.5, JSON.stringify({ ...s1, anchor: a1.y }));
        // Scroll until the control is just under the window's top: the region's part in view is short.
        await page.mouse.wheel(0, Math.round(a1.y - 40));
        await page.waitForTimeout(200);
        const s2 = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
        const a2 = await anchor.boundingBox();
        check(`consequence region${tag}: scrolled until the region's part in view is too short above its control, the window decides: below, 4px clear, across the region's foot`,
          !!s2 && Math.round(s2.pop.top - (a2.y + a2.height)) === 4 && s2.pop.bottom > s2.region.bottom && s2.focus === g.focus, JSON.stringify({ ...s2, anchor: a2.y, panel: panel.y }));
        await frame.evaluate((f) => f.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(100);
      }
      // Focus and keys are unchanged: on the action, Tab between the two, Escape is Cancel and returns focus.
      const start = g.focus;
      await page.keyboard.press('Tab');
      const one = await active(page);
      await page.keyboard.press('Tab');
      const two = await active(page);
      await page.keyboard.press('Escape');
      const back = await anchor.evaluate((el) => el === document.activeElement);
      const open = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'));
      const said = await frame.locator('[role="status"]').textContent();
      check(`consequence region${tag} (${at}): it starts on its action, Tab stays between the two, Escape is Cancel and focus returns`,
        start === two && one !== two && back && !open && said.length > 0, JSON.stringify({ start, one, two, back, open, said }));
    }
    await page.context().close();
  }

  // The composition: Cancel review at the end of the diagram's bar asks inside the diagram, not over Details.
  for (const width of [1600, 1024]) {
    const page = await open(hash({ page: 'compositions' }), { viewport: { width, height: 1000 } });
    const ws = page.locator('.wb-diagram-workspace');
    await ws.scrollIntoViewIfNeeded();
    const cancel = ws.locator('.wb-diagram-bar-end .datum-button');
    await cancel.click();
    await page.waitForTimeout(100);
    const g = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
    const details = await ws.locator('.datum-workspace-dock[data-dock="end"]').boundingBox();
    const a = await cancel.boundingBox();
    const problems = await ws.locator('.datum-workspace-dock[data-dock="bottom"]').boundingBox();
    check(`consequence region: in the Diagram workspace at ${width}px, Cancel review asks inside the diagram, 8px from its end, clear of Details and of Problems below`,
      g && g.pop.left >= g.region.left + 7.5 && Math.abs(g.region.right - 8 - g.pop.right) <= 1 && g.pop.right < details.x && Math.round(g.pop.top - (a.y + a.height)) === 4
        && g.pop.bottom <= g.region.bottom - 7.5 && g.pop.bottom < problems.y && g.focus === 'Cancel review',
      JSON.stringify({ ...g, details: details.x, problems: problems.y }));
    // It follows its control through a resize, still inside.
    await page.setViewportSize({ width: width - 200, height: 1000 });
    await page.waitForTimeout(200);
    const after = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
    const moved = await cancel.boundingBox();
    check(`consequence region: at ${width - 200}px after a resize it stays open, under its control and inside the diagram`,
      after && after.pop.right <= after.region.right - 7.5 && after.pop.left >= after.region.left + 7.5 && Math.abs(after.pop.top - (moved.y + moved.height + 4)) <= 1,
      JSON.stringify(after));
    await page.keyboard.press('Enter');
    const done = await page.evaluate(() => ({ open: !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]'), said: document.querySelector('.wb-diagram-workspace .datum-statusbar')?.textContent ?? '' }));
    check('consequence region: Enter answers it, focus returns to Cancel review, and the status bar says nothing is behind it',
      !done.open && done.said.includes('Cancel review') && await cancel.evaluate((el) => el === document.activeElement), JSON.stringify(done));
    await page.context().close();
  }

  // Down (D16), in the Diagram workspace: with Problems at its largest, the diagram is at its shortest and
  // the question still fits under Cancel review inside it. Then, with the window made so short that little
  // of the diagram is in it under the bar, it follows its control and the window decides: above, across the
  // diagram's top.
  {
    const page = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
    const ws = page.locator('.wb-diagram-workspace');
    await ws.locator('[role="separator"][data-dock="bottom"]').focus();
    await page.keyboard.press('End');
    const cancel = ws.locator('.wb-diagram-bar-end .datum-button');
    await cancel.click();
    await page.waitForTimeout(100);
    const g = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
    const problems = await ws.locator('.datum-workspace-dock[data-dock="bottom"]').boundingBox();
    const a = await cancel.boundingBox();
    check('consequence region: with Problems at its largest, Cancel review still asks under its control inside the diagram, clear of Problems',
      g && Math.round(g.pop.top - (a.y + a.height)) === 4 && g.pop.bottom <= g.region.bottom - 7.5 && g.pop.bottom < problems.y, JSON.stringify({ ...g, problems: problems.y }));
    // Asked again with the workspace lower in the window, then the window shortened under it.
    await page.keyboard.press('Escape');
    // The workspace 260px down the window, whatever scrolls the page.
    await ws.evaluate((w) => {
      w.scrollIntoView({ block: 'start' });
      let n = w.parentElement;
      while (n && !(n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement;
      (n ?? document.scrollingElement).scrollTop -= 260 - w.getBoundingClientRect().top;
    });
    await page.waitForTimeout(100);
    const wsTop = (await ws.boundingBox()).y;
    check('consequence region: set-up, the Diagram workspace is 260px down the window, with room above it for the question',
      Math.abs(wsTop - 260) <= 1, `${wsTop}`);
    await cancel.evaluate((el) => el.click());
    await page.waitForTimeout(150);
    const low = await cancel.boundingBox();
    await page.setViewportSize({ width: 1600, height: Math.round(low.y + low.height + 60) });
    await page.waitForTimeout(250);
    const s = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
    const moved = await cancel.boundingBox();
    check("consequence region: in a window too short for it under Cancel review, it stays open, and the window decides: above, 4px clear, across the diagram's top",
      !!s && Math.round(moved.y - s.pop.bottom) === 4 && s.pop.top < s.region.top && s.pop.top >= 12 - 0.5 && s.focus === 'Cancel review',
      JSON.stringify({ ...s, anchor: moved.y, before: low.y }));
    await page.keyboard.press('Escape');
    await page.context().close();
  }
}

// --- In the Studio: a toggletip on each start position label, and an Undo for a dropped selection ---
{
  const page = await open(studio);
  const s = page.getByRole('button', { name: 'More information: s along road', exact: true }).first();
  await s.scrollIntoViewIfNeeded();
  const hit = await s.evaluate((el) => {
    const row = el.closest('.datum-property-row');
    const field = row.querySelector('input, .datum-quantity-value').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return !document.elementFromPoint(field.left + 1, r.top + r.height / 2)?.closest('.datum-toggletip');
  });
  check('studio: the start position marks stop short of their values', hit);
  await s.click();
  check('studio: s says what it is measured from', (await s.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')).textContent)).includes('road_0412'));
  await page.keyboard.press('Escape');
  const toggle = page.getByRole('checkbox', { name: 'Show hidden entities' });
  await toggle.click();
  await page.getByRole('treeitem', { name: /^Parked car/ }).click();
  await toggle.click();
  await page.waitForTimeout(50);
  const said = await page.evaluate(() => document.querySelector('.datum-consequence[data-open]')?.textContent ?? '');
  check('studio: unticking drops a hidden selection, and says so beside the checkbox', said.includes('Parked car') && said.includes('Undo'), said);
  await page.keyboard.press('F6');
  await page.keyboard.press('Enter');
  const back = await page.getByRole('treeitem', { name: /^Parked car/ }).getAttribute('aria-selected');
  check('studio: Undo shows hidden entities again, and selects it again', back === 'true' && await toggle.isChecked(), back);
  const undoneSaid = await page.evaluate(() => document.querySelector('[data-announce="notice"]').textContent);
  check("studio: the view's Undo is said in the project's polite region", undoneSaid.startsWith('Undone.'), undoneSaid);
  await page.context().close();
  // With ego selected, as at the start, its observed values show.
  const fresh = await open(studio);
  const marks = await fresh.evaluate(() => ['s along road', 't lateral', 'Heading'].map((n) => document.querySelectorAll(`[aria-label="More information: ${n}"]`).length));
  check('studio: the observed s, t and heading have the same marks as the start position', marks.every((n) => n === 2), marks.join());
  await fresh.context().close();
}

// --- Toggletip and consequence: the design review and the accessibility audit, kept fixed ---------
/** The glyph and the chip, from the mark's pseudo-elements, and its hit area, in client pixels. */
const markGeometry = `(mark) => {
  const b = mark.getBoundingClientRect();
  const part = (pseudo) => {
    const cs = getComputedStyle(mark, pseudo);
    const w = parseFloat(cs.width);
    const x = b.left + parseFloat(cs.left);
    const y = b.top + b.height / 2 - w / 2;
    return { left: x, right: x + w, top: y, bottom: y + w };
  };
  return { hit: { left: b.left, right: b.right, top: b.top, bottom: b.bottom }, glyph: part('::after'), chip: part('::before') };
}`;
{
  // D1: a checkbox's mark is 8px after the text at every density, its hit area starts at the text's end,
  // and nothing wraps for it.
  for (const density of ['compact', 'comfortable', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const cb = await page.evaluate((geometry) => {
      const measure = eval(geometry);
      const group = document.querySelector('[data-help-demo="live"] .datum-checkbox-group');
      const mark = group.querySelector('.datum-toggletip');
      const text = group.querySelector('.datum-checkbox span:last-child, .datum-checkbox > span').getBoundingClientRect();
      const g = measure(mark);
      const y = g.glyph.top + 8;
      return { gap: Math.round((g.glyph.left - text.right) * 10) / 10, onLabel: !!document.elementFromPoint(text.right - 1, y)?.closest('.datum-toggletip'), hitStart: Math.round((g.hit.left - text.right) * 10) / 10 };
    }, markGeometry);
    check(`toggletip: at ${density} a checkbox's mark is 8px after its text, and its hit area starts there`, Math.abs(cb.gap - 8) <= 0.5 && !cb.onLabel && cb.hitStart >= -0.5, JSON.stringify(cb));

    // D3: a field's mark keeps off its label and its input, chip and ring included.
    const field = await page.evaluate((geometry) => {
      const measure = eval(geometry);
      const row = document.querySelector('[data-help-demo="live"] .datum-field-label-row');
      const mark = row.querySelector('.datum-toggletip');
      const label = row.querySelector('label').getBoundingClientRect();
      const input = row.parentElement.querySelector('input').getBoundingClientRect();
      const g = measure(mark);
      const ring = parseFloat(getComputedStyle(mark, '::before').outlineOffset) + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--datum-focus-width') || '2');
      return { hitToInput: Math.round((input.top - g.hit.bottom) * 10) / 10, chipToInput: Math.round((input.top - g.chip.bottom) * 10) / 10, ringToInput: Math.round((input.top - g.chip.bottom - Math.max(ring, 0)) * 10) / 10,
        offLabel: g.hit.left >= label.right - 0.5, inputTop: !document.elementFromPoint((g.hit.left + g.hit.right) / 2, input.top + 0.5)?.closest('.datum-toggletip') };
    }, markGeometry);
    check(`toggletip: at ${density} a field's mark keeps off its label and its input, chip and ring included`,
      field.hitToInput >= 0 && field.chipToInput > 0 && field.ringToInput > 0 && field.offLabel && field.inputTop, JSON.stringify(field));
    await page.context().close();
  }

  // D1, D2: in the Studio, the checkbox's label stays on one line, and a stacked row's marks keep off
  // the field under them.
  for (const [width, density, locale] of [[1600, 'touch', 'en'], [1600, 'touch', 'ja'], [1024, 'touch', 'ja'], [720, 'touch', 'en'], [720, 'touch', 'ja'], [320, 'touch', 'en'], [320, 'touch', 'ja'], [320, 'compact', 'en'], [320, 'comfortable', 'en']]) {
    const page = await open(hash({ density, locale }), { viewport: { width, height: 900 } });
    const st = await page.evaluate((geometry) => {
      const measure = eval(geometry);
      const group = document.querySelector('.datum-checkbox-group');
      const text = group?.querySelector('.datum-checkbox > span:last-child')?.getBoundingClientRect();
      const lh = group ? parseFloat(getComputedStyle(group).lineHeight) || 20 : 0;
      const rows = [...document.querySelectorAll('.datum-property-row .datum-toggletip')].map((mark) => {
        const row = mark.closest('.datum-property-row');
        const field = row.querySelector('dd').getBoundingClientRect();
        const g = measure(mark);
        const stacked = field.top >= g.glyph.bottom;
        if (!stacked) return { stacked, ok: g.hit.right <= field.left + 0.5 };
        return { stacked, ok: g.hit.bottom <= field.top + 0.5 && g.chip.bottom < field.top
          && !document.elementFromPoint((g.glyph.left + g.glyph.right) / 2, field.top + 1)?.closest('.datum-toggletip') };
      });
      return { checkboxLine: text ? text.height <= lh * 1.5 : null, rows };
    }, markGeometry);
    // Below the wide tier the outliner, and its checkbox, is behind its rail.
    check(`studio at ${width}px, ${density}, ${locale}: the checkbox's label stays on one line, and no mark reaches its field`,
      (width < 1600 ? st.checkboxLine !== false : st.checkboxLine === true) && st.rows.length >= 3 && st.rows.every((r) => r.ok), JSON.stringify(st));
    await page.context().close();
  }

  const page = await open(hash({ page: 'components' }));
  const live = page.locator('[data-help-demo="live"]');
  await live.scrollIntoViewIfNeeded();

  // D8: a scroll the opening click caused does not close what it opened; the next one does.
  const snap = live.getByRole('button', { name: 'More information: Snap to grid' });
  const scrolled = await snap.evaluate(async (mark) => {
    let scroller = mark.parentElement;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    scroller ??= document.scrollingElement;
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    mark.click();
    // As focus() scrolling the page into view does: in the frame after the click.
    scroller.scrollBy(0, 1);
    await frame();
    await frame();
    await frame();
    const kept = mark.getAttribute('aria-expanded');
    scroller.scrollBy(0, -1);
    await frame();
    await frame();
    return { kept, after: mark.getAttribute('aria-expanded') };
  });
  check('toggletip: a scroll its opening caused leaves it open; the next scroll closes it', scrolled.kept === 'true' && scrolled.after === 'false', JSON.stringify(scrolled));

  // A2, A7: Tab from Undo goes back to the checkbox and closes; Undo is said.
  const cbx = live.getByRole('checkbox', { name: 'Show hidden nodes' });
  const inform = page.locator('.datum-consequence[data-mode="inform"]:not(.wb-static-consequence)');
  for (const key of ['Tab', 'Shift+Tab']) {
    await cbx.click();
    await page.keyboard.press('F6');
    await page.keyboard.press(key);
    const left = { focus: await cbx.evaluate((el) => el === document.activeElement), open: await inform.evaluate((el) => el.hasAttribute('data-open')) };
    check(`consequence: ${key} from Undo goes back to the checkbox, and closes it`, left.focus && !left.open, JSON.stringify(left));
    await cbx.click();
  }
  await cbx.click();
  await page.keyboard.press('F6');
  await page.keyboard.press('Enter');
  const said = await live.evaluate((host) => host.querySelector('.wb-help-demo-panel > .datum-meta [role="status"]')?.textContent ?? null);
  check('consequence: Undo is said in a polite region', said?.endsWith('undone'), said);

  // D6: an item without help keeps the help column, so shortcuts end in one place.
  const wall = live.getByRole('button', { name: 'Wall 3' });
  await wall.click();
  const column = await page.evaluate(() => {
    const menu = document.querySelector('.datum-popover:not(.wb-static-overlay) .datum-menu');
    const rename = [...menu.querySelectorAll('.datum-menu-item')].find((i) => i.textContent.includes('Rename'));
    const detach = [...menu.querySelectorAll('.datum-menu-item')].find((i) => i.querySelector('.datum-menu-item-help'));
    const shortcutEnd = rename.querySelector('.datum-menu-shortcut').getBoundingClientRect().right;
    const markStart = detach.querySelector('.datum-menu-item-help').getBoundingClientRect().left;
    return { shortcutEnd, markStart, gap: Math.round((markStart - shortcutEnd) * 10) / 10 };
  });
  check("menu: with help on one item, the others keep its column, so shortcuts end in one place", Math.abs(column.gap - 8) <= 0.5, JSON.stringify(column));

  // A5: a click outside that comes without a press is Cancel, so a dialog never opens over a question.
  await page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' }).click();
  await page.getByRole('dialog', { name: /Detach Wall 3 from its template/ }).waitFor();
  await page.waitForTimeout(100);
  // Where focus is at each frame from the click, until it has been in the dialog for 700ms (past React
  // Aria's own refocus at 500ms) or 2s have gone without it getting there. That refocus blurs the dialog
  // and focuses it again a frame later, for VoiceOver, so focus may be on the body for one frame: the
  // longest stretch on the body after focus first went in is what counts, not whether it was ever there.
  const watched = live.getByRole('button', { name: /Export settings/ }).evaluate((el) => new Promise((done) => {
    el.click();
    const start = performance.now();
    let entered = null;
    let bodySince = null;
    let bodyLongest = 0;
    const tick = () => {
      const now = performance.now() - start;
      const active = document.activeElement;
      const inModal = !!active?.closest('.datum-dialog-scrim [role="dialog"]');
      if (inModal && entered === null) entered = Math.round(now);
      if (entered !== null && active === document.body) {
        bodySince ??= now;
        bodyLongest = Math.max(bodyLongest, Math.round(now - bodySince));
      } else bodySince = null;
      if ((entered !== null && now - entered > 700) || (entered === null && now > 2000)) {
        done({ entered, bodyLongest, endsOn: active === document.body ? 'body' : inModal ? 'dialog' : active?.tagName ?? null });
      } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => ({
    question: !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'),
    said: document.querySelector('[data-help-demo="live"] .wb-help-demo-panel > .datum-meta').textContent,
  }));
  check('consequence: a click outside without a press is Cancel', !after.question && after.said.endsWith('cancelled'), JSON.stringify(after));
  // #94: the modal that click opened takes focus, which is never left on the page's body behind it, and
  // Escape, pressed once focus is in it, closes it.
  const focusIn = await watched;
  check('consequence: the dialog a click without a press opened, as it cancelled a question, takes focus (#94)',
    focusIn.entered !== null && focusIn.endsOn === 'dialog', JSON.stringify(focusIn));
  check("consequence: while that dialog is open, focus is never left on the page's body, beyond React Aria's one-frame refocus (#94)",
    focusIn.entered !== null && focusIn.bodyLongest < 100, JSON.stringify(focusIn));
  const exportDialog = page.getByRole('dialog', { name: 'Export settings', exact: true });
  await page.waitForFunction(() => !!document.activeElement?.closest('.datum-dialog-scrim [role="dialog"]'), null, { timeout: 2000, polling: 'raf' }).catch(() => {});
  await page.keyboard.press('Escape');
  const closed = await exportDialog.waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false);
  check('consequence: Escape then closes that dialog (#94)', closed);
  // And focus moving out.
  await wall.click();
  await page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' }).click();
  await page.getByRole('dialog', { name: /Detach Wall 3 from its template/ }).waitFor();
  await page.waitForTimeout(100);
  await cbx.evaluate((el) => el.focus());
  await page.waitForTimeout(50);
  const out = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'));
  check('consequence: focus moving out of a question is Cancel', !out);
  // #94: an informing popover left open by a click without a press that opened a modal over its control
  // lets one Escape, pressed in the modal, close both.
  if (!(await cbx.isChecked())) await cbx.click();
  await cbx.click();
  await page.waitForTimeout(100);
  const informed = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="inform"][data-open]:not(.wb-static-consequence)'));
  check('consequence: set-up, unticking Show hidden nodes opens the informing popover', informed);
  await live.getByRole('button', { name: /Export settings/ }).evaluate((el) => el.click());
  const stillInformed = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="inform"][data-open]:not(.wb-static-consequence)'));
  const inModal = await page.waitForFunction(() => !!document.activeElement?.closest('.datum-dialog-scrim [role="dialog"]'), null, { timeout: 2000, polling: 'raf' }).then(() => true, () => false);
  await page.keyboard.press('Escape');
  const both = await page.getByRole('dialog', { name: 'Export settings', exact: true }).waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false);
  const informing = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="inform"][data-open]:not(.wb-static-consequence)'));
  check('consequence: under a modal opened over its control, one Escape closes an informing popover and the modal (#94)', informed && stillInformed && inModal && both && !informing,
    JSON.stringify({ informed, stillInformed, inModal, closed: both, informing }));
  await page.context().close();

  // A3: at 320px neither side of the menu has room for its help: it goes under (or over) the menu,
  // never across it.
  const narrow = await open(hash({ page: 'components' }), { viewport: { width: 320, height: 700 } });
  const nlive = narrow.locator('[data-help-demo="live"]');
  await nlive.scrollIntoViewIfNeeded();
  await nlive.getByRole('button', { name: 'Wall 3' }).focus();
  await narrow.keyboard.press('Enter');
  for (let i = 0; i < 3 && !(await narrow.evaluate(() => document.activeElement?.textContent?.includes('Detach'))); i++) await narrow.keyboard.press('ArrowDown');
  await narrow.waitForTimeout(600);
  const clear = await narrow.evaluate(() => {
    const menu = document.querySelector('.datum-popover:not(.wb-static-overlay)').getBoundingClientRect();
    const tip = [...document.querySelectorAll('.datum-tooltip')].find((t) => t.textContent.includes('template'));
    if (!tip) return { tip: null };
    const t = tip.getBoundingClientRect();
    const overlaps = t.left < menu.right && t.right > menu.left && t.top < menu.bottom && t.bottom > menu.top;
    return { tip: true, overlaps, inside: t.left >= 0 && t.right <= innerWidth, side: t.top >= menu.bottom ? 'below' : t.bottom <= menu.top ? 'above' : 'beside' };
  });
  check('menu: at 320px an item\'s help goes under or over the menu, never across it', clear.tip && !clear.overlaps && clear.inside, JSON.stringify(clear));
  await narrow.context().close();
}

// --- Status-bar button, its progress, and the message slot (decisions/0037) ----------
{
  const page = await open(hash({ page: 'components', theme: 'light' }));
  const live = page.locator('[data-statusbar-live]');
  await live.scrollIntoViewIfNeeded();
  const review = live.locator('.datum-statusbar-button').first();
  const next = live.locator('.datum-statusbar-button').nth(1);
  const more = live.getByRole('button', { name: 'Check one more' });
  const region = live.locator('.datum-statusbar-message [role="status"]');
  check('status message: its live region is in the page, empty, with no action, before anything is said',
    (await region.count()) === 1 && (await region.textContent()) === '' && (await live.getByRole('button', { name: 'Undo' }).count()) === 0);

  // 8, 9, 10, 11 and 12 of 12: one digit more at ten, and nothing moves.
  const measure = async () => ({ width: (await review.boundingBox()).width, next: (await next.boundingBox()).x, text: await review.locator('.datum-statusbar-button-count > :last-child').textContent() });
  const sizes = [await measure()];
  for (let i = 0; i < 4; i++) {
    await more.click();
    sizes.push(await measure());
  }
  const spreadOf = (values) => Math.max(...values) - Math.min(...values);
  check('status-bar button: its width and its neighbour are the same at every count',
    spreadOf(sizes.map((m) => m.width)) <= 0.01 && spreadOf(sizes.map((m) => m.next)) <= 0.01 && sizes[0].text === '8 of 12 checked' && sizes[4].text === '12 of 12 checked',
    JSON.stringify(sizes));
  check('status-bar button: the count is in its accessible name', (await live.getByRole('button', { name: 'Review R2 12 of 12 checked', exact: true }).count()) === 1);
  const inside = await review.evaluate((el) => ({
    roles: el.querySelectorAll('[role]').length,
    blocks: [...el.querySelectorAll('*')].filter((child) => child.tagName !== 'SPAN').length,
    track: el.querySelector('.datum-progress-track').getAttribute('aria-hidden'),
    trackWidth: el.querySelector('.datum-progress-track').getBoundingClientRect().width,
    rail: getComputedStyle(el.querySelector('.datum-progress-track')).backgroundImage.includes('gradient'),
    height: el.getBoundingClientRect().height,
  }));
  check('status-bar button: only spans inside it, no role, a 48px track hidden from assistive technology, on a rail',
    inside.roles === 0 && inside.blocks === 0 && inside.track === 'true' && inside.trackWidth === 48 && inside.rail && inside.height === 24, JSON.stringify(inside));

  // At rest the line is under the label only, in the control-boundary colour; hover gives it the text's.
  const look = () => review.evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--datum-line-control)';
    el.parentElement.append(probe);
    const control = getComputedStyle(probe).color;
    probe.remove();
    const label = getComputedStyle(el.querySelector('.datum-statusbar-button-label'));
    const edge = getComputedStyle(el, '::after');
    return {
      control, line: label.textDecorationLine, colour: label.textDecorationColor, text: label.color,
      count: getComputedStyle(el.querySelector('.datum-statusbar-button-count')).textDecorationLine,
      edge: edge.content === 'none' ? null : { width: edge.borderBottomWidth, bottom: edge.bottom, shadow: edge.boxShadow },
      expanded: el.getAttribute('aria-expanded'), focused: document.activeElement === el,
    };
  });
  await page.mouse.move(0, 0);
  const rest = await look();
  check('status-bar button: at rest a line in the control-boundary colour is under the label only, and there is no edge',
    rest.line === 'underline' && rest.colour === rest.control && rest.count === 'none' && rest.edge === null && rest.expanded === 'false', JSON.stringify(rest));
  await review.hover();
  const hovered = await look();
  check('status-bar button: hover does not rest on its surface, the line takes the text colour', hovered.colour === hovered.text && hovered.colour !== hovered.control, JSON.stringify(hovered));
  await page.mouse.move(0, 0);

  // Open by keyboard: expanded, the edge in place of the line, inside the ring while focus is on it.
  await more.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const reached = await look();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const dialog = page.getByRole('dialog', { name: 'Review R2' });
  check('status-bar button: Tab reaches it and Enter opens its popover', reached.focused && (await dialog.count()) === 1, JSON.stringify(reached));
  // Focus is in the popover now, so the edge is on the block end.
  const opened = await look();
  check('status-bar button: open is expanded, with a 1px border on the block end in place of the line',
    opened.expanded === 'true' && opened.line === 'none' && opened.edge?.width === '1px' && opened.edge.bottom === '0px' && opened.edge.shadow === 'none', JSON.stringify(opened));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const closed = await look();
  check('status-bar button: Escape closes it and returns focus', closed.expanded === 'false' && closed.focused && closed.line === 'underline', JSON.stringify(closed));
  await page.context().close();

  // Open and focused, as a button that opens a panel is: the edge moves in, to show inside the ring.
  const comp = await open(hash({ page: 'compositions', theme: 'light' }));
  const problems = comp.locator('.wb-diagram-workspace .datum-statusbar-button').first();
  await problems.scrollIntoViewIfNeeded();
  await problems.focus();
  await comp.keyboard.press('Shift');
  const both = await problems.evaluate((el) => ({ expanded: el.getAttribute('aria-expanded'), ring: getComputedStyle(el).outlineWidth, bottom: getComputedStyle(el, '::after').bottom, visible: el.matches(':focus-visible') }));
  check('status-bar button: open and focused keeps its edge, 2px in, inside the ring', both.expanded === 'true' && both.visible && both.ring === '2px' && both.bottom === '2px', JSON.stringify(both));
  // It closes its panel and says so, with Undo; Undo puts the panel back and focus goes to the message.
  await comp.keyboard.press('Enter');
  await comp.waitForTimeout(300);
  const bar = comp.locator('.wb-diagram-workspace .datum-statusbar');
  const said = await bar.locator('[role="status"]').textContent();
  const undo = bar.getByRole('button', { name: 'Undo' });
  const placed = await bar.evaluate((el) => {
    const status = el.querySelector('[role="status"]');
    const action = el.querySelector('.datum-statusbar-message > .datum-statusbar-button');
    return { outside: !!action && !status.contains(action), expanded: el.querySelector('.datum-statusbar-button').getAttribute('aria-expanded') };
  });
  check('status message: the bar says what its button did, and offers Undo outside the live region',
    said === 'Hid Problems' && (await undo.count()) === 1 && placed.outside && placed.expanded === 'false', `${said} ${JSON.stringify(placed)}`);
  await undo.focus();
  await comp.keyboard.press('Enter');
  await comp.waitForTimeout(300);
  const after = await bar.evaluate((el) => ({
    said: el.querySelector('[role="status"]').textContent, undo: !!el.querySelector('.datum-statusbar-message > .datum-statusbar-button'),
    focus: document.activeElement === el.querySelector('[role="status"]'), expanded: el.querySelector('.datum-statusbar-button').getAttribute('aria-expanded'),
  }));
  check('status message: Undo is replaced by the next message, and focus moves to it, not to the body',
    after.said === 'Undone' && !after.undo && after.focus && after.expanded === 'true', JSON.stringify(after));
  await comp.context().close();

  // A long message is never cut: it takes a row and wraps. Its action is whole and inside the bar.
  // The same at touch density, where a row is still 24px.
  const touch = await open(hash({ page: 'components', theme: 'dark', density: 'touch' }), { viewport: { width: 1024, height: 900 } });
  const rows = (page) => page.evaluate(() => {
    const read = (bar) => {
      const text = bar.querySelector('.datum-statusbar-message-text');
      const action = bar.querySelector('.datum-statusbar-message > .datum-statusbar-button');
      const b = bar.getBoundingClientRect();
      const a = action.getBoundingClientRect();
      return {
        height: b.height, lines: text.getBoundingClientRect().height / 24, cut: text.scrollWidth > text.clientWidth || getComputedStyle(text).textOverflow === 'ellipsis',
        whole: action.scrollWidth <= action.clientWidth && a.height === 24, inside: [...bar.children].every((c) => c.getBoundingClientRect().right <= b.right + 0.5 && c.getBoundingClientRect().left >= b.left - 0.5),
        items: [...new Set([...bar.children].map((c) => c.getBoundingClientRect().height % 24))],
      };
    };
    return {
      long: read(document.querySelector('[data-statusbar-long]')), narrow: read(document.querySelector('[data-statusbar-narrow] .datum-statusbar')),
      heights: [...new Set([...document.querySelectorAll('.datum-statusbar-button')].map((b) => b.getBoundingClientRect().height))],
    };
  });
  const cut = await rows(touch);
  check('status message: a long message wraps and is not cut, and its action is whole, inside the bar', !cut.long.cut && cut.long.lines > 1 && cut.long.whole && cut.long.inside, JSON.stringify(cut.long));
  check('status bar: wrapped, every item and the bar are multiples of 24px, with nothing outside it',
    cut.narrow.height > 24 && cut.narrow.height % 24 === 0 && cut.narrow.items.join() === '0' && cut.narrow.inside && !cut.narrow.cut && cut.narrow.whole
    && cut.long.height % 24 === 0 && cut.long.items.join() === '0', JSON.stringify(cut));
  check('status-bar button: 24px at touch density too', cut.heights.length === 1 && cut.heights[0] === 24, JSON.stringify(cut.heights));

  // The reserved value: "9 of 12 checked" and "10 of 12 checked" end their tracks at the same place.
  const ends = await touch.evaluate(() => [...document.querySelectorAll('[data-inline-progress] .datum-progress')]
    .filter((el) => el.querySelector('.datum-progress-value-sizer')?.textContent === '12 of 12 checked')
    .map((el) => ({ track: el.querySelector('.datum-progress-track').getBoundingClientRect().right - el.getBoundingClientRect().left, width: el.querySelector('.datum-progress-value').getBoundingClientRect().width })));
  check('inline progress: a reserved value has one width at 9 and at 10, and the track ends in one place',
    ends.length === 2 && Math.abs(ends[0].track - ends[1].track) <= 0.01 && Math.abs(ends[0].width - ends[1].width) <= 0.01, JSON.stringify(ends));
  // Unavailable: announced, in the Tab order when the page leaves it there, and its rail is the decorative line.
  const off = await touch.evaluate(() => {
    const button = [...document.querySelectorAll('[data-statusbar-matrix] .datum-statusbar-button[aria-disabled="true"]')].find((b) => b.querySelector('.datum-progress-track'));
    const probe = document.createElement('span');
    probe.style.color = 'var(--datum-line-divider)';
    button.parentElement.append(probe);
    const divider = getComputedStyle(probe).color;
    probe.remove();
    return { rail: getComputedStyle(button.querySelector('.datum-progress-track')).backgroundImage.includes(divider), disabled: button.disabled, divider };
  });
  check('status-bar button: unavailable keeps it enabled for focus, and its rail is the decorative line', off.rail && off.disabled === false, JSON.stringify(off));
  await touch.context().close();

  // At 320px (1280 at 400%) the bars reflow: nothing is cut and nothing is wider than its bar.
  const small = await open(hash({ page: 'components', theme: 'light' }), { viewport: { width: 320, height: 700 } });
  const reflow = await rows(small);
  check('status bar: at 320px a long message wraps on its own row, whole, in 24px rows',
    !reflow.long.cut && reflow.long.whole && reflow.long.inside && reflow.long.height % 24 === 0 && !reflow.narrow.cut && reflow.narrow.inside && reflow.narrow.height % 24 === 0, JSON.stringify(reflow));
  await small.context().close();
}

// --- Unavailable controls that say why (decisions/0038) -------------------------------------
{
  /** How Chromium's accessibility tree has an element: role, name, description, and whether it is left out. */
  const axOf = async (page, selector) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    if (!nodeId) return { missing: true };
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    const node = nodes[0];
    const prop = (name) => node?.properties?.find((p) => p.name === name)?.value?.value;
    return { role: node?.role?.value, name: node?.name?.value, description: node?.description?.value, disabled: prop('disabled'), ignored: !!node?.ignored };
  };
  const page = await open(hash({ page: 'components' }));
  const demo = page.locator('[data-reason-demo=""]');
  await demo.scrollIntoViewIfNeeded();
  const run = demo.getByRole('button', { name: 'Run on device' });
  const tipOf = () => page.evaluate(() => {
    const tip = document.querySelector('.datum-tooltip[data-reason]');
    return tip ? { text: tip.textContent, hidden: tip.getAttribute('aria-hidden'), ...tip.getBoundingClientRect().toJSON() } : null;
  });
  /** The polite region a press fills: the element after the control's description. */
  const saidBy = (control) => control.evaluate((el) => document.getElementById(el.getAttribute('aria-describedby').split(' ').pop()).nextElementSibling.textContent);
  const inRegion = (control) => control.evaluate((el) => document.getElementById(el.getAttribute('aria-describedby').split(' ').pop()).nextElementSibling.getAttribute('role'));

  await run.evaluate((el) => el.setAttribute('data-ax', 'run'));
  const ax = await axOf(page, '[data-ax="run"]');
  check('reason: in the accessibility tree the button is disabled, named by its label and described by its reason',
    ax.role === 'button' && ax.name === 'Run on device' && ax.description === 'Connect a runtime first' && ax.disabled === true, JSON.stringify(ax));
  check('reason: its polite region is in the page, empty, before any press', (await inRegion(run)) === 'status' && (await saidBy(run)) === '');

  // Hover: after 300 ms, not before; it stays on the text, and closes 200 ms after the pointer leaves both.
  const rb = await run.boundingBox();
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2, { steps: 3 });
  await page.waitForTimeout(180);
  const early = await tipOf();
  await page.waitForTimeout(250);
  const late = await tipOf();
  check('reason: hover opens it after 300 ms, not before', early === null && late?.text === 'Connect a runtime first', `${JSON.stringify(early)} ${late?.text}`);
  check('reason: centred under the button, 4px clear, hidden from assistive technology',
    late && Math.abs(late.top - (rb.y + rb.height) - 4) <= 0.5 && Math.abs((late.left + late.width / 2) - (rb.x + rb.width / 2)) <= 1 && late.hidden === 'true', JSON.stringify(late));
  check('reason: hover says nothing in the polite region', (await saidBy(run)) === '');
  await page.mouse.move(late.left + late.width / 2, late.top + late.height / 2, { steps: 4 });
  await page.waitForTimeout(500);
  check('reason: it stays while the pointer is on its text', (await tipOf()) !== null);
  await page.mouse.move(late.left + late.width / 2, late.top + 200, { steps: 4 });
  await page.waitForTimeout(120);
  const leaving = (await tipOf()) !== null;
  await page.waitForTimeout(250);
  check('reason: it closes 200 ms after the pointer leaves both', leaving && (await tipOf()) === null);

  // Keyboard focus opens it; Enter pins it and says it; nothing else happens.
  const snap = demo.getByRole('checkbox', { name: 'Snap to grid' });
  const layers = demo.getByRole('checkbox', { name: 'All layers' });
  await layers.focus();
  await page.keyboard.press('Tab');
  const focused = await tipOf();
  check('reason: keyboard focus opens it, and arriving says nothing in the region',
    await run.evaluate((el) => el === document.activeElement && el.matches(':focus-visible')) && focused?.text === 'Connect a runtime first' && (await saidBy(run)) === '', JSON.stringify(focused));
  // 8px while the ring shows: the 2px ring at 2px, and 4px between it and the surface.
  const ring = await run.evaluate((el) => { const s = getComputedStyle(el); return parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset); });
  check('reason: with keyboard focus it is 8px clear, 4px from the focus ring of a free-standing button', ring === 4 && Math.abs(focused.top - (rb.y + rb.height + ring + 4)) <= 0.5, `${ring} ${focused.top - rb.y - rb.height}`);
  await page.keyboard.press('Enter');
  check('reason: Enter pins it and says it in the polite region', (await tipOf()) !== null && (await saidBy(run)) === 'Connect a runtime first', await saidBy(run));
  await page.keyboard.press('Space');
  check('reason: Space does the same, and focus stays on the button', (await saidBy(run)) === 'Connect a runtime first' && await run.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Escape');
  check('reason: Escape closes it, empties the region, and focus stays', (await tipOf()) === null && (await saidBy(run)) === '' && await run.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Enter');
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(100);
  check('reason: a wheel closes a pinned one', (await tipOf()) === null);
  await page.mouse.move(5, 5);
  await demo.scrollIntoViewIfNeeded();
  await run.click({ force: true });
  check('reason: a click pins it', (await tipOf())?.text === 'Connect a runtime first' && (await saidBy(run)) === 'Connect a runtime first');
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  check('reason: pinned, it stays when the pointer leaves', (await tipOf()) !== null);
  await page.locator('.wb-block h2', { hasText: 'Unavailable, with a reason' }).click();
  await page.waitForTimeout(50);
  check('reason: a press outside closes it', (await tipOf()) === null);

  // The checkbox: it keeps its state, its row is the target, and the reason sits under the row.
  const row = snap.locator('xpath=..');
  await row.locator('span').click({ force: true });
  let state = await snap.evaluate((el) => ({ checked: el.checked, focus: el === document.activeElement, disabled: el.disabled, aria: el.getAttribute('aria-disabled') }));
  const under = await tipOf();
  const rowBox = await row.boundingBox();
  check('checkbox: a click on its label is cancelled, says why, and moves focus to the box',
    state.checked && state.focus && !state.disabled && state.aria === 'true' && under?.text === 'Snapping needs a validated map' && (await saidBy(snap)) === 'Snapping needs a validated map', JSON.stringify(state));
  // The keyboard was used last, so the box shows its focus ring after the click: 8px, not 4px.
  const ringed = await snap.evaluate((el) => el.matches(':focus-visible'));
  check('checkbox: the reason is centred under the whole row, 4px clear and 8px while the box shows its focus ring, inside the window',
    Math.abs(under.top - (rowBox.y + rowBox.height) - (ringed ? 8 : 4)) <= 0.5 && under.left >= 0 && (Math.abs((under.left + under.width / 2) - (rowBox.x + rowBox.width / 2)) <= 1 || under.left <= 12.5), JSON.stringify({ under, rowBox }));
  await page.keyboard.press('Space');
  await snap.click({ force: true });
  state = await snap.evaluate((el) => ({ checked: el.checked }));
  check('checkbox: Space and a click on the box are cancelled too', state.checked);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await layers.click({ force: true });
  const mixed = await layers.evaluate((el) => ({ mixed: el.indeterminate, checked: el.checked, focus: el === document.activeElement }));
  check('checkbox: a mixed one stays mixed through Space and a click', mixed.mixed && !mixed.checked && mixed.focus, JSON.stringify(mixed));
  await layers.evaluate((el) => el.setAttribute('data-ax', 'layers'));
  const axBox = await axOf(page, '[data-ax="layers"]');
  check('checkbox: in the accessibility tree it is a mixed, disabled checkbox described by its reason',
    axBox.role === 'checkbox' && axBox.name === 'All layers' && axBox.description === 'The layers are still loading' && axBox.disabled === true, JSON.stringify(axBox));
  const look = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.wb-reason-states .datum-checkbox')];
    const of = (label) => { const input = label.querySelector('input'); const s = getComputedStyle(input); return [getComputedStyle(label).color, s.backgroundColor, getComputedStyle(input, '::before').backgroundColor, getComputedStyle(label).cursor].join(' '); };
    const off = boxes.filter((label) => label.querySelector('input[aria-disabled="true"]') && !label.closest('[data-force]')).map(of);
    const disabled = boxes.filter((label) => label.querySelector('input:disabled')).map(of);
    const border = (selector) => boxes.filter((label) => label.querySelector(selector) && !label.closest('[data-force]')).map((label) => getComputedStyle(label.querySelector('input')).borderTopColor);
    return { off, disabled, text: getComputedStyle(boxes.find((label) => label.querySelector('input:disabled'))).color, offBorder: border('input[aria-disabled="true"]'), disabledBorder: border('input:disabled') };
  });
  check('checkbox: unavailable looks as disabled does but for its border, unchecked, checked and mixed', look.off.length === 3 && look.off.join('|') === look.disabled.join('|'), JSON.stringify(look));
  check('checkbox: an unavailable box has a border in the disabled text colour, which a disabled one has not',
    look.offBorder.length === 3 && look.offBorder.every((c) => c === look.text) && look.disabledBorder.every((c) => c !== look.text), JSON.stringify(look));
  await page.keyboard.press('Escape');

  // An icon-only button: the reason is where its name tooltip would be, and the two never show together.
  const undo = demo.getByRole('button', { name: 'Undo' });
  await undo.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(800);
  const tips = await page.evaluate(() => [...document.querySelectorAll('.datum-tooltip[data-placement]')].filter((t) => t.getClientRects().length).map((t) => t.textContent));
  check('reason: on an icon-only button it takes the name tooltip\'s place, and the name stays the label', tips.join('|') === 'Nothing to undo' && (await undo.getAttribute('aria-label')) === 'Undo', tips.join('|'));
  await demo.getByRole('button', { name: 'Edit something' }).click();
  await undo.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(800);
  const named = await page.getByRole('tooltip').allTextContents();
  check('reason: once available, the button has its name tooltip again', named.join('|') === 'Undo' && (await tipOf()) === null, named.join('|'));
  await page.keyboard.press('Escape');

  // One open at a time: a pinned toggletip closes when a reason opens on hover, and the other way round.
  const mark = demo.getByRole('button', { name: 'More information: Snap' });
  await mark.click();
  const pinned = await mark.getAttribute('aria-expanded');
  const again = await run.boundingBox();
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2, { steps: 3 });
  await page.waitForTimeout(450);
  check('one open: a reason opening on hover closes a pinned toggletip', pinned === 'true' && (await mark.getAttribute('aria-expanded')) === 'false' && (await tipOf())?.text === 'Connect a runtime first');
  await run.click({ force: true });
  await mark.click();
  check('one open: pinning a toggletip closes a pinned reason', (await mark.getAttribute('aria-expanded')) === 'true' && (await tipOf()) === null);
  await page.keyboard.press('Escape');

  // The status bar: the same tip, on the frame, above where there is no room below.
  const review = page.locator('[data-reason-demo="statusbar"]').getByRole('button', { name: 'Review R2' });
  await review.scrollIntoViewIfNeeded();
  await review.focus();
  await page.keyboard.press('Enter');
  check('status-bar button: unavailable, it says why as a button does', (await tipOf())?.text === 'No review is running' && (await saidBy(review)) === 'No review is running');
  await page.keyboard.press('Escape');

  // A menu: chosen, the reason shows beside it, level with the item; the menu stays; Escape in order.
  const menuDemo = page.locator('.wb-block', { has: page.getByRole('heading', { name: 'Menu', exact: true }) });
  await menuDemo.scrollIntoViewIfNeeded();
  const actions = menuDemo.getByRole('button', { name: 'Actions' });
  await actions.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  // Open menus only: the page draws whole menus in place too, on the same surface.
  const openMenus = page.locator('.datum-popover:not(.wb-static-overlay) [role="menu"]');
  const paste = openMenus.getByRole('menuitem', { name: 'Paste', exact: true });
  const beside = () => page.evaluate(() => {
    const tip = [...document.querySelectorAll('.datum-tooltip[role="tooltip"]')].find((t) => !t.hasAttribute('data-reason'));
    return tip ? { text: tip.textContent, ...tip.getBoundingClientRect().toJSON() } : null;
  });
  const region = () => page.evaluate(() => document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay) > [role="status"]')?.textContent ?? null);
  check('menu reason: the unavailable item takes focus, with no line under its name', await paste.evaluate((el) => el === document.activeElement && !el.querySelector('.datum-menu-item-note')));
  check('menu reason: nothing shows at once on focus, and the region is in the popover, empty', (await beside()) === null && (await region()) === '');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  const chosen = await beside();
  const item = await paste.boundingBox();
  const pop = await page.locator('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').first().boundingBox();
  check('menu reason: Enter shows it at once, beside the menu, level with the item, 4px clear, and the menu stays',
    chosen?.text === 'The clipboard is empty' && Math.abs(chosen.left - (pop.x + pop.width) - 4) <= 0.5 && Math.abs(chosen.top - item.y) <= 0.5 && (await openMenus.count()) === 1, JSON.stringify({ chosen, item, pop }));
  check('menu reason: the choice says it in the menu\'s polite region', (await region()) === 'The clipboard is empty', await region());
  const cdpMenu = await page.context().newCDPSession(page);
  const tree = (await cdpMenu.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored);
  const status = tree.find((n) => n.role?.value === 'status' && n.name?.value !== undefined && tree.some((c) => c.parentId === n.nodeId || true) && (n.childIds ?? []).length > 0
    && JSON.stringify(tree.filter((c) => n.childIds.includes(c.nodeId)).map((c) => c.name?.value)).includes('The clipboard is empty'));
  const itemNode = tree.find((n) => n.role?.value === 'menuitem' && n.name?.value === 'Paste');
  const tooltipNode = tree.find((n) => n.role?.value === 'tooltip');
  check('menu reason: Chromium\'s accessibility tree has the region with its text and the item described by its reason; the tooltip is left out',
    !!status && /The clipboard is empty/.test(itemNode?.description?.value ?? '') && !tooltipNode, JSON.stringify({ status: !!status, item: itemNode?.description?.value, tooltip: !!tooltipNode }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  check('menu reason: the first Escape closes the reason and keeps the menu, with focus on the item',
    (await beside()) === null && (await openMenus.count()) === 1 && await paste.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Space');
  await page.waitForTimeout(60);
  check('menu reason: Space chooses it again', (await beside())?.text === 'The clipboard is empty');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(60);
  check('menu reason: an arrow key moves on and closes it', (await beside()) === null && (await region()) === '');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(450);
  check('menu reason: resting on the item 300 ms shows it too, and says nothing in the region', (await beside())?.text === 'The clipboard is empty' && (await region()) === '');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('menu reason: the first Escape closes one that rest opened too, with the menu open and focus on the item (WCAG 1.4.13)',
    (await beside()) === null && (await openMenus.count()) === 1 && await paste.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('menu reason: the next Escape closes the menu, and focus returns to the trigger',
    (await openMenus.count()) === 0 && await actions.evaluate((el) => el === document.activeElement));

  // A click, and a submenu, where the reason is beside the submenu.
  await actions.click();
  await paste.click({ force: true });
  await page.waitForTimeout(60);
  check('menu reason: a click shows it and keeps the menu', (await beside())?.text === 'The clipboard is empty' && (await openMenus.count()) === 1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  const sub = await beside();
  const subPop = await page.locator('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').last().boundingBox();
  const group = await openMenus.getByRole('menuitem', { name: 'A group', exact: true }).boundingBox();
  check('menu reason: in a submenu it is beside the submenu, level with its item',
    sub?.text === 'Nothing is grouped yet' && Math.abs(sub.left - (subPop.x + subPop.width) - 4) <= 0.5 && Math.abs(sub.top - group.y) <= 0.5, JSON.stringify({ sub, subPop }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  const afterOne = await openMenus.count();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const afterTwo = await openMenus.count();
  check('menu reason: in a submenu, Escape closes the reason, then the submenu, and the menu stays', (await beside()) === null && afterOne === 2 && afterTwo === 1, `${afterOne} ${afterTwo}`);
  await page.keyboard.press('Escape');

  // A help mark's tooltip takes the first Escape too, as it did before reasons (decisions/0030).
  const help = page.locator('[data-help-demo="live"]');
  await help.scrollIntoViewIfNeeded();
  const wall = help.getByRole('button', { name: 'Wall 3' });
  await wall.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(450);
  const helpShown = (await beside()) !== null;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const helpGone = (await beside()) === null && (await openMenus.count()) === 1;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('menu help: the first Escape closes its tooltip and keeps the menu, and the next closes the menu', helpShown && helpGone && (await openMenus.count()) === 0, `${helpShown} ${helpGone}`);

  // A menu-bar menu: the reason is 4px clear of it too.
  const fileBar = page.locator('.wb-menubar-demo');
  await fileBar.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await fileBar.locator('.datum-menubar-item', { hasText: 'File' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const barGap = await page.evaluate(() => {
    const tip = document.querySelector('.datum-tooltip[role="tooltip"]')?.getBoundingClientRect();
    const menu = document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').getBoundingClientRect();
    return tip ? tip.left - menu.right : null;
  });
  check('menu reason: in a menu-bar menu it is 4px clear of the menu', barGap !== null && Math.abs(barGap - 4) <= 0.5, `${barGap}`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // The live row again: what a press on the text, a key on a hovered one, and running out under focus do.
  await demo.scrollIntoViewIfNeeded();
  const runBox = await run.boundingBox();
  await page.mouse.click(runBox.x + runBox.width / 2, runBox.y + runBox.height / 2);
  await page.waitForTimeout(100);
  const pinnedTip = await tipOf();
  await page.mouse.click(pinnedTip.left + 12, pinnedTip.top + pinnedTip.height / 2);
  await page.waitForTimeout(150);
  check('reason: a press on a pinned reason\'s own text does not close it', (await tipOf())?.text === 'Connect a runtime first');
  await page.mouse.click(1200, 40);
  await page.waitForTimeout(100);
  check('reason: the next press outside closes it', (await tipOf()) === null);
  await page.waitForTimeout(400);
  await page.mouse.move(runBox.x + runBox.width / 2, runBox.y + runBox.height / 2, { steps: 3 });
  await page.waitForTimeout(450);
  const hoverTip = await tipOf();
  await page.mouse.move(hoverTip.left + hoverTip.width / 2, hoverTip.top + hoverTip.height / 2, { steps: 5 });
  await page.waitForTimeout(250);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const escaped = await tipOf();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  await page.mouse.move(runBox.x + runBox.width / 2, runBox.y + runBox.height / 2, { steps: 3 });
  await page.waitForTimeout(450);
  check('reason: after Escape with the pointer on its text, the next hover of the button opens it again', escaped === null && (await tipOf())?.text === 'Connect a runtime first');
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  await demo.getByRole('button', { name: 'Edit something' }).click();
  await undo.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check('reason: a button that becomes unavailable under keyboard focus opens its reason and says it',
    (await tipOf())?.text === 'Nothing to undo' && (await saidBy(undo)) === 'Nothing to undo' && await undo.evaluate((el) => el === document.activeElement), `${(await tipOf())?.text} | ${await saidBy(undo)}`);
  await page.keyboard.press('Escape');

  // Right to left by the page's direction alone: the reason is on the menu's own side, clear of it.
  await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
  await menuDemo.scrollIntoViewIfNeeded();
  await actions.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const rtl = await page.evaluate(() => {
    const tip = document.querySelector('.datum-tooltip[role="tooltip"]')?.getBoundingClientRect();
    const menu = document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').getBoundingClientRect();
    return tip ? { tipLeft: tip.left, tipRight: tip.right, menuLeft: menu.left, menuRight: menu.right } : null;
  });
  check('menu reason: with dir="rtl" alone it is clear of its menu, on the side a right-to-left submenu opens',
    rtl !== null && Math.abs(rtl.menuLeft - rtl.tipRight - 4) <= 0.5, JSON.stringify(rtl));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.context().close();

  // Touch density: a row is taller than one line of the reason, which is centred on it.
  const touch = await open(hash({ page: 'components', density: 'touch' }));
  const touchMenu = touch.locator('.wb-block', { has: touch.getByRole('heading', { name: 'Menu', exact: true }) });
  await touchMenu.scrollIntoViewIfNeeded();
  await touchMenu.getByRole('button', { name: 'Actions' }).focus();
  await touch.keyboard.press('Enter');
  await touch.keyboard.press('ArrowDown');
  await touch.keyboard.press('Enter');
  await touch.waitForTimeout(100);
  const centred = await touch.evaluate(() => {
    const tip = document.querySelector('.datum-tooltip[role="tooltip"]')?.getBoundingClientRect();
    const item = document.activeElement.getBoundingClientRect();
    return tip ? { tip: tip.top + tip.height / 2, row: item.top + item.height / 2, rowHeight: item.height, tipHeight: tip.height } : null;
  });
  check('menu reason: at touch density it is centred on its row', centred !== null && centred.rowHeight > centred.tipHeight && Math.abs(centred.tip - centred.row) <= 0.5, JSON.stringify(centred));
  await touch.context().close();

  // Near the end edge the submenu's reason flips to the start side, over the parent menu, and stays in the window.
  const narrow = await open(hash({ page: 'components' }), { viewport: { width: 700, height: 800 } });
  const menuBlock = narrow.locator('.wb-block', { has: narrow.getByRole('heading', { name: 'Menu', exact: true }) });
  await menuBlock.scrollIntoViewIfNeeded();
  await menuBlock.getByRole('button', { name: 'Actions' }).click();
  await narrow.locator('.datum-popover:not(.wb-static-overlay)').getByRole('menuitem', { name: 'Move to', exact: true }).click();
  await narrow.waitForTimeout(150);
  await narrow.locator('.datum-popover:not(.wb-static-overlay)').getByRole('menuitem', { name: 'A group', exact: true }).click({ force: true });
  await narrow.waitForTimeout(80);
  const flipped = await narrow.evaluate(() => {
    const tip = [...document.querySelectorAll('.datum-tooltip[role="tooltip"]')].find((t) => !t.hasAttribute('data-reason'));
    const subs = [...document.querySelectorAll('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)')];
    const sub = subs[subs.length - 1].getBoundingClientRect();
    const t = tip?.getBoundingClientRect();
    return t ? { text: tip.textContent, left: t.left, right: t.right, subLeft: sub.left, subRight: sub.right, width: document.documentElement.clientWidth } : null;
  });
  check('menu reason: where the submenu has no room at its end, the reason is inside the window and never over the submenu',
    flipped && flipped.left >= 0 && flipped.right <= flipped.width && (flipped.right <= flipped.subLeft + 0.5 || flipped.left >= flipped.subRight - 0.5), JSON.stringify(flipped));
  await narrow.context().close();

  // In a dialog: the first Escape is the reason's, not the dialog's.
  const comp = await open(hash({ page: 'compositions' }));
  await comp.locator('.wb-diagram-workspace .datum-menubar').getByRole('menuitem', { name: 'Edit' }).click();
  await comp.getByRole('menuitem', { name: 'Add an away goal…' }).click();
  const dialog = comp.getByRole('dialog', { name: 'Add an away goal' });
  await dialog.waitFor();
  const add = dialog.getByRole('button', { name: 'Add', exact: true });
  await add.focus();
  await comp.keyboard.press('Enter');
  const inDialog = await comp.evaluate(() => document.querySelector('.datum-tooltip[data-reason]')?.textContent ?? null);
  await comp.keyboard.press('Escape');
  await comp.waitForTimeout(100);
  const still = await dialog.count();
  const gone = await comp.evaluate(() => document.querySelector('.datum-tooltip[data-reason]') === null);
  await comp.keyboard.press('Escape');
  await comp.waitForTimeout(300);
  check('reason: in a dialog the first Escape closes the reason and the second the dialog', inDialog === 'Choose a goal to cite' && still === 1 && gone && (await dialog.count()) === 0, `${inDialog} ${still} ${gone}`);
  // In the dialog again: the pointer can move from the button onto the reason, and it stays (WCAG 1.4.13).
  await comp.locator('.wb-diagram-workspace .datum-menubar').getByRole('menuitem', { name: 'Edit' }).click();
  await comp.getByRole('menuitem', { name: 'Add an away goal…' }).click();
  await dialog.waitFor();
  const addBox = await add.boundingBox();
  await comp.mouse.move(addBox.x + addBox.width / 2, addBox.y + addBox.height / 2, { steps: 3 });
  await comp.waitForTimeout(450);
  const dialogTip = await comp.evaluate(() => document.querySelector('.datum-tooltip[data-reason]')?.getBoundingClientRect().toJSON() ?? null);
  if (dialogTip) await comp.mouse.move(dialogTip.x + dialogTip.width / 2, dialogTip.y + dialogTip.height / 2, { steps: 5 });
  await comp.waitForTimeout(600);
  const kept = await comp.evaluate(() => { const tip = document.querySelector('.datum-tooltip[data-reason]'); return tip ? { inert: !!tip.closest('[inert]'), under: document.elementFromPoint(tip.getBoundingClientRect().x + 8, tip.getBoundingClientRect().y + 8) === tip } : null; });
  check('reason: in a dialog the pointer can move onto the reason, which stays and is not inert', dialogTip !== null && kept !== null && !kept.inert && kept.under, JSON.stringify(kept));
  await comp.context().close();

  // The Studio: an unavailable project-bar button says why, and a segment's press is said.
  const st = await open(studio);
  const undoBar = st.locator('.scr-studio-project').getByRole('button', { name: 'Undo' });
  await undoBar.focus();
  await st.keyboard.press('Enter');
  const stTip = await st.evaluate(() => document.querySelector('.datum-tooltip[data-reason]')?.textContent ?? null);
  check('studio: Undo with nothing to undo says so under the button, and in its polite region', stTip === 'Nothing to undo' && (await saidBy(undoBar)) === 'Nothing to undo', `${stTip}`);
  await st.keyboard.press('Escape');
  const cockpit = st.getByRole('radio', { name: 'Cockpit' });
  await cockpit.focus();
  const segRegion = () => cockpit.evaluate((el) => el.closest('label').querySelector('[role="status"]').textContent);
  const arriving = await segRegion();
  await st.keyboard.press('Space');
  check('segmented: Space on an unavailable segment says its reason in a polite region, and arriving does not', arriving === '' && (await segRegion()).startsWith('Needs the 3D view'), `${arriving}|${await segRegion()}`);
  const shown = await st.evaluate(() => [...document.querySelectorAll('.datum-tooltip')].length);
  check('one open: a segment\'s reason is the only tip open', shown === 1, `${shown}`);
  const segTip = await st.evaluate(() => { const tip = document.querySelector('.datum-tooltip[data-reason]'); return { top: tip.getBoundingClientRect().top, hidden: tip.getAttribute('aria-hidden'), group: tip && document.activeElement.closest('.datum-segmented').getBoundingClientRect().bottom }; });
  const recenter = st.getByRole('button', { name: 'Recenter' });
  await recenter.focus();
  await st.keyboard.press('Enter');
  const recenterTip = await st.evaluate(() => { const tip = document.querySelector('.datum-tooltip[data-reason]'); return { top: tip.getBoundingClientRect().top, button: document.activeElement.getBoundingClientRect().bottom }; });
  check('segmented: its reason is hidden from assistive technology, 8px clear of the group with keyboard focus, and level with the reason of the button beside it',
    segTip.hidden === 'true' && Math.abs(segTip.top - segTip.group - 8) <= 0.5 && Math.abs(segTip.top - recenterTip.top) <= 0.5, JSON.stringify({ segTip, recenterTip }));
  await st.context().close();

  // Forced colours: a disabled or unavailable box that is checked or mixed keeps its mark.
  const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
  const marks = await forced.evaluate(() => [...document.querySelectorAll('.wb-reason-states .datum-checkbox > input')]
    .filter((input) => (input.checked || input.indeterminate) && (input.disabled || input.getAttribute('aria-disabled') === 'true'))
    .map((input) => { const mark = getComputedStyle(input, '::before'); return { mark: mark.backgroundColor, box: getComputedStyle(input).backgroundColor, border: getComputedStyle(input).borderTopColor, label: getComputedStyle(input.parentElement).color }; }));
  check('forced colours: a disabled or unavailable checkbox that is checked or mixed keeps its mark, in GrayText',
    marks.length >= 8 && marks.every((m) => m.mark !== m.box && m.mark === m.label && m.border === m.label), JSON.stringify(marks.slice(0, 2)));
  await forced.context().close();
}

// --- Section: a toggletip after its title, and the button form it needs (decisions/0041, #56) -------
{
  const page = await open(studio);
  const section = page.locator('.scr-studio-inspector .datum-section', { hasText: 'Requested behaviour' }).first();
  const header = page.getByRole('button', { name: 'Requested behaviour', exact: true });
  const mark = page.getByRole('button', { name: 'More information: Requested behaviour', exact: true });
  await header.scrollIntoViewIfNeeded();

  // What Chromium itself exposes: the accessibility tree, not a library's reading of the DOM.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Accessibility.enable');
  const axOf = async (locator) => {
    await locator.evaluate((el) => el.setAttribute('data-ax-probe', ''));
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ax-probe]' });
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: true });
    await locator.evaluate((el) => el.removeAttribute('data-ax-probe'));
    return nodes;
  };
  const tree = await axOf(header);
  const node = tree.find((n) => n.role?.value === 'button');
  const parent = tree.find((n) => n.nodeId === node?.parentId);
  const expanded = node?.properties?.find((p) => p.name === 'expanded')?.value.value;
  check('section: Chromium names the header button by the title alone, expanded, inside a level 3 heading',
    node?.name?.value === 'Requested behaviour' && expanded === true && parent?.role?.value === 'heading'
      && parent?.properties?.find((p) => p.name === 'level')?.value.value === 3 && parent?.name?.value === 'Requested behaviour',
    JSON.stringify({ name: node?.name?.value, expanded, parent: parent?.role?.value, heading: parent?.name?.value }));
  const markNode = (await axOf(mark)).find((n) => n.role?.value === 'button');
  check('section: Chromium names the mark by its label, as a collapsed disclosure',
    markNode?.name?.value === 'More information: Requested behaviour' && markNode?.properties?.find((p) => p.name === 'expanded')?.value.value === false,
    markNode?.name?.value);
  check('section: the mark is not in the heading or the header button',
    await mark.evaluate((el) => !el.closest('h1, h2, h3, h4, h5, h6, button.datum-section-header, summary')));

  // Tab order: from the last control before the section, header, mark, then the body.
  await section.evaluate((el) => {
    const before = [...el.previousElementSibling.querySelectorAll('input, button, [tabindex="0"]')].filter((c) => !c.disabled && c.tabIndex >= 0).pop();
    before.setAttribute('data-tab-start', '');
  });
  await page.locator('[data-tab-start]').focus();
  const order = [];
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => {
      const el = document.activeElement;
      return el.matches('button.datum-section-header') ? 'header' : el.matches('.datum-toggletip') ? 'mark' : el.closest('.datum-section-body') ? 'body' : el.outerHTML.slice(0, 60);
    }));
  }
  check('section: Tab goes header, mark, body', order.join() === 'header,mark,body', order.join());

  // The mark never toggles the section, and the header's own keys do.
  await mark.click();
  const markOpen = await mark.getAttribute('aria-expanded');
  check('section: a click on the mark opens its text and leaves the section open',
    markOpen === 'true' && await header.getAttribute('aria-expanded') === 'true', `${markOpen}`);
  await page.keyboard.press('Escape');
  await mark.focus();
  await page.keyboard.press('Enter');
  check('section: Enter on the mark opens its text and does not toggle the section',
    await mark.getAttribute('aria-expanded') === 'true' && await header.getAttribute('aria-expanded') === 'true');
  await page.keyboard.press('Escape');
  await header.focus();
  await page.keyboard.press('Enter');
  const shut = await section.evaluate((el) => ({ expanded: el.querySelector('button.datum-section-header').getAttribute('aria-expanded'), hidden: el.querySelector('.datum-section-body').getAttribute('hidden') }));
  check('section: Enter on the header closes it, and its body is hidden until found', shut.expanded === 'false' && shut.hidden === 'until-found', JSON.stringify(shut));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const nextOne = await page.evaluate(() => document.activeElement.closest('.datum-section')?.querySelector('.datum-section-header-label, summary')?.textContent);
  check('section: closed, Tab goes header, mark, then the next section', nextOne === 'Observed at simulation time', nextOne);
  await header.focus();
  await page.keyboard.press('Space');
  check('section: Space on the header opens it again', await header.getAttribute('aria-expanded') === 'true');

  // A press on the title text, or at the row's empty end, is the header's.
  const title = await section.locator('.datum-section-header-label').boundingBox();
  await page.mouse.click(title.x + 4, title.y + title.height / 2);
  const afterTitle = await header.getAttribute('aria-expanded');
  const row = await section.locator('.datum-section-header-row').boundingBox();
  await page.mouse.click(row.x + row.width - 6, row.y + row.height / 2);
  check('section: a press on the title or at the row\'s end toggles it', afterTitle === 'false' && await header.getAttribute('aria-expanded') === 'true', afterTitle);

  // The mark's hit area starts at the title's end; hovering it is not hovering the header.
  const geometry = await section.evaluate((el) => {
    const label = el.querySelector('.datum-section-header-label');
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = [...range.getClientRects()];
    const last = lines[lines.length - 1];
    const m = el.querySelector('.datum-toggletip').getBoundingClientRect();
    return { textEnd: last.right, hitStart: m.left, markMiddle: m.top + m.height / 2, lineMiddle: last.top + last.height / 2 };
  });
  check('section: the mark\'s hit area starts at the title\'s end, on its line',
    Math.abs(geometry.hitStart - geometry.textEnd) <= 1 && Math.abs(geometry.markMiddle - geometry.lineMiddle) <= 2, JSON.stringify(geometry));
  await mark.hover();
  const markHover = await section.locator('button.datum-section-header').evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.mouse.move(row.x + row.width - 6, row.y + row.height / 2);
  const headerHover = await section.locator('button.datum-section-header').evaluate((el) => getComputedStyle(el).backgroundColor);
  check('section: hovering the mark does not light the header; hovering the row does',
    markHover === 'rgba(0, 0, 0, 0)' && headerHover !== 'rgba(0, 0, 0, 0)', `${markHover} | ${headerHover}`);
  await cdp.detach();
  await page.context().close();

  // Without a mark, a section looks as a <details> one does: the same title coordinates, at every density.
  for (const density of ['compact', 'touch']) {
    const p = await open(hash({ density }));
    const same = await p.evaluate(() => {
      const section = [...document.querySelectorAll('.scr-studio-inspector .datum-section')][0];
      const text = (node) => { const r = document.createRange(); r.selectNodeContents(node); const b = r.getBoundingClientRect(); return [b.left, b.top, b.height].map((v) => Math.round(v * 100) / 100); };
      const label = section.querySelector('.datum-section-header-label');
      const row = section.querySelector('.datum-section-header-row').getBoundingClientRect();
      const now = { text: text(label), row: [row.left, row.top, row.width, row.height] };
      const details = document.createElement('details');
      details.className = 'datum-section';
      details.open = true;
      details.innerHTML = `<summary class="datum-section-header">${label.textContent}</summary>`;
      section.before(details);
      section.style.display = 'none';
      const summary = details.querySelector('summary');
      const sb = summary.getBoundingClientRect();
      const then = { text: text(summary), row: [sb.left, sb.top, sb.width, sb.height] };
      return { now, then };
    });
    check(`section: the button form puts the title where a summary does (${density})`, JSON.stringify(same.now) === JSON.stringify(same.then), JSON.stringify(same));
    await p.context().close();
  }

  // Japanese, a long title in a narrow section: the mark stays after the last word.
  const ja = await open(hash({ page: 'components', locale: 'ja' }));
  const wrapped = await ja.evaluate(() => [...document.querySelectorAll('[data-testid="section-help-states"] .datum-section-header-text')]
    .filter((line) => line.querySelector('.datum-toggletip'))
    .map((line) => {
      const range = document.createRange();
      range.selectNodeContents(line.querySelector('.datum-section-header-label'));
      const lines = [...range.getClientRects()];
      const last = lines[lines.length - 1];
      const m = line.querySelector('.datum-toggletip').getBoundingClientRect();
      return { lines: new Set(lines.map((l) => Math.round(l.top))).size, after: m.left >= last.right - 1 && Math.abs(m.top + m.height / 2 - (last.top + last.height / 2)) <= 2 };
    }));
  check('section, Japanese: the mark is after the last word on its line, also when the title wraps',
    wrapped.some((w) => w.lines > 1) && wrapped.every((w) => w.after), JSON.stringify(wrapped));
  await ja.context().close();
}

// --- Multi-line field (decisions/0042, #50) ------------------------------------------------
// A text area grows a line at a time from 3 lines to 10, then scrolls; it has no resize grip; one line
// of it is one control tall, its first line where an input's text sits. A field label's mark ends on the
// control's top edge, a single-line field's or a text area's, so its top row of pixels is the field's
// (it overlapped by 0.91px, #50). Beside its field in a product's own grid, a label's line is on the
// field's first line, and its mark's hit area stays in the label column.
{
  for (const density of ['compact', 'comfortable', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const matrix = page.locator('[data-testid="multiline-states"]');
    await matrix.scrollIntoViewIfNeeded();
    const shape = await matrix.evaluate((m) => {
      const areas = [...m.querySelectorAll('textarea')];
      const cs = getComputedStyle(areas[0]);
      const lh = parseFloat(cs.lineHeight);
      const control = parseFloat(cs.getPropertyValue('--datum-control-height'));
      const height = (el) => Math.round(el.getBoundingClientRect().height * 100) / 100;
      const short = height(areas[0]);
      const long = areas[4];
      const capped = { height: height(long), scrolls: long.scrollHeight > long.clientHeight };
      const probe = areas[0];
      const kept = probe.value;
      probe.style.setProperty('--datum-textarea-rows', '1');
      const heights = [];
      for (let lines = 0; lines <= 12; lines += 1) {
        probe.value = Array.from({ length: lines }, (_, i) => `Line ${i + 1}`).join('\n');
        heights.push(height(probe));
      }
      probe.style.removeProperty('--datum-textarea-rows');
      probe.value = kept;
      return { lh, control, pad: parseFloat(cs.paddingTop), resize: areas.map((a) => getComputedStyle(a).resize), short, capped, heights };
    });
    check(`multi-line field at ${density}: no resize grip, and its first line inset (control − line) / 2 − 1`,
      shape.resize.every((r) => r === 'none') && shape.pad === (shape.control - shape.lh) / 2 - 1, JSON.stringify({ resize: [...new Set(shape.resize)], pad: shape.pad }));
    check(`multi-line field at ${density}: one line is one control tall, and it grows a line at a time to 10, then scrolls`,
      shape.heights[0] === shape.control && shape.heights[1] === shape.control
        && shape.heights.slice(2, 11).every((h, i) => h - shape.heights[i + 1] === shape.lh)
        && shape.heights[11] === shape.heights[10] && shape.heights[12] === shape.heights[10]
        && shape.short === shape.control + 2 * shape.lh && shape.capped.height === shape.control + 9 * shape.lh && shape.capped.scrolls,
      JSON.stringify(shape));

    // Every field label's mark on the page, in view: its hit area ends on its control's top edge.
    const marks = await page.locator('.datum-field > .datum-field-label-row .datum-toggletip').all();
    const results = [];
    for (const mark of marks) {
      await mark.scrollIntoViewIfNeeded();
      results.push(await mark.evaluate((m) => {
        const row = m.parentElement;
        const control = row.parentElement.querySelector(':scope > .datum-input-group, :scope > textarea').getBoundingClientRect();
        const b = m.getBoundingClientRect();
        const line = row.getBoundingClientRect();
        const glyph = b.top + parseFloat(getComputedStyle(m, '::after').top) + parseFloat(getComputedStyle(m, '::after').height) / 2;
        const x = Math.min(Math.max((b.left + b.right) / 2, control.left + 1), control.right - 1);
        return { gap: Math.round((control.top - b.bottom) * 100) / 100, topRow: !document.elementFromPoint(x, control.top + 0.5)?.closest('.datum-toggletip'),
          glyphOnLine: Math.abs(glyph - (line.top + line.height / 2)) <= 0.5 };
      }));
    }
    check(`field label's mark at ${density}: its hit area ends on the control's top edge, the control keeps its top row, the glyph is on the label's line`,
      results.length >= 6 && results.every((r) => r.gap >= 0 && r.gap <= 0.5 && r.topRow && r.glyphOnLine), JSON.stringify(results.filter((r) => !(r.gap >= 0 && r.gap <= 0.5 && r.topRow && r.glyphOnLine)).slice(0, 3)) + ` of ${results.length}`);

    const grid = page.locator('[data-testid="field-label-grid"]');
    await grid.scrollIntoViewIfNeeded();
    const beside = await grid.evaluate((g) => [...g.querySelectorAll(':scope > .datum-field-label-row')].map((row) => {
      const field = row.nextElementSibling;
      const control = field.querySelector('.datum-input-group, textarea').getBoundingClientRect();
      const control1 = parseFloat(getComputedStyle(field).getPropertyValue('--datum-control-height'));
      const label = row.querySelector('label').getBoundingClientRect();
      const mark = row.querySelector('.datum-toggletip')?.getBoundingClientRect();
      return { lineOnFirstLine: Math.abs(label.top + label.height / 2 - (control.top + control1 / 2)) <= 0.5,
        markInColumn: mark ? mark.right <= field.getBoundingClientRect().left + 0.5 && mark.left >= label.right - 0.5 : null };
    }));
    check(`field label beside its field at ${density}: its line is on the field's first line, and its mark's hit area stays in the label column`,
      beside.length === 3 && beside.every((r) => r.lineOnFirstLine && r.markInColumn !== false) && beside.some((r) => r.markInColumn === true), JSON.stringify(beside));
    await page.context().close();
  }

  // In a composition: the diagram workspace's Details, a Description named by its label and described by its hint.
  const page = await open(hash({ page: 'compositions' }));
  const description = page.getByRole('textbox', { name: 'Description', exact: true });
  const said = await description.evaluate((el) => ({ tag: el.tagName, hint: document.getElementById(el.getAttribute('aria-describedby'))?.textContent, help: !!el.closest('.datum-field').querySelector('.datum-field-label-row .datum-toggletip') }));
  check('diagram details: a Description text area, with its hint as its description and a mark after its label', said.tag === 'TEXTAREA' && said.hint?.startsWith('Plain text') && said.help, JSON.stringify(said));
  await page.context().close();
}

await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
