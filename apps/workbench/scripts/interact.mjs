// Drives the Studio and Translation specimens by keyboard and pointer in a real
// browser, against a running dev server, and checks what unit tests cannot: real
// focus order, layout at sizes, playback staying in step, and emulated preferences.
//
//   node apps/workbench/scripts/interact.mjs [--url http://localhost:5180]
//
// Prints one line per check and exits 1 if any fail. It does not judge how anything
// looks; read the screenshots from shoot.mjs for that.
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { timeAfterMove } from './timing.mjs';
import tableChecks from '../src/components/table/table.checks.mjs';
import treeChecks from '../src/components/tree/tree.checks.mjs';
import selectChecks from '../src/components/select/select.checks.mjs';
import buttonChecks from '../src/components/button/button.checks.mjs';
import noticeChecks from '../src/components/notice/notice.checks.mjs';
import consequencePopoverChecks from '../src/components/consequence-popover/consequence-popover.checks.mjs';
import toggletipChecks from '../src/components/toggletip/toggletip.checks.mjs';
import externalLinkChecks from '../src/components/external-link/external-link.checks.mjs';
import listChecks from '../src/components/list/list.checks.mjs';
import choiceFieldChecks from '../src/components/choice-field/choice-field.checks.mjs';
import codeBlockChecks from '../src/components/code-block/code-block.checks.mjs';
import fieldChecks from '../src/components/field/field.checks.mjs';
import workspaceChecks from '../src/components/workspace/workspace.checks.mjs';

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

// --- A product's palette (#82, decisions/0063) -------------------------------------
{
  const BLUE = { light: 'rgb(31, 79, 196)', dark: 'rgb(156, 194, 255)' };
  const MOSS = { light: 'rgb(67, 91, 22)', dark: 'rgb(208, 232, 138)' };
  /** What a role is on an element, as the browser computes it. */
  const role = (locator, name) => locator.evaluate((el, property) => {
    const probe = el.appendChild(Object.assign(document.createElement('i'), { style: `color: var(${property})` }));
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, `--datum-${name}`);
  for (const theme of ['light', 'dark']) {
    const page = await open(hash({ page: 'components', theme, palette: 'blue' }));
    const stage = page.locator('.wb-stage');
    const got = [await role(stage, 'action-primary'), await role(stage, 'focus-ring'), await role(stage, 'selection-text')];
    check(`palette (${theme}): blue is the accent of every role that has it`, got.every((c) => c === BLUE[theme]), got.join(' '));
    check(`palette (${theme}): information is neutral`, await role(stage, 'status-info') === await role(stage, 'text-secondary'));
    await page.getByRole('button', { name: 'Open dialog', exact: true }).click();
    const portal = await role(page.getByRole('dialog', { name: 'Export scenario' }), 'action-primary');
    check(`palette (${theme}): a dialog, in a portal, has it too`, portal === BLUE[theme], portal);
    await page.context().close();
    const plain = await open(hash({ page: 'components', theme }));
    const moss = await role(plain.locator('.wb-stage'), 'action-primary');
    check(`palette (${theme}): without one it is moss`, moss === MOSS[theme], moss);
    await plain.context().close();
  }
  // Plain HTML with no theme follows the system, in either palette; a root inside another can have its own.
  for (const colorScheme of ['light', 'dark']) {
    const page = await open(hash({ page: 'components' }), { colorScheme });
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend',
      '<div data-datum data-datum-palette="blue" id="plain-blue"><div data-datum data-datum-palette="moss" id="plain-moss"></div></div>'));
    const got = [await role(page.locator('#plain-blue'), 'text-link'), await role(page.locator('#plain-moss'), 'text-link')];
    check(`palette: plain HTML with no theme follows a ${colorScheme} system, and roots nest`, got[0] === BLUE[colorScheme] && got[1] === MOSS[colorScheme], got.join(' '));
    await page.context().close();
  }
  // A canvas is drawn again when the palette changes, and forced colours take no palette.
  {
    const page = await open(hash({ page: 'compositions' }));
    const canvas = page.locator('.datum-workspace canvas').first();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const before = await canvas.evaluate((el) => el.toDataURL());
    await page.getByRole('radio', { name: 'Blue', exact: true }).check({ force: true });
    await page.waitForTimeout(300);
    const after = await canvas.evaluate((el) => el.toDataURL());
    await page.getByRole('radio', { name: 'Moss', exact: true }).check({ force: true });
    await page.waitForTimeout(300);
    check('palette: a canvas is drawn again when it changes, and back', before !== after && await canvas.evaluate((el) => el.toDataURL()) === before);
    await page.context().close();
    const forced = [];
    for (const palette of ['moss', 'blue']) {
      const shown = await open(hash({ page: 'components', palette }), { forcedColors: 'active' });
      const block = shown.locator('.wb-block').filter({ has: shown.getByRole('heading', { name: 'Selection and focus', exact: true }) }).first();
      await block.scrollIntoViewIfNeeded();
      forced.push((await block.locator('.wb-surface').first().screenshot({ animations: 'disabled' })).toString('base64'));
      await shown.context().close();
    }
    check('palette: forced colours are the same in both', forced[0] === forced[1]);
  }
}

// --- A menu's trigger that cannot act now (#225) ----------------------------------
{
  const page = await open(hash({ page: 'components' }), { hasTouch: true });
  const opened = [];
  const menus = page.locator('.datum-popover[data-kind="menu"]');
  const drawn = await menus.count(); // the page's own pictures of open menus
  for (const name of ['Repair', 'Export']) {
    const trigger = page.getByRole('button', { name, exact: true }).and(page.locator('[aria-disabled="true"], [aria-busy="true"]')).first();
    await trigger.scrollIntoViewIfNeeded();
    for (const how of ['click', 'tap', 'Enter', 'Space', 'ArrowDown']) {
      if (how === 'click' || how === 'tap') await trigger[how]({ force: true });
      else { await trigger.focus(); await page.keyboard.press(how); }
      await page.waitForTimeout(80);
      if (await menus.count() > drawn) { opened.push(`${name} ${how}`); await page.keyboard.press('Escape'); }
      if (!await trigger.evaluate((el) => el === document.activeElement)) opened.push(`${name} ${how}: focus lost`);
    }
    if (name === 'Repair') {
      await page.keyboard.press('Enter');
      const said = await page.locator('.datum-tooltip[data-reason]').textContent();
      check('menu: an unavailable trigger says why', said === 'The case is still being checked', said);
    }
  }
  check('menu: an unavailable or loading trigger opens nothing, by pointer, touch or key, and keeps the focus', opened.length === 0, opened.join(', '));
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

// --- Tree: the outliner, and a long tree of 5,010 rows (decisions/0043) ----------------------
await treeChecks({ open, hash, studio, check, active, box, windowState, longestTask });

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
  // A row's selection is a bar on its edge, kept inside the focus ring (decisions/0052).
  const bar = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement, '::before');
    return { drawn: style.content !== 'none' && parseFloat(style.inlineSize) > 0, inset: parseFloat(style.insetInlineStart) };
  });
  check('forced colours: a focused selected row has its own form: its bar inside the ring', (await ring()).startsWith('solid') && bar.drawn && bar.inset > 2, `${await ring()} ${JSON.stringify(bar)}`);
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
  // #153: the focus stays in the view that had it, on the same control, at each tier and back.
  const page = await open(studio);
  await page.getByRole('treeitem', { name: /^Target 2/ }).click();
  const at = () => page.evaluate(() => {
    const el = document.activeElement;
    return { item: el?.textContent?.trim().slice(0, 8), tree: el?.closest('[role="tree"]')?.getAttribute('aria-label') ?? null, tier: document.querySelector('.datum-workspace').dataset.tier };
  });
  const seen = [];
  for (const width of [1600, 1000, 640, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(350);
    seen.push(await at());
  }
  check('tier change: the focus stays on the same tree item, at every tier and back (#153)', new Set(seen.map((s) => s.tier)).size === 3
    && seen.every((s) => s.item === 'Target 2' && s.tree === 'Outliner'), JSON.stringify(seen));
  // #200: through a tier whose dock is closed, as at 200% zoom, the view's button holds the focus for it.
  await page.getByRole('button', { name: 'Hide bottom dock' }).click();
  await page.getByRole('treeitem', { name: /^Target 2/ }).click();
  await page.setViewportSize({ width: 640, height: 900 });
  await page.waitForTimeout(350);
  const onButton = await page.evaluate(() => document.activeElement?.dataset.workspaceRailView ?? null);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.waitForTimeout(350);
  const back = await at();
  check('tier change: through a closed dock and back, the focus is on the same tree item (#200)', onButton !== null
    && back.item === 'Target 2' && back.tree === 'Outliner', JSON.stringify({ onButton, back }));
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

  // Tab and Shift+Tab in an open menu close it, run nothing, and go where they go from the trigger (#273).
  const where = () => page.evaluate(() => { const el = document.activeElement; return el ? el.outerHTML.slice(0, 120) : ''; });
  for (const key of ['Tab', 'Shift+Tab']) {
    await view.focus();
    await page.keyboard.press(key);
    const natural = await where();
    await view.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
    const open = await page.locator('.datum-popover:not(.wb-static-overlay) [role=menu]').count();
    const now = await where();
    check(`menu: ${key} closes it and goes where ${key} goes from the trigger (#273)`, open === 0 && now === natural, `${open} open; ${now} vs ${natural}`);
  }

  await page.getByRole('treeitem', { name: /^Target 2/ }).click();
  await page.getByRole('button', { name: 'Object actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete…' }).click();
  await page.waitForTimeout(200);
  check('dialog: starts on the safe choice', (await active(page)) === 'Cancel', await active(page));
  // Described by its message, so it is read as the dialog opens, and not by its buttons (#159).
  const described = await page.getByRole('alertdialog').evaluate((el) => (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.tagName).join(' '));
  check('dialog: an alert dialog is described by its paragraphs', described === 'P', described);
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
  const selected = await page.locator('.scr-studio [role="treeitem"][aria-selected="true"]').first().evaluate((el) => {
    const bar = getComputedStyle(el, '::before');
    return { outline: getComputedStyle(el).outlineStyle, bar: bar.content !== 'none' && parseFloat(bar.inlineSize) > 0 };
  });
  const segment = await page.locator('.scr-studio-project input:checked + span').first().evaluate((el) => getComputedStyle(el).outlineStyle);
  check('forced colours: the outliner\'s selection keeps a bar, with no outline, which is focus, and a mode\'s an outline',
    selected.bar && selected.outline === 'none' && segment !== 'none', `${JSON.stringify(selected)}, ${segment}`);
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
  // A shortcut is the item's aria-keyshortcuts and its description, and its text is not counted in the
  // item's visible name: axe finds no label-content-name-mismatch on the open menu (#241).
  const openMenu = '.datum-popover:not(.wb-static-overlay) [role=menu]';
  const keys = await page.locator(`${openMenu} [role^=menuitem]`).evaluateAll((items) => items.map((item) => item.getAttribute('aria-keyshortcuts')));
  const mismatch = (await new AxeBuilder({ page }).include(openMenu).withRules(['label-content-name-mismatch']).analyze()).violations;
  // Plain HTML: an item with a shortcut is named by its label, not by its content, which holds the hidden text.
  const staticNamed = await page.locator('.wb-static-overlay').getByRole('menuitem', { name: 'Fit all', exact: true }).count();
  const staticWithKeys = await page.locator('.wb-static-overlay').getByRole('menuitem', { name: /(Ctrl|Shift)\+/ }).count();
  check('menu bar: a shortcut is the item\'s aria-keyshortcuts, and axe finds its name matches its label (#241)',
    keys.includes('Control+N') && keys.includes('Control+O') && keys.includes('Control+S') && mismatch.length === 0 && staticNamed >= 1 && staticWithKeys === 0,
    JSON.stringify({ keys, staticNamed, staticWithKeys, mismatch: mismatch.map((v) => v.nodes.map((n) => n.target.join(' '))) }));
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
  // Tab in an open menu of the bar closes it and leaves the bar, as Tab from its title does (#273).
  await titleOf('File').focus();
  await page.keyboard.press('Tab');
  const naturalTab = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120) ?? '');
  await titleOf('File').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  const afterTab = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120) ?? '');
  check('menu bar: Tab in a menu closes it and leaves the bar (#273)', (await menus()) === 0 && afterTab === naturalTab, `${afterTab} vs ${naturalTab}`);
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
  check('stacked dock: the View menu shows the same layout, and checking a panel shows the view again', panels === 'true false true true false false' && !!b['outline:view'], panels);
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
await workspaceChecks({ hash, check, open });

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
    first === 'Cases:false Outline:false Details:true Problems:true Review:false Evidence:false' && selected === 'Outline' && second === 'Cases:false Outline:true Details:false Problems:true Review:false Evidence:false', `${first} → ${second}, tab ${selected}`);
  await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(0).click();
  await medium.waitForTimeout(250);
  const third = await marks(medium);
  await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(0).click();
  await medium.waitForTimeout(250);
  const closed = await frame.locator('.datum-workspace').getAttribute('data-end');
  check('view menu: unchecking the tab that shows closes the dock it is in, and every panel in it is unmarked',
    third === 'Cases:true Outline:false Details:false Problems:true Review:false Evidence:false' && closed === 'closed' && (await marks(medium)) === 'Cases:false Outline:false Details:false Problems:true Review:false Evidence:false', `${third} → ${await marks(medium)}, ${closed}`);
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
  // Reading comes first: Sn1's location is a path, not a web address, so Open evidence is in reach and says why (#123).
  await page.keyboard.press('ArrowDown');
  const reading = await page.evaluate(() => {
    const el = document.activeElement;
    return { name: el.querySelector('[slot=label]')?.textContent, disabled: el.getAttribute('aria-disabled'),
      why: (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).filter(Boolean).join(' ') };
  });
  check('context menu: on evidence that is not a web address, Open evidence comes first, in reach, and says why',
    reading.name === 'Open evidence' && reading.disabled === 'true' && reading.why === 'Only an http or https address opens.', JSON.stringify(reading));
  await page.keyboard.press('ArrowDown');
  const leaf = await page.evaluate(() => {
    const el = document.activeElement;
    const why = (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).filter(Boolean).join(' ');
    const open = document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)');
    return { name: el.querySelector('[slot=label]')?.textContent, disabled: el.getAttribute('aria-disabled'), why, lines: open.querySelectorAll('.datum-menu-item-note').length,
      items: open.querySelectorAll('[role=menuitem][aria-disabled=true]').length, tips: document.querySelectorAll('.datum-tooltip[role="tooltip"]').length };
  });
  check('context menu: on a leaf, each Add item stays in reach, described by its reason, with no line under its name and nothing shown on arriving',
    leaf.name === 'Add Goal' && leaf.disabled === 'true' && leaf.why === 'A Solution is a leaf: nothing goes under it.' && leaf.lines === 0 && leaf.items === 7 && leaf.tips === 0, JSON.stringify(leaf));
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
  const { found: g3 } = await termsOn('G3');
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
  const left = await timeAfterMove(page, '[role=tooltip]', false, t.right + 300, t.bottom + 200);
  check('definitions: it closes 200 ms after the pointer leaves it', left !== null && left >= 190 && left < 2000, `${left} ms`);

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
  await page.evaluate(() => document.addEventListener('keydown', () => { document.body.dataset.heard = 'yes'; }, { once: true }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  const after = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  check('definitions: that Escape goes no further, so a dialog that held the term would stay', await page.evaluate(() => document.body.dataset.heard) === undefined);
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
await tableChecks({ open, hash, check, active, box, windowState, longestTask });

// --- Select: keys, an unavailable option's reason, the cut value's tooltip, right to left, forced colours ---
await selectChecks({ hash, check, open, active });
await buttonChecks({ hash, check, open, chevronPoints });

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

// --- A reference in running text, and subheadings (#147, #162, decisions/0059) -------------------
for (const density of ['compact', 'touch']) {
  const page = await open(hash({ page: 'components', density }));
  const inline = await page.locator('[data-testid="reference-inline"]').evaluate((el) => {
    // The same words with no reference in them: the text must not be taller or sit differently.
    const heights = (box) => [...box.children].map((child) => child.getBoundingClientRect().height);
    const plain = el.cloneNode(true);
    el.after(plain);
    const heading = plain.querySelector('h4');
    heading.textContent = heading.textContent; // eslint-disable-line no-self-assign -- flattens the heading's elements to its text
    const said = heights(plain)[0];
    plain.remove();
    const [h4, p] = el.children;
    const lines = p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight);
    const of = (button) => { const s = getComputedStyle(button); return { size: s.fontSize, weight: s.fontWeight, color: s.color }; };
    const own = (box) => { const s = getComputedStyle(box); return { size: s.fontSize, weight: s.fontWeight, color: s.color }; };
    // No gap of the button's own: its box is its text's, and the words around it are a space away.
    const button = h4.querySelector('button');
    const text = document.createRange();
    text.selectNodeContents(button);
    const style = getComputedStyle(button);
    const spare = button.getBoundingClientRect().width - text.getBoundingClientRect().width + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
    const chosen = getSelection();
    chosen.selectAllChildren(h4);
    const copied = chosen.toString();
    chosen.removeAllRanges();
    return { spare, line: style.textDecorationLine, copied, grown: heights(el)[0] - said, lines, same: JSON.stringify(of(h4.querySelector('button'))) === JSON.stringify(own(h4)) };
  });
  check(`inline reference (${density}): underlined, the text's size, weight and colour, no line taller, no gap round it, and copied with its sentence`,
    Math.abs(inline.spare) < 0.1 && inline.line === 'underline' && inline.copied === 'Details of Ego vehicle' && Math.abs(inline.grown) < 0.1 && Math.abs(inline.lines - Math.round(inline.lines)) < 0.02 && inline.same, JSON.stringify(inline));
  const parts = await page.evaluate(() => ['subheadings', 'dialog-subheadings'].map((id) => {
    const heads = [...document.querySelectorAll(`[data-testid="${id}"] .datum-subheading`)];
    return heads.map((h) => {
      const r = h.getBoundingClientRect();
      const before = h.previousElementSibling ?? (h.parentElement.matches('section') ? h.parentElement.previousElementSibling : null);
      return { rule: getComputedStyle(h).borderBlockStartWidth, above: before ? Math.round(r.top - before.getBoundingClientRect().bottom) : 0, below: Math.round(h.nextElementSibling.getBoundingClientRect().top - r.bottom) };
    });
  }));
  check(`subheadings (${density}): a rule 16px under the part before, none above the first, and 4px to the text, in a dialog and in a section element too`,
    parts[0].length === 3 && parts[1].length === 2 && parts.every((heads) => heads.every((h, i) => h.below === 4 && h.rule === (i ? '1px' : '0px') && h.above === (i ? 16 : 0))), JSON.stringify(parts));
  await page.context().close();
}

// --- What a button in a dialog did, beside it (#156, decisions/0060) -----------------------------
for (const [density, width] of [['compact', 1280], ['touch', 1280], ['touch', 320]]) {
  const page = await open(hash({ page: 'components', density }), { viewport: { width, height: 800 } });
  await page.getByRole('button', { name: 'Open dialog with a code' }).click();
  const dialog = page.getByRole('dialog', { name: 'Connect an agent' });
  const button = dialog.getByRole('button', { name: 'Copy code' });
  const region = dialog.getByRole('status');
  const there = await region.count() === 1 && (await region.textContent()) === '';
  const where = () => dialog.evaluate((el) => [el, ...el.querySelectorAll('button')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }));
  const answer = (fine) => page.evaluate((ok) => { navigator.clipboard.writeText = () => ok ? Promise.resolve() : Promise.reject(new Error('no')); }, fine);
  const before = await where();
  await answer(true);
  await button.click();
  await region.getByText('Code copied.').waitFor({ timeout: 2000 });
  const after = await where();
  const moved = Math.max(...after.flatMap(([x, y], i) => [Math.abs(x - before[i][0]), Math.abs(y - before[i][1])]));
  check(`dialog result (${density}, ${width}px): the region is there from the start, and a result of one line moves nothing`, there && moved < 0.1, JSON.stringify({ there, moved }));
  await region.locator('.datum-status').evaluate((el) => { el.dataset.seen = ''; });
  await button.click();
  await region.locator('.datum-status:not([data-seen])').waitFor({ timeout: 2000 }).catch(() => {});
  check(`dialog result (${density}, ${width}px): the same result twice is a new element`, await region.locator('.datum-status:not([data-seen])').count() === 1);
  await answer(false);
  await button.click();
  await region.getByText(/Could not copy/).waitFor({ timeout: 2000 });
  const failed = await dialog.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const text = el.querySelector('.datum-action-result').getBoundingClientRect();
    return { wide: el.scrollWidth - el.clientWidth, inside: text.left >= box.left && text.right <= box.right, width: text.width, em: parseFloat(getComputedStyle(el).fontSize) };
  });
  check(`dialog result (${density}, ${width}px): a long one wraps inside the dialog, at least 8em wide`, failed.wide === 0 && failed.inside && failed.width >= 8 * failed.em - 0.1, JSON.stringify(failed));
  await page.context().close();
}

for (const density of ['compact', 'touch']) {
  // In a dialog's actions: the buttons stay together at the end, and a result of one line adds no height, on its own line above them.
  const page = await open(hash({ page: 'components', density }));
  const at = await page.getByTestId('dialog-results').evaluate((dialog) => {
    const region = dialog.querySelector('.datum-dialog-actions > .datum-action-result');
    const result = region.firstElementChild;
    const buttons = [...dialog.querySelectorAll('.datum-dialog-actions .datum-button')];
    const look = () => ({ height: dialog.getBoundingClientRect().height, tops: buttons.map((b) => Math.round(b.getBoundingClientRect().top - dialog.getBoundingClientRect().top)) });
    return ['28rem', '24rem'].map((size) => {
      dialog.style.inlineSize = size;
      const filled = look();
      result.remove();
      const empty = look();
      region.append(result);
      return { size, filled, empty };
    });
  });
  check(`dialog result in the actions (${density}): the buttons are on one line, with and without a result, and the dialog keeps its height`,
    at.every(({ filled, empty }) => new Set(empty.tops).size === 1 && Math.abs(filled.height - empty.height) < 0.1 && JSON.stringify(filled.tops) === JSON.stringify(empty.tops)), JSON.stringify(at));
  await page.context().close();
}
{
  // An open dialog takes the system's colours in forced colours, whatever its scrim does.
  const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
  await page.getByRole('button', { name: 'Open dialog with a code' }).click();
  const colours = await page.getByRole('dialog', { name: 'Connect an agent' }).evaluate((el) => {
    const probe = el.appendChild(Object.assign(document.createElement('span'), { style: 'color: CanvasText; background: Canvas' }));
    const system = getComputedStyle(probe);
    const want = [system.color, system.backgroundColor];
    probe.remove();
    const title = getComputedStyle(el.querySelector('.datum-dialog-title'));
    const box = getComputedStyle(el.closest('.datum-dialog'));
    return { want, got: [title.color, box.backgroundColor] };
  });
  check('dialog: in forced colours an open one takes the system\'s colours', colours.got.every((c, i) => c === colours.want[i]), JSON.stringify(colours));
  await page.context().close();
}

{
  // The base rule reaches pseudo-elements (#221): the spinner's 2px ring is inside its 16px.
  const page = await open(hash({ page: 'components' }));
  const spinner = await page.locator('.datum-button[data-loading]').first().evaluate((el) => {
    const { boxSizing, width, height } = getComputedStyle(el, '::after');
    return { boxSizing, width, height };
  });
  check('loading button: its spinner is 16px with its ring', spinner.boxSizing === 'border-box' && spinner.width === '16px' && spinner.height === '16px', JSON.stringify(spinner));
  // #220: the same width, nothing to see for 300 ms, then the spinner in the label's place, which is still the name.
  const demo = page.locator('[data-loading-demo]');
  await demo.scrollIntoViewIfNeeded();
  const widths = () => demo.evaluate((el) => [...el.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.width]; }).flat().join(' '));
  const drawn = (button) => button.evaluate((el) => {
    const ring = el.getBoundingClientRect();
    const after = getComputedStyle(el, '::after');
    return { label: getComputedStyle(el).color, spinner: after.content === 'none' ? null : after.opacity, middle: ring.width / 2 - (parseFloat(after.left) + parseFloat(after.marginLeft) + 8 + 1) };
  });
  const before = await widths();
  const slow = demo.getByRole('button', { name: 'Create in 2 s', exact: true });
  // Both read in the page as the press is answered, so a slow machine cannot read them late.
  const early = await slow.evaluate((el) => new Promise((done) => {
    new MutationObserver((_, o) => { o.disconnect(); done({ label: getComputedStyle(el).color, spinner: getComputedStyle(el, '::after').opacity }); }).observe(el, { attributes: true, attributeFilter: ['data-loading'] });
    el.click();
  }));
  check('loading button: nothing is drawn at first', early.spinner === '0' && early.label !== 'rgba(0, 0, 0, 0)', JSON.stringify(early));
  await page.waitForTimeout(500);
  const late = await drawn(slow);
  check('loading button: then the spinner is in the middle, in place of the label', late.spinner === '1' && late.label === 'rgba(0, 0, 0, 0)' && Math.abs(late.middle) < 1, JSON.stringify(late));
  check('loading button: no button changes width or place', await widths() === before);
  check('loading button: its label is still its name', await slow.getAttribute('aria-busy') === 'true' && await slow.count() === 1);
  await page.context().close();
}

// --- A count: whole, with no unit column, and its Escape in a dialog (#171, #172) ---------------
{
  const page = await open(hash({ page: 'components' }));
  await page.locator('[data-count-demo] button').click();
  const dialog = page.getByRole('dialog', { name: 'Review settings' });
  const field = dialog.getByRole('spinbutton', { name: 'Findings before I am asked' });
  await field.click();
  const edges = await field.evaluate((el) => {
    const box = el.closest('.datum-quantity');
    const style = getComputedStyle(box);
    const inner = box.getBoundingClientRect().right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    return { columns: style.gridTemplateColumns.split(' ').length, off: inner - el.getBoundingClientRect().right, align: getComputedStyle(el).textAlign };
  });
  check('count: with no unit the digits end at the field\'s inner edge', edges.columns === 1 && Math.abs(edges.off) <= 0.5 && edges.align === 'end', JSON.stringify(edges));
  await field.fill('12.5');
  check('count: a fraction is refused as it is typed', (await field.getAttribute('aria-invalid')) === 'true' && (await dialog.locator('.datum-field-message').textContent()).includes('whole number'));
  await page.keyboard.press('Escape');
  check('count: the first Escape puts the text back, and the dialog stays', (await dialog.count()) === 1 && (await field.inputValue()) === '20', `${await dialog.count()}`);
  await page.keyboard.press('Alt+ArrowUp');
  check('count: Alt steps by one, not a tenth', (await field.inputValue()) === '21', await field.inputValue());
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  check('count: an Escape with nothing to put back closes the dialog', (await dialog.count()) === 0);
  await page.context().close();
}

// --- Where a dialog's focus starts, and returns when what opened it has gone (#125, #174) --------
{
  const page = await open(hash({ page: 'components' }));
  const settle = () => page.evaluate(() => new Promise((done) => { let n = 6; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }));
  const demo = page.locator('[data-views-demo]');
  const ring = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none' && document.activeElement.matches(':focus-visible') && !('quietFocus' in document.activeElement.dataset));
  await demo.getByRole('button', { name: 'Rename views…' }).click();
  const rename = page.getByRole('dialog', { name: 'Rename Overview' });
  await rename.waitFor();
  await settle();
  check('dialog focus: starts on the field it names', await rename.getByRole('textbox', { name: 'Name' }).evaluate((el) => el === document.activeElement), await active(page));
  await rename.getByRole('button', { name: 'Next view' }).click();
  const next = page.getByRole('dialog', { name: 'Rename Side' });
  await next.waitFor();
  await settle();
  check('dialog focus: a dialog that takes another\'s place starts on its own field', await next.getByRole('textbox', { name: 'Name' }).evaluate((el) => el === document.activeElement), await active(page));
  await page.keyboard.press('Escape');
  await settle();
  check('dialog focus: and returns to what opened the first', (await active(page)) === 'Rename views…', await active(page));

  await demo.getByRole('button', { name: 'Remove Overview…' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('alertdialog', { name: 'Remove Overview?' }).waitFor();
  await settle();
  check('dialog focus: a destructive one starts on the safe choice by itself', (await active(page)) === 'Cancel', await active(page));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await settle();
  check('dialog focus: when the control has gone, focus goes where the product says, with a ring after a key', (await active(page)) === 'Remove Side…' && await ring(), await active(page));
  await demo.getByRole('button', { name: 'Remove Side…' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await settle();
  check('dialog focus: and without a ring after a press', (await active(page)) === 'Remove Cockpit…' && !(await ring()), await active(page));
  await page.context().close();
}

// --- A status that wraps keeps its glyph on its first line (#155); Japanese breaks between phrases (#126) ---
for (const density of ['compact', 'touch']) {
  const page = await open(hash({ page: 'components', density }));
  const at = await page.evaluate(() => [...document.querySelectorAll('[data-status-wrapped] .datum-status')].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = [...range.getClientRects()];
    const glyph = getComputedStyle(el, '::before');
    const middle = el.getBoundingClientRect().top + parseFloat(glyph.marginBlockStart) + parseFloat(glyph.blockSize) / 2;
    const over = Math.max(...lines.map((line) => line.right)) - el.parentElement.getBoundingClientRect().right;
    return { tone: el.dataset.tone ?? 'neutral', lines: lines.length, over: Math.round(over), off: middle - (lines[0].top + lines[0].height / 2) };
  }));
  check(`status (${density}): wrapped, its glyph is on its first line in every tone, and no line is wider than its room`, at.length === 10 && at.every((s) => s.lines >= 2 && Math.abs(s.off) <= 1 && s.over <= 0), JSON.stringify(at));
  const breaks = await page.evaluate(() => ['[data-testid="dialog-ja"] .datum-dialog-title', '[data-testid="dialog-ja"] .datum-dialog-body > p', '[data-testid="dialog-ja"] .datum-field-message', '[data-testid="popover-ja"] p', '[lang="ja"] .datum-table-cell-text']
    .map((s) => getComputedStyle(document.querySelector(s)).wordBreak));
  // Japanese with its own lang in a cell of an interface in English (#196).
  breaks.push(await page.evaluate(() => {
    const cell = document.querySelector('[data-table-demo="live"] .datum-table-cell-text');
    const text = cell.appendChild(Object.assign(document.createElement('span'), { lang: 'ja' }));
    const breaking = getComputedStyle(text).wordBreak;
    text.remove();
    return breaking;
  }));
  await page.getByRole('button', { name: 'Read-only', exact: true }).first().click();
  const latin = await page.evaluate(() => ['[data-testid="dialog-paragraphs"] p', '.datum-field-message:not(:lang(ja))', '.datum-popover-content[role="dialog"] > p', '[data-table-demo="live"] .datum-table-cell-text']
    .map((s) => getComputedStyle(document.querySelector(s)).wordBreak));
  await page.keyboard.press('Escape');
  check(`dialog, field message, popover and table (${density}): Japanese breaks between phrases, and other text as before`, breaks.every((b) => b === 'auto-phrase') && latin.every((b) => b === 'normal'), `${breaks.join(' ')} ${latin.join(' ')}`);
  // #203: a wide table in a narrow dialog scrolls by itself.
  const wide = await page.evaluate(() => {
    const dialog = document.querySelector('[data-testid="dialog-table"]');
    const scroller = dialog.querySelector('.datum-table').parentElement;
    return { dialog: dialog.scrollWidth - dialog.clientWidth, table: scroller.scrollWidth - scroller.clientWidth };
  });
  check(`dialog (${density}): a table wider than it scrolls in its own scroller, not the dialog`, wide.dialog === 0 && wide.table > 0, JSON.stringify(wide));
  await page.context().close();
}

// --- Notice: arrives without focus, F6 in and back, Escape, and inside its corner ------------------
await noticeChecks({ hash, check, open, active });

// --- Toggletip: keys, focus, what closes it, hover timing, its caret, the flip, its hit area ------
await toggletipChecks({ hash, check, open, active, box, timeAfterMove });
await externalLinkChecks({ hash, check, open, active });
await listChecks({ hash, check, open });
await fieldChecks({ hash, check, open });
await codeBlockChecks({ hash, check, open });
await choiceFieldChecks({ hash, check, open });

// --- Consequence popover: informing with Undo, confirming after a menu command, and the menu's help ---
await consequencePopoverChecks({ hash, check, open, active, box });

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
  await page.evaluate(() => {
    window.wentTo = [];
    document.addEventListener('focusin', (event) => { window.wentTo.push(event.target.textContent.trim().slice(0, 15)); }, true);
  });
  await live.getByRole('button', { name: /Export settings/ }).evaluate((el) => el.click());
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => ({
    question: !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'),
    said: document.querySelector('[data-help-demo="live"] .wb-help-demo-panel > .datum-meta').textContent,
  }));
  check('consequence: a click outside without a press is Cancel', !after.question && after.said.endsWith('cancelled'), JSON.stringify(after));
  // #94: the modal that click opened takes focus, and Escape, pressed once focus is in it, closes it.
  const exportDialog = page.getByRole('dialog', { name: 'Export settings', exact: true });
  const opened = await exportDialog.elementHandle({ timeout: 2000 }).catch(() => null);
  const focused = !!opened && await page.waitForFunction((dialog) => dialog.contains(document.activeElement), opened, { timeout: 2000, polling: 'raf' }).then(() => true, () => false);
  check('consequence: the dialog a click without a press opened, as it cancelled a question, takes focus (#94)', focused, opened ? '' : 'no Export settings dialog opened');
  await page.keyboard.press('Escape');
  const closed = !!opened && await exportDialog.waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false);
  check('consequence: Escape then closes that dialog (#94)', closed);
  // #102: the click put focus on what was clicked, as a press does, so the dialog gives it back there.
  const home = closed && await page.waitForFunction(() => document.activeElement?.textContent.startsWith('Export settings') && document.activeElement.matches('.datum-button'), null, { timeout: 2000, polling: 'raf' }).then(() => true, () => false);
  const went = await page.evaluate(() => window.wentTo);
  check('consequence: focus goes to what was clicked, never back to the question\'s control, and returns there (#102)',
    home && went[0] === 'Export settings' && !went.includes('Wall 3'), JSON.stringify(went));
  // And focus moving out.
  await wall.click();
  await page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' }).click();
  await page.getByRole('dialog', { name: /Detach Wall 3 from its template/ }).waitFor();
  await page.waitForTimeout(100);
  await cbx.evaluate((el) => el.focus());
  await page.waitForTimeout(50);
  const out = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'));
  check('consequence: focus moving out of a question is Cancel', !out);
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
  // A tone's shape is in the first line's middle, and every line of the words is clear of it (#98).
  const toned = await touch.evaluate(() => {
    const text = document.querySelector('[data-statusbar-tone] .datum-statusbar-message-text');
    const shape = getComputedStyle(text, '::before');
    const box = text.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(text);
    const lines = [...words.getClientRects()];
    const end = box.left + parseFloat(shape.insetInlineStart) + parseFloat(shape.width);
    return { lines: box.height / 24, clear: Math.min(...lines.map((l) => l.left)) - end, middle: parseFloat(shape.top) + parseFloat(shape.height) / 2,
      same: shape.backgroundColor === getComputedStyle(text).color, cut: text.scrollWidth > text.clientWidth };
  });
  check('status message: a tone has its shape on the first line, and a long message wraps clear of it',
    toned.lines > 1 && Math.abs(toned.clear - 4) <= 0.5 && toned.middle === 12 && toned.same && !toned.cut, JSON.stringify(toned));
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
  const opened = await timeAfterMove(page, '.datum-tooltip[data-reason]', true, rb.x + rb.width / 2, rb.y + rb.height / 2);
  const late = await tipOf();
  check('reason: hover opens it after 300 ms, not before', opened !== null && opened >= 290 && opened < 2000 && late?.text === 'Connect a runtime first', `${opened} ms ${late?.text}`);
  check('reason: centred under the button, 4px clear, hidden from assistive technology',
    late && Math.abs(late.top - (rb.y + rb.height) - 4) <= 0.5 && Math.abs((late.left + late.width / 2) - (rb.x + rb.width / 2)) <= 1 && late.hidden === 'true', JSON.stringify(late));
  check('reason: hover says nothing in the polite region', (await saidBy(run)) === '');
  await page.mouse.move(late.left + late.width / 2, late.top + late.height / 2, { steps: 4 });
  await page.waitForTimeout(500);
  check('reason: it stays while the pointer is on its text', (await tipOf()) !== null);
  const closed = await timeAfterMove(page, '.datum-tooltip[data-reason]', false, late.left + late.width / 2, late.top + 200);
  check('reason: it closes 200 ms after the pointer leaves both', closed !== null && closed >= 190 && closed < 2000, `${closed} ms`);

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

  // A menu open when its trigger starts loading closes, and the focus goes back to the trigger (#245). The
  // attribute is set on the element, as a product's own trigger would set it.
  await actions.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const openBefore = await openMenus.count();
  await actions.evaluate((el) => el.setAttribute('aria-busy', 'true'));
  await page.waitForTimeout(200);
  const onBusy = { before: openBefore, after: await openMenus.count(), focus: await actions.evaluate((el) => el === document.activeElement) };
  await actions.evaluate((el) => el.removeAttribute('aria-busy'));
  check('menu: an open menu closes when its trigger starts loading, and the focus goes back to the trigger (#245)',
    onBusy.before === 1 && onBusy.after === 0 && onBusy.focus, JSON.stringify(onBusy));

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

  // Right to left, open points down and closed points to the inline end, the left (#300).
  await section.evaluate((el) => el.setAttribute('dir', 'rtl'));
  await page.waitForTimeout(300);
  const rtlOpen = await header.evaluate(chevronPoints, '::before');
  await header.click();
  await page.waitForTimeout(300);
  const rtlClosed = await header.evaluate(chevronPoints, '::before');
  await header.click();
  await section.evaluate((el) => el.removeAttribute('dir'));
  check('section, right to left: the open chevron points down, the closed one to the left', rtlOpen === 'down' && rtlClosed === 'left', `${rtlOpen} | ${rtlClosed}`);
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

// --- A field's error that comes while it has focus is said (#251) --------------------------
// A description that changes under focus is not read, so the error is said once in the field's polite
// region; typing on with the same error says nothing more, and leaving the error empties the region.
{
  const page = await open(hash({ page: 'components' }));
  const field = page.getByTestId('typed-check-field').getByRole('textbox', { name: 'Language tag' });
  const region = page.getByTestId('typed-check-field').locator('[role="status"]');
  await field.scrollIntoViewIfNeeded();
  await field.click();
  await page.keyboard.press('End');
  await region.evaluate((el) => {
    window.__fieldSaid = 0;
    new MutationObserver((records) => { window.__fieldSaid += records.reduce((n, r) => n + r.addedNodes.length, 0); })
      .observe(el, { childList: true });
  });
  await page.keyboard.type(' GB');
  const typed = { said: await page.evaluate(() => window.__fieldSaid), text: await region.textContent(), invalid: await field.getAttribute('aria-invalid') };
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  // Read once the field is valid again: the region empties in the same render.
  await page.waitForFunction((el) => !el.hasAttribute('aria-invalid'), await field.elementHandle(), { timeout: 2000 }).catch(() => {});
  const cleared = { text: await region.textContent(), invalid: await field.getAttribute('aria-invalid') };
  check('field: an error that comes while it has focus is said once, and goes with it (#251)',
    typed.said === 1 && typed.text === 'Error: A tag has no spaces, such as en-GB.' && typed.invalid === 'true' && cleared.text === '' && cleared.invalid === null,
    JSON.stringify({ typed, cleared }));
  await page.context().close();
}

// --- A standalone input, refused (#254) -----------------------------------------------------
// A single-line input with no input group takes the error boundary when refused, and its focus ring moves
// outside it, as a group's and a text area's do.
{
  const page = await open(hash({ page: 'components' }));
  const input = page.locator('input.datum-input[aria-invalid="true"]:not(.datum-input-group > *):not(:disabled)').first();
  await input.scrollIntoViewIfNeeded();
  const read = () => input.evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--datum-status-error)';
    el.parentElement.append(probe);
    const error = getComputedStyle(probe).color;
    probe.remove();
    const cs = getComputedStyle(el);
    return { error, sides: [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor], offset: parseFloat(cs.outlineOffset), outline: cs.outlineStyle };
  });
  const rest = await read();
  await input.hover();
  const hovered = await read();
  await input.focus();
  const focused = await read();
  check('standalone input: refused, all four sides take the error colour, hovered too (#254)',
    [...rest.sides, ...hovered.sides].every((c) => c === rest.error), JSON.stringify({ rest, hovered }));
  check('standalone input: refused and focused, the ring is outside the error boundary (#254)',
    focused.outline === 'solid' && focused.offset > 0 && focused.sides.every((c) => c === rest.error), JSON.stringify(focused));
  await page.context().close();
}

// --- A segment's target is the control's full height, wrapped too (#246) -------------------
// Each segment of a segmented choice is as tall as the control, so it meets WCAG 2.5.8 without the
// spacing exception; when the choice wraps, its rows do not share a pixel. Measured on a copy of a
// group in a narrow holder, at the compact density and at a product's tighter 24px control height.
{
  const page = await open(hash({ page: 'components', density: 'compact' }));
  const rows = async (height) => page.evaluate((controlHeight) => {
    const source = [...document.querySelectorAll('.datum-segmented')].find((group) => group.querySelectorAll(':scope > label').length >= 3);
    const holder = document.createElement('div');
    holder.style.inlineSize = '4rem';
    if (controlHeight) holder.style.setProperty('--datum-control-height', controlHeight);
    const copy = source.cloneNode(true);
    copy.querySelectorAll('input').forEach((input) => { input.name = 'wrapped-246'; });
    holder.append(copy);
    (source.closest('fieldset') ?? source).parentElement.append(holder);
    const h = parseFloat(getComputedStyle(copy).getPropertyValue('--datum-control-height'));
    const labels = [...copy.querySelectorAll(':scope > label')].map((label) => label.getBoundingClientRect());
    const box = copy.getBoundingClientRect();
    holder.remove();
    const tops = [...new Set(labels.map((r) => Math.round(r.top * 100) / 100))];
    const clear = labels.every((a) => labels.every((b) => a === b || Math.abs(a.top - b.top) < 0.01 || a.bottom <= b.top + 0.01 || b.bottom <= a.top + 0.01));
    return { h, heights: labels.map((r) => Math.round(r.height * 100) / 100), rows: tops.length, box: Math.round(box.height * 100) / 100, clear };
  }, height);
  for (const [name, height] of [['compact', null], ['a 24px control height', '24px']]) {
    const m = await rows(height);
    check(`segmented, wrapped at ${name}: every segment is the control's height, rows do not overlap, and the box is a control per row (#246)`,
      m.rows > 1 && m.heights.every((x) => x >= m.h - 0.01) && m.clear && Math.abs(m.box - m.rows * m.h) <= 0.01, JSON.stringify(m));
  }
  await page.context().close();
}

// --- Multi-line field (decisions/0042, #50) ------------------------------------------------
// A text area grows a line at a time from 3 lines to 10, then scrolls; it has no resize grip; one line
// of it is one control tall, its first line where an input's text sits. A field label's mark ends on the
// control's top edge, a single-line field's, a text area's or a select's, so its top row of pixels is the field's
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
        const control = row.parentElement.querySelector(':scope > .datum-input-group, :scope > textarea, :scope > .datum-select').getBoundingClientRect();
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

// Diagram: a selected node's outline is doubled, a second 1px line 1px inside, so it is not colour alone (#256)
{
  const page = await open(hash({ page: 'components' }));
  const bands = await page.evaluate(() => {
    // The colours met along the middle row of a cell's canvas, from the ground through the node's left edge.
    const read = (head) => {
      const cell = [...document.querySelectorAll('.wb-diagram-matrix .wb-diagram-cell')].find((c) => c.querySelector('.wb-matrix-head')?.textContent === head);
      const canvas = cell.querySelector('canvas');
      const g = canvas.getContext('2d');
      const y = Math.round(canvas.height / 2);
      const row = g.getImageData(0, y, canvas.width, 1).data;
      const at = (x) => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]];
      const differ = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 30;
      const ground = at(1);
      let edge = 1;
      while (edge < canvas.width && !differ(at(edge), ground)) edge++;
      const dpr = window.devicePixelRatio;
      const runs = [];
      for (let x = edge; x < edge + Math.round(6 * dpr); x++) {
        const c = at(x);
        if (!runs.length || differ(c, runs[runs.length - 1].c)) runs.push({ c, n: 1 });
        else runs[runs.length - 1].n++;
      }
      return { ground, runs: runs.map((r) => ({ c: r.c.join(','), n: r.n })) };
    };
    return { plain: read('default'), selected: read('selected') };
  });
  const same = (a, b) => a.split(',').map(Number).reduce((t, v, i) => t + Math.abs(v - b.split(',').map(Number)[i]), 0) <= 30;
  const sel = bands.selected.runs;
  // Selected: the outline, the fill between, and the same line again; unselected: one line, then the node's fill.
  const doubled = sel.length >= 3 && same(sel[0].c, sel[2].c) && !same(sel[0].c, sel[1].c);
  const single = bands.plain.runs.length === 2;
  check('diagram: a selected node\'s outline is doubled, two 1px lines 1px apart, and an unselected node\'s is one (#256)', doubled && single, JSON.stringify(bands));
  // Far out, a selected shape too small to hold a line inside keeps one, and drawing it throws nothing: a
  // rounded node's inset radius went negative below 1/6 zoom.
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const live = page.locator('.wb-block:has(canvas) [role="tree"]').last();
  await live.scrollIntoViewIfNeeded();
  await live.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  const chosen = await live.evaluate((el) => el.querySelector('[aria-selected="true"]')?.getAttribute('aria-label') ?? '');
  for (let i = 0; i < 40; i++) await page.keyboard.press('-');
  await page.waitForTimeout(300);
  const zoom = await live.evaluate((el) => el.closest('.wb-block').querySelector('input')?.value);
  check('diagram: a selected rounded node drawn at 10% throws nothing (#256)', chosen.includes('C1') && zoom === '10' && errors.length === 0, JSON.stringify({ chosen, zoom, errors }));
  await page.context().close();
}

// Diagram in forced colours: focus is one 2px CanvasText ring, the selection a doubled Highlight line, and a
// selected shape too small for the inner line, with no fill to say so, a 2px outline (#290)
{
  const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
  const bands = await page.evaluate(() => {
    // The runs of colour along the middle row of a cell's canvas, from the first mark off the ground.
    const read = (head) => {
      const cell = [...document.querySelectorAll('.wb-diagram-matrix .wb-diagram-cell')].find((c) => c.querySelector('.wb-matrix-head')?.textContent === head);
      const canvas = cell.querySelector('canvas');
      const y = Math.round(canvas.height / 2);
      const row = canvas.getContext('2d').getImageData(0, y, canvas.width, 1).data;
      const at = (x) => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]];
      const differ = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 30;
      const ground = at(1);
      let edge = 1;
      while (edge < canvas.width && !differ(at(edge), ground)) edge++;
      const runs = [];
      for (let x = edge; x < edge + Math.round(9 * window.devicePixelRatio); x++) {
        const c = at(x);
        if (!runs.length || differ(c, runs[runs.length - 1].c)) runs.push({ c, n: 1 });
        else runs[runs.length - 1].n++;
      }
      return { ground: ground.join(','), dpr: window.devicePixelRatio, runs: runs.map((r) => ({ c: r.c.join(','), n: r.n })) };
    };
    return { focused: read('focused'), both: read('selected + focused') };
  });
  const near = (a, b) => a.split(',').map(Number).reduce((t, v, i) => t + Math.abs(v - b.split(',').map(Number)[i]), 0) <= 30;
  const { focused, both } = bands;
  const d = focused.dpr;
  // Focused: the 2px ring, 3px of ground, the outline. Selected and focused: the ring, the ground, then Highlight,
  // the fill (Canvas) and Highlight again, a colour that is not the ring's.
  const ring = (b) => b.runs[0].n === 2 * d && near(b.runs[1].c, b.ground) && b.runs[1].n === 3 * d;
  const doubled = both.runs.length >= 5 && near(both.runs[2].c, both.runs[4].c) && !near(both.runs[2].c, both.runs[0].c) && near(both.runs[3].c, both.ground);
  check('diagram: in forced colours focus is one 2px ring, 3px clear, and a selection inside it stays doubled in another colour (#290)',
    ring(focused) && ring(both) && doubled, JSON.stringify(bands));

  // Far out, the live diagram's selected root is under 8px tall: too small for the inner line, and forced
  // colours draw no selection fill, so its outline is 2px.
  const live = page.getByRole('tree', { name: 'Assurance diagram' });
  await live.scrollIntoViewIfNeeded();
  await live.focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < 40; i++) await page.keyboard.press('-');
  await page.waitForTimeout(300);
  const edge = await live.evaluate((el) => {
    const item = document.getElementById(el.getAttribute('aria-activedescendant'));
    const canvas = el.querySelector('canvas');
    const host = canvas.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    const dpr = window.devicePixelRatio;
    // A column through the node's top edge, clear of the connector that leaves its centre.
    const x = Math.round((r.left + r.width * 0.3 - host.left) * dpr);
    const y0 = Math.round((r.top - host.top - 9) * dpr);
    const g = canvas.getContext('2d');
    const ground = [...g.getImageData(2, 2, 1, 1).data].slice(0, 3);
    const col = g.getImageData(x, y0, 1, Math.round(12 * dpr)).data;
    const off = [];
    for (let i = 0; i < col.length / 4; i++) off.push(Math.abs(col[i * 4] - ground[0]) + Math.abs(col[i * 4 + 1] - ground[1]) + Math.abs(col[i * 4 + 2] - ground[2]) > 30);
    // Runs from above: the focus ring, its space, then the outline.
    const runs = [];
    for (let i = 0; i < off.length; i++) {
      if (!runs.length || runs.at(-1).on !== off[i]) runs.push({ on: off[i], n: 0 });
      runs.at(-1).n++;
    }
    const on = runs.filter((run) => run.on);
    const space = runs.find((run, i) => !run.on && i > runs.indexOf(on[0]));
    return { height: r.height, dpr, ring: on[0]?.n, space: space?.n, n: on[1]?.n, column: off.map((o) => (o ? 1 : 0)).join('') };
  });
  check('diagram: in forced colours a selected node too small for the inner line has a 2px outline, and its focus ring keeps 3px of space (#290)',
    edge.height <= 8 && edge.n === 2 * edge.dpr && edge.ring === 2 * edge.dpr && edge.space === 3 * edge.dpr, JSON.stringify(edge));
  await page.context().close();
}

// Menu: a note that is an address is mono and wraps at the menu's widest (#123)
{
  const page = await open(hash({ page: 'components' }));
  const menu = page.locator('[data-menu-address]');
  await menu.scrollIntoViewIfNeeded();
  const m = await menu.evaluate((el) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const note = el.querySelector('.datum-menu-item-note');
    return { rem: el.getBoundingClientRect().width / rem, lines: Math.round(note.getBoundingClientRect().height / parseFloat(getComputedStyle(note).lineHeight)),
      overflow: el.scrollWidth > el.clientWidth, mono: getComputedStyle(note).fontFamily.includes('Mono') };
  });
  check('menu: a note that is an address is mono, and wraps at the menu\'s widest, 24rem', Math.abs(m.rem - 24) <= 0.1 && m.lines >= 2 && !m.overflow && m.mono, JSON.stringify(m));
  await page.context().close();
}

// Menu: an item with a note is two lines, a control tall at least, its ring clear of the note, and its icon,
// shortcut and submenu mark on the label's first line, as an option's icon is in a list (#281, decisions/0048)
for (const [density, least] of [['compact', 32], ['touch', 48]]) {
  const page = await open(hash({ page: 'components', density }));
  const menu = page.locator('[data-menu-notes]');
  await menu.scrollIntoViewIfNeeded();
  const items = await menu.evaluate((el) => [...el.querySelectorAll('.datum-menu-item')].filter((item) => item.querySelector('.datum-menu-item-note')).map((item) => {
    const b = item.getBoundingClientRect();
    const name = document.createRange();
    name.selectNodeContents(item.querySelector('.datum-menu-item-label > span:first-child'));
    const first = name.getClientRects()[0];
    const firstMiddle = first.top + first.height / 2;
    const note = item.querySelector('.datum-menu-item-note').getBoundingClientRect();
    const svg = item.querySelector(':scope > svg')?.getBoundingClientRect();
    const kbd = item.querySelector('.datum-menu-shortcut')?.getBoundingClientRect();
    // The submenu mark is a pseudo-element: its middle is where its own box's would be, from its computed offsets.
    const after = item.hasAttribute('aria-haspopup') ? (() => {
      const probe = document.createElement('span');
      const style = getComputedStyle(item, '::after');
      probe.style.cssText = `display:block;flex:none;inline-size:${style.inlineSize};block-size:${style.blockSize};margin-block-start:${style.marginBlockStart};translate:${style.translate}`;
      item.append(probe);
      const p = probe.getBoundingClientRect();
      probe.remove();
      return p.top + p.height / 2 - firstMiddle;
    })() : null;
    return {
      height: Math.round(b.height * 100) / 100,
      ring: parseFloat(getComputedStyle(item).getPropertyValue('--datum-focus-width')),
      clear: Math.round((b.bottom - note.bottom) * 100) / 100,
      icon: svg ? Math.round((svg.top + svg.height / 2 - firstMiddle) * 100) / 100 : null,
      key: kbd ? Math.round((kbd.bottom - first.bottom) * 100) / 100 : null,
      mark: after === null ? null : Math.round(after * 100) / 100,
    };
  }));
  check(`menu: at ${density}, an item with a note is at least ${least}px tall, and the focus ring clears the note (#281)`,
    items.length === 3 && items.every((i) => i.height >= least && i.height % 4 === 0 && i.clear - i.ring >= 2), JSON.stringify(items));
  check(`menu: at ${density}, an item with a note has its icon, shortcut and submenu mark on the label's first line (#281)`,
    items.filter((i) => i.icon !== null).length === 2 && items.every((i) => (i.icon === null || Math.abs(i.icon) <= 1) && (i.key === null || Math.abs(i.key) <= 1) && (i.mark === null || Math.abs(i.mark) <= 1.5)),
    JSON.stringify(items));
  await page.context().close();
}

// Menu: once any item has an icon, every label leaves its room, so labels share one start (#248, decisions/0064)
{
  const page = await open(hash({ page: 'components' }));
  const starts = await page.evaluate(() => {
    const labels = (menu) => [...menu.querySelectorAll('.datum-menu-item-label')].map((label) => Math.round(label.getBoundingClientRect().left - menu.getBoundingClientRect().left));
    const some = document.querySelector('[data-menu-icons="some"] .datum-menu');
    const checks = document.querySelector('[data-menu-icons="checks"] .datum-menu');
    // A menu with no icon keeps none: its labels start where its items' padding ends.
    const plain = document.querySelector('[data-menu-address] .datum-menu');
    const first = plain.querySelector('.datum-menu-item');
    const pad = Math.round(first.getBoundingClientRect().left - plain.getBoundingClientRect().left + parseFloat(getComputedStyle(first).paddingInlineStart));
    return { some: labels(some), checks: labels(checks), plain: labels(plain), pad };
  });
  const one = (list) => list.length > 1 && list.every((x) => x === list[0]);
  check('menu: with some items iconed, every label shares one start, an icon\'s room in (#248)', one(starts.some) && one(starts.checks) && starts.checks[0] > starts.some[0], JSON.stringify(starts));
  check('menu: a menu with no icon keeps no room for one (#248)', one(starts.plain) && starts.plain[0] === starts.pad, JSON.stringify(starts));
  // A submenu nested in its parent's DOM, as a plain-HTML popover may be, decides for itself, both ways.
  const nested = await page.evaluate(() => {
    const host = document.createElement('div');
    // Its own DATUM root, as a portal's is, so the tokens are there.
    host.setAttribute('data-datum', '');
    host.innerHTML = `<div class="datum-menu" role="menu" data-nest="outer">
      <div class="datum-menu-item" role="menuitem"><span class="datum-menu-item-label">Open</span></div>
      <div class="datum-menu-item" role="menuitem" aria-haspopup="menu"><span class="datum-menu-item-label">Export</span>
        <div class="datum-menu" role="menu" data-nest="inner">
          <div class="datum-menu-item" role="menuitem"><svg aria-hidden="true" viewBox="0 0 16 16"></svg><span class="datum-menu-item-label">PDF</span></div>
          <div class="datum-menu-item" role="menuitemcheckbox" aria-checked="true"><span class="datum-menu-item-label">SVG</span></div>
        </div></div></div>
      <div class="datum-menu" role="menu" data-nest="grouped"><div role="group" aria-label="Panels">
        <div class="datum-menu-item" role="menuitemcheckbox" aria-checked="true"><svg aria-hidden="true" viewBox="0 0 16 16"></svg><span class="datum-menu-item-label">Dock</span></div>
        <div class="datum-menu-item" role="menuitemcheckbox" aria-checked="false"><span class="datum-menu-item-label">Outliner</span></div>
      </div></div>`;
    document.body.append(host);
    const margin = (sel) => getComputedStyle(host.querySelector(sel)).marginInlineStart;
    const mark = (sel) => getComputedStyle(host.querySelector(sel), '::before').display;
    const out = { outerLabel: margin('[data-nest="outer"] > .datum-menu-item .datum-menu-item-label'), outerMark: mark('[data-nest="outer"] > .datum-menu-item'),
      innerLabel: margin('[data-nest="inner"] > [role="menuitemcheckbox"] > .datum-menu-item-label'),
      // Items in a plain role="group", as the WAI-ARIA menu pattern groups them, are the menu's own.
      groupedLabel: margin('[data-nest="grouped"] [aria-checked="false"] > .datum-menu-item-label'), groupedMark: mark('[data-nest="grouped"] [aria-checked="false"]') };
    host.remove();
    return out;
  });
  check('menu: a submenu nested in its parent\'s DOM neither gives nor takes an icon\'s room or a check column (#248)',
    nested.outerLabel === '0px' && nested.outerMark === 'none' && nested.innerLabel !== '0px', JSON.stringify(nested));
  check('menu: items in a plain role="group" keep the check column and an icon\'s room (#248)', nested.groupedLabel !== '0px' && nested.groupedMark === 'block', JSON.stringify(nested));
  // The React menus: an iconed Actions menu, and the View menu's sections of check and radio items.
  const opened = async (name) => {
    await page.getByRole('button', { name, exact: true }).first().click();
    const menu = page.locator('.datum-popover .datum-menu').last();
    await menu.waitFor();
    const read = await menu.evaluate((el) => ({
      starts: [...el.querySelectorAll('.datum-menu-item-label')].map((label) => Math.round(label.getBoundingClientRect().left - el.getBoundingClientRect().left)),
      marks: [...el.querySelectorAll('.datum-menu-item')].map((item) => getComputedStyle(item, '::before').display),
    }));
    await page.keyboard.press('Escape');
    return read;
  };
  const actions = await opened('Actions');
  const view = await opened('View');
  check('menu: in React, an iconed menu\'s labels share one start, and its sections keep their check column (#248)',
    one(actions.starts) && one(view.starts) && view.marks.every((d) => d === 'block'), JSON.stringify({ actions, view }));
  await page.context().close();
}

await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
