// Drives the framework-free example in a real browser: plain HTML, the CSS bundle, and
// the two committed ES modules, with no React and no bundler. This is the geodata
// viewer's situation, so what it checks is the route that product depends on.
//
//   node apps/workbench/scripts/vanilla.mjs [--out dir] [--engine chromium|firefox|webkit]
//
// --engine runs it in Firefox or WebKit (the geodata viewer's Linux WebView is WebKitGTK). A check of Chromium's own
// accessibility tree, read through CDP, prints `skip` with why there.
// It serves packages/ itself, and exits 1 if any check fails.
import { annotateFailure } from './browser-failure.mjs';
import { chromium, firefox, webkit } from 'playwright';
import { timeAfterMove } from './timing.mjs';
import overlayChecks from './vanilla-overlays.mjs';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../packages');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = createServer((request, response) => {
  const file = resolve(root, `.${new URL(request.url, 'http://x').pathname}`);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/css/examples/vanilla.html`;

const engine = args.engine ?? 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) {
    annotateFailure(`${engine}: ${name} ${detail}`);
    failed += 1;
  }
};
let skipped = 0;
/** A check of Chromium's own accessibility tree: in another engine it is listed as skipped, with why. */
const axCheck = engine === 'chromium' ? check : (name) => {
  console.log(`skip  ${name}  (reads Chromium's own accessibility tree through CDP; Firefox and WebKit give Playwright no access to theirs)`);
  skipped += 1;
};

/** How the accessibility tree has an element: its role, and whether it is left out. */
const cdp = engine === 'chromium' ? await page.context().newCDPSession(page) : null;
async function axOf(selector) {
  if (!cdp) return {};
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  return { role: nodes[0]?.role?.value, ignored: !!nodes[0]?.ignored };
}

await page.goto(url);
await page.waitForLoadState('networkidle');
await page.waitForTimeout(400);

// A row action (decisions/0067): the "⋯" after the list, on the selected row, next in the Tab order, its menu by keyboard.
{
  const saved = page.getByRole('listbox', { name: 'Saved places' });
  const action = page.locator('#saved-action');
  const centred = () => page.evaluate(() => {
    const row = document.querySelector('#saved-places [aria-selected="true"]').getBoundingClientRect();
    const button = document.querySelector('#saved-action').getBoundingClientRect();
    return Math.abs((button.top + button.height / 2) - (row.top + row.height / 2));
  });
  await saved.getByRole('option', { name: 'Shibuya station area' }).focus();
  await page.keyboard.press('Tab');
  check('vanilla row action: Tab goes from the list to the selected row\'s action, named for the row, centred on it',
    (await page.evaluate(() => document.activeElement?.id)) === 'saved-action'
    && (await action.getAttribute('aria-label')) === 'Actions for Shibuya station area' && (await centred()) <= 0.5);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowDown');
  check('vanilla row action: it moves to the row the arrows choose, and its name with it',
    (await action.getAttribute('aria-label')) === 'Actions for Shinjuku west exit' && (await centred()) <= 0.5, String(await centred()));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const opened = await page.evaluate(() => ({
    expanded: document.querySelector('#saved-action').getAttribute('aria-expanded'),
    first: document.activeElement?.textContent?.trim(),
    marked: document.querySelector('#saved-places [aria-selected="true"]').hasAttribute('data-context-target'),
    name: document.querySelector('#saved-menu [role="menu"]').getAttribute('aria-label'),
  }));
  check('vanilla row action: Enter opens its menu, named for the row, on its first item, and marks the row',
    opened.expanded === 'true' && opened.first === 'Go to this place' && opened.marked && opened.name === 'Actions for Shinjuku west exit', JSON.stringify(opened));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('vanilla row action: Escape closes it, back on the action, and the row is no longer marked',
    (await page.evaluate(() => document.activeElement?.id)) === 'saved-action' && (await action.getAttribute('aria-expanded')) === 'false'
    && !(await page.evaluate(() => document.querySelector('#saved-places [data-context-target]'))));
  // Back as it was, for the checks after these.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowUp');
  await page.evaluate(() => document.activeElement?.blur());
}

const field = page.getByRole('spinbutton', { name: 'Altitude' });
check('a plain input gets the quantity role and range', (await field.getAttribute('aria-valuemin')) === '120');
check('it reads in the display form at rest', (await field.inputValue()) === '1 240', await field.inputValue());
await field.focus();
check('it opens as plain text', (await field.inputValue()) === '1240', await field.inputValue());
await page.keyboard.press('ArrowUp');
check('arrow keys step by the definition', (await field.inputValue()) === '1250', await field.inputValue());
await page.keyboard.press('Control+A');
await page.keyboard.type('1,5');
check('a comma is refused, with words', (await page.locator('#alt-message').textContent()).includes('Use a point'));
await page.keyboard.press('Control+A');
await page.keyboard.type('５００');
await field.blur();
check('a full-width entry is understood, and formatted on blur', (await field.inputValue()) === '500', await field.inputValue());
check('the message clears', await page.locator('#alt-message').isHidden());
await field.focus();
await page.keyboard.press('Control+A');
await page.keyboard.type('10');
await field.blur();
check('out of range is refused on blur', (await field.getAttribute('aria-invalid')) === 'true' && (await page.locator('#alt-message').textContent()).includes('120 m or more'));
check('a refused entry stays as typed', (await field.inputValue()) === '10');

const coordinates = await page.evaluate(() => [...document.querySelectorAll('.datum-property-row')].map((row) => {
  const input = row.querySelector('.datum-quantity-input');
  const value = row.querySelector('.datum-quantity-value');
  const unit = row.querySelector('.datum-quantity-unit');
  return { end: (input ?? value).getBoundingClientRect().right, unit: unit.getBoundingClientRect().x };
}));
const spread = (list) => Math.max(...list) - Math.min(...list);
check('read-only and editable values share an end', spread(coordinates.map((c) => c.end)) <= 0.5);
check('units share a start', spread(coordinates.map((c) => c.unit)) <= 0.5);

const plot = page.getByRole('slider', { name: 'Frame time' });
const box = await plot.boundingBox();
await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
// Waits for the state, not for a time: how long it takes depends on how busy the machine is (#106).
const contextIs = (state) => page.waitForFunction((s) => document.querySelector('#frame-context')?.dataset.state === s, state, { timeout: 2000 }).then(() => true, () => false);
check('the chart says when a reading is inspected', await contextIs('inspected'));
await page.mouse.move(10, 10);
check('and when it is the latest again', await contextIs('latest'));

// A row's part (decisions/0068): drawn from plain markup, in the row's indent, from the parent's mark column.
const part = await page.evaluate(() => {
  const row = document.querySelector('[role="tree"] [data-part="selected"]');
  const box = row.querySelector('.datum-tree-part').getBoundingClientRect();
  const toggle = row.querySelector('.datum-tree-toggle').getBoundingClientRect();
  const r = row.getBoundingClientRect();
  return { width: box.width, height: box.height, rowHeight: r.height, start: toggle.x - box.x, elbow: getComputedStyle(row.querySelector('.datum-tree-part'), '::before').display };
});
check('a tree row\'s selected part draws its elbow in the row\'s indent, one step back and the row tall',
  part.elbow === 'block' && part.width === 32 && part.start === 16 && Math.abs(part.height - part.rowHeight) < 0.5, JSON.stringify(part));
const indents = await page.evaluate(() => [...document.querySelectorAll('[role="tree"] [role="treeitem"]')]
  .map((row) => [Number(row.getAttribute('aria-level')), row.querySelector('.datum-tree-toggle').getBoundingClientRect().x]));
const step = (level) => indents.find(([l]) => l === level)[1] - indents.find(([l]) => l === level - 1)[1];
check('a tree indents by one step per level, past level 4 too', [2, 3, 4, 5].every((l) => Math.abs(step(l) - 16) <= 0.5),
  indents.map(([l, x]) => `${l}:${x}`).join(' '));
check('a branch has a mark and a leaf has none', await page.evaluate(() => {
  const mark = (el) => getComputedStyle(el.querySelector('.datum-tree-toggle'), '::before').content;
  const rows = [...document.querySelectorAll('[role="treeitem"]')];
  return rows.every((row) => (mark(row) !== 'none') === row.hasAttribute('aria-expanded'));
}));
// The table in plain HTML: every row, the heading row too, has the same columns, from the
// one custom property; the sort buttons are Tab stops with no script.
const columns = await page.evaluate(() => [...document.querySelectorAll('#sources [role="row"]')]
  .map((row) => [...row.children].map((cell) => Math.round(cell.getBoundingClientRect().x * 2) / 2)));
check('a table\'s columns start at one x in every row, the heading row too',
  columns.every((xs) => xs.every((x, i) => x === columns[0][i])), JSON.stringify(columns));
check('a table\'s selected row has its edge', await page.evaluate(() =>
  getComputedStyle(document.querySelector('#sources [aria-selected="true"]')).boxShadow.includes('inset')));
check('a table\'s path truncates on one line', await page.evaluate(() => {
  const text = document.querySelector('#sources [aria-selected="true"] [data-truncate] .datum-table-cell-text');
  return text.scrollWidth > text.clientWidth && getComputedStyle(text).whiteSpace === 'nowrap';
}));
// A list in a cell (#261): its items a list, the references in one column with and without a mark.
check('a table\'s list in a cell: items a screen reader counts, references at one x', await page.evaluate(() => {
  const list = document.querySelector('#sources .datum-table-list');
  const items = [...list.querySelectorAll(':scope > [role="listitem"]')];
  const xs = items.map((item) => item.querySelector('.datum-reference').getBoundingClientRect().left);
  return list.getAttribute('role') === 'list' && items.length === 2 && Math.abs(xs[0] - xs[1]) < 0.5;
}));
check('a table\'s sort buttons are Tab stops without script', await page.evaluate(() =>
  [...document.querySelectorAll('#sources .datum-table-sort')].every((button) => button.tabIndex === 0)));

// Suggestions in plain HTML (decisions/0081): the list under the field, the keys in the input, a press that keeps the focus.
{
  const field = page.locator('#approval');
  const now = () => field.evaluate((el) => ({ value: el.value, open: document.getElementById('approval-list').matches(':popover-open'), expanded: el.getAttribute('aria-expanded'), active: document.getElementById(el.getAttribute('aria-activedescendant'))?.textContent ?? null, focused: el === document.activeElement }));
  await field.focus();
  const before = await now();
  await page.keyboard.press('ArrowDown');
  const opened = await now();
  const placed = await page.evaluate(() => {
    const group = document.getElementById('approval-group').getBoundingClientRect();
    const list = document.getElementById('approval-list').getBoundingClientRect();
    return { gap: list.top - group.bottom, start: list.left - group.left, wider: list.width >= group.width - 0.5 };
  });
  check('suggestions open under the field on ↓, not on focus, on the value it has', !before.open && opened.open && opened.expanded === 'true' && opened.active === 'Draft' && opened.focused && Math.abs(placed.gap - 4) <= 1 && Math.abs(placed.start) <= 1 && placed.wider, JSON.stringify({ opened, placed }));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const chosen = await now();
  await page.keyboard.press('ControlOrMeta+z');
  const undone = await now();
  check('a suggestion is typed in by Enter, and undo takes it back', chosen.value === 'In review' && !chosen.open && undone.value === 'Draft', JSON.stringify({ chosen, undone }));
  await page.locator('#approval-group .datum-input-suggest').click();
  await page.locator('#approval-list [role="option"]', { hasText: 'Approved' }).click();
  const pressed = await now();
  check('a press on the chevron and on a suggestion keeps the focus in the field', pressed.value === 'Approved' && pressed.focused && !pressed.open, JSON.stringify(pressed));
}

// The select in plain HTML: the field is a field, its list opens under it at least as wide,
// a click chooses, and an option that cannot be chosen does nothing.
{
  const sky = page.locator('#sky');
  const closed = await sky.evaluate((el) => ({ line: getComputedStyle(el).borderBottomStyle, chevron: getComputedStyle(el, '::after').rotate }));
  check('a select is a field with a bottom line and a chevron', closed.line === 'solid' && closed.chevron === '45deg', JSON.stringify(closed));
  await sky.click();
  // The popover's toggle event comes a task later.
  await page.waitForTimeout(50);
  const placed = await page.evaluate(() => {
    const field = document.getElementById('sky').getBoundingClientRect();
    const list = document.getElementById('sky-list').getBoundingClientRect();
    return { gap: list.top - field.bottom, start: list.left - field.left, wider: list.width >= field.width - 0.5, expanded: document.getElementById('sky').getAttribute('aria-expanded') };
  });
  check("a select's list opens under the field, from its start, at least as wide", Math.abs(placed.gap - 4) <= 1 && Math.abs(placed.start) <= 1 && placed.wider && placed.expanded === 'true', JSON.stringify(placed));
  await page.locator('#sky-list [aria-disabled="true"]').click({ force: true });
  check("a select's unavailable option does nothing", await page.locator('#sky-list').evaluate((el) => el.matches(':popover-open')));
  await page.locator('#sky-list [role="option"]', { hasText: 'Overcast' }).click();
  await page.waitForTimeout(50);
  const chosen = await page.evaluate(() => ({ text: document.querySelector('#sky .datum-select-value-text').textContent, open: document.getElementById('sky-list').matches(':popover-open'), expanded: document.getElementById('sky').getAttribute('aria-expanded') }));
  check("a select's option is chosen by a click, and the list closes", chosen.text === 'Overcast' && !chosen.open && chosen.expanded === 'false', JSON.stringify(chosen));
}

// The toggletip in plain HTML: a popover, and beside it a live region in the accessibility tree from
// the start, empty; a click opens and fills both with focus kept on the mark, its caret points at the
// glyph, Escape and Tab close it, hover opens it after 300 ms and closes it after the pointer leaves.
{
  const mark = page.getByRole('button', { name: 'More information: Ground' });
  const said = page.locator('[data-said-for="ground-help"]');
  const empty = { text: await said.textContent(), ...(await axOf('[data-said-for="ground-help"]')) };
  check("a toggletip's live region is empty before it opens", empty.text === '', JSON.stringify(empty));
  axCheck("a toggletip's live region is in the accessibility tree before it opens", empty.role === 'status' && !empty.ignored, JSON.stringify(empty));
  // WebKit focuses no button on a click, as Safari on macOS does not, and a press takes the focus off one that has
  // it (#63). There a click is checked to open it and take no focus into it, and it is then opened by its key, so
  // where Escape and Tab leave the focus is checked in every engine.
  if (engine === 'webkit') {
    await mark.click();
    await page.waitForSelector('#ground-help[data-open]');
    const clicked = await page.evaluate(() => ({ expanded: document.querySelector('[aria-controls="ground-help"]').getAttribute('aria-expanded'),
      intoTip: document.getElementById('ground-help').contains(document.activeElement) }));
    check('in WebKit a click opens it and takes no focus into it', clicked.expanded === 'true' && !clicked.intoTip, JSON.stringify(clicked));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('ground-help').matches(':popover-open'));
  }
  const open = async () => {
    if (engine === 'webkit') { await mark.focus(); await page.keyboard.press('Enter'); } else await mark.click();
  };
  await open();
  await page.waitForSelector('#ground-help[data-open]');
  check('opening says its text in that region', (await said.textContent()).startsWith('Ground height'), await said.textContent());
  const opened = await page.evaluate(() => {
    const button = document.querySelector('[aria-controls="ground-help"]');
    const tip = document.getElementById('ground-help');
    const caret = tip.querySelector('.datum-toggletip-caret').getBoundingClientRect();
    const b = button.getBoundingClientRect();
    const glyph = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    return { expanded: button.getAttribute('aria-expanded'), focus: document.activeElement === button, text: tip.textContent.trim(),
      placement: tip.dataset.placement, caretX: caret.left + caret.width / 2 - glyph.x,
      // The caret's tip, the top corner of the turned square, 2px under the 24px chip.
      caretTip: caret.top - glyph.y };
  });
  check(`${engine === 'webkit' ? 'Enter' : 'a click'} opens and fills it, and focus stays on the mark`, opened.expanded === 'true' && opened.focus && opened.text.startsWith('Ground height'), JSON.stringify(opened));
  check("its caret is under the glyph's centre, 2px clear of the chip", opened.placement === 'bottom' && Math.abs(opened.caretX) <= 1 && Math.abs(opened.caretTip - 14) <= 0.5, JSON.stringify(opened));
  await page.keyboard.press('Escape');
  // The popover's toggle event comes a task later.
  await page.waitForTimeout(50);
  const escaped = await page.evaluate(() => ({ text: document.getElementById('ground-help').textContent + document.querySelector('[data-said-for="ground-help"]').textContent, focus: document.activeElement.getAttribute('aria-controls') }));
  check('Escape closes and empties it, with focus on the mark', escaped.text === '' && escaped.focus === 'ground-help', JSON.stringify(escaped));
  await open();
  await page.waitForSelector('#ground-help[data-open]');
  await page.keyboard.press('Tab');
  const tabbed = await page.evaluate(() => ({ open: document.getElementById('ground-help').matches(':popover-open'), focus: document.activeElement.id }));
  check('Tab moves on past it, and it closes behind', !tabbed.open && tabbed.focus === 'alt', JSON.stringify(tabbed));
  // At this size the notice at rest covers most of the altitude field, so keyboard focus there lifts it
  // clear (#54), over the mark just above. Focus leaves the field before the pointer's turn.
  await page.waitForSelector('#notice[data-open]');
  const risen = await page.evaluate(() => {
    const n = document.getElementById('notice').getBoundingClientRect();
    return { lifted: document.getElementById('notice').hasAttribute('data-lift'), gap: Math.round(document.getElementById('alt').getBoundingClientRect().top - n.bottom) };
  });
  check('keyboard focus on the field the notice covers lifts it, its foot 8px above the field', risen.lifted && risen.gap === 8, JSON.stringify(risen));
  await page.locator('#alt').blur();
  check('and focus leaving the field lets it rest', await page.evaluate(() => !document.getElementById('notice').hasAttribute('data-lift')));
  const box = await mark.boundingBox();
  // The click left the pointer on the mark: away first, so coming back is an enter.
  await page.mouse.move(10, 400);
  const opensAfter = await timeAfterMove(page, '#ground-help:popover-open', true, box.x + box.width / 2, box.y + box.height / 2);
  check('hover opens it after 300 ms, not before', opensAfter !== null && opensAfter >= 290 && opensAfter < 2000, `${opensAfter} ms`);
  const closesAfter = await timeAfterMove(page, '#ground-help:popover-open', false, 10, 400);
  check('and it closes after the pointer leaves', closesAfter !== null && closesAfter >= 190 && closesAfter < 2000, `${closesAfter} ms`);
  await page.locator('#alt').blur();
}

// The consequence popover in plain HTML. Informing: under the checkbox, no focus taken, F6 to Undo and
// back ahead of the notice, closed by the next key; Undo puts the change back.
{
  await page.waitForSelector('#notice[data-open]');
  const box = page.locator('#buildings');
  const before = await axOf('#informing-said');
  axCheck("an informing consequence's live region is in the accessibility tree before it opens", before.role === 'status' && !before.ignored, JSON.stringify(before));
  // WebKit focuses no checkbox on a click, as Safari on macOS does not (#63): there it is turned over by Space,
  // with the focus on it, so F6, Tab and the next key start from it in every engine.
  const click = async () => {
    if (engine === 'webkit') { await box.focus(); await page.keyboard.press('Space'); } else await box.click();
  };
  await click();
  await page.waitForFunction(() => document.getElementById('informing-said').textContent !== '');
  const shown = await page.evaluate(() => {
    const pop = document.getElementById('informing').getBoundingClientRect();
    const label = document.getElementById('buildings').closest('label').getBoundingClientRect();
    const panel = document.querySelector('.overlay.datum-panel').getBoundingClientRect();
    return { focus: document.activeElement.id, gap: pop.top - label.bottom, start: pop.left - label.left,
      inStart: pop.left - panel.left, inEnd: panel.right - pop.right, width: pop.width };
  });
  // Start-aligned where its own width fits inside its region, the panel; where it does not, moved back
  // inside it, 8px from its end (decisions/0036, D15).
  check('an informing consequence opens under the checkbox, 4px clear, without taking focus, start-aligned or moved back 8px inside its panel',
    shown.focus === 'buildings' && Math.abs(shown.gap - 4) <= 1 && shown.inStart >= 7.5 && shown.inEnd >= 7.5
      && (Math.abs(shown.start) <= 1 || Math.abs(shown.inEnd - 8) <= 1), JSON.stringify(shown));
  await page.keyboard.press('F6');
  check('F6 goes to its Undo before the notice', await page.evaluate(() => document.activeElement.textContent === 'Undo'));
  await page.keyboard.press('F6');
  const back = await page.evaluate(() => ({ focus: document.activeElement.id, open: document.getElementById('informing').hasAttribute('data-open') }));
  check('F6 again goes back, and it stays open', back.focus === 'buildings' && back.open, JSON.stringify(back));
  await page.keyboard.press('Shift');
  const held = await page.evaluate(() => document.getElementById('informing').hasAttribute('data-open'));
  await page.keyboard.press('a');
  const gone = await page.evaluate(() => document.getElementById('informing').hasAttribute('data-open'));
  check('a modifier alone does not close it; the next key does', held && !gone, `${held} ${gone}`);
  await click();
  await click();
  await page.waitForSelector('#informing[data-open]');
  await page.keyboard.press('F6');
  await page.keyboard.press('Enter');
  const undone = await page.evaluate(() => ({ checked: document.getElementById('buildings').checked, open: document.getElementById('informing').hasAttribute('data-open'), focus: document.activeElement.id }));
  check('Undo puts it back, closes, and returns focus', undone.checked && !undone.open && undone.focus === 'buildings', JSON.stringify(undone));
  // Tab and Shift+Tab from Undo go back where F6 came from, and close it.
  for (const key of ['Tab', 'Shift+Tab']) {
    await click();
    await page.waitForSelector('#informing[data-open]');
    await page.keyboard.press('F6');
    await page.keyboard.press(key);
    const left = await page.evaluate(() => ({ focus: document.activeElement.id, open: document.getElementById('informing').hasAttribute('data-open') }));
    check(`${key} from Undo goes back to the checkbox, and closes it`, left.focus === 'buildings' && !left.open, JSON.stringify(left));
    await click();
  }
  // Closed, the region keeps the message a moment, then lets it go.
  await click();
  await page.waitForFunction(() => document.getElementById('informing-said').textContent !== '');
  await page.keyboard.press('Escape');
  const kept = await page.locator('#informing-said').textContent();
  await page.waitForTimeout(5200);
  const cleared = await page.locator('#informing-said').textContent();
  check('a closed message stays in its region a moment, then is cleared', kept !== '' && cleared === '', `${kept} | ${cleared}`);
  await click();
  await page.keyboard.press('Escape');

  // The menu by keyboard: one Tab stop, focus on its first item, arrows move, Space turns a checkbox
  // item over, Enter chooses.
  const options = page.getByRole('button', { name: 'Options' });
  await options.focus();
  // The popover's toggle event, which puts focus on the first item, comes a task later.
  const openMenu = async () => {
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('layers-menu').contains(document.activeElement));
  };
  await openMenu();
  // A menu button from its attributes alone (decisions/0070): the chevron after the label, and the open press.
  await page.waitForTimeout(200); // the background's transition
  const menuButton = await options.evaluate((el) => {
    const chevron = getComputedStyle(el, '::before');
    return { expanded: el.getAttribute('aria-expanded'), chevron: chevron.content, order: chevron.order,
      open: getComputedStyle(el).backgroundColor, pressed: getComputedStyle(el).getPropertyValue('--datum-surface-pressed').trim() };
  });
  const pressedColour = await page.evaluate((value) => { const probe = document.createElement('i'); probe.style.color = value; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }, menuButton.pressed);
  check('plain HTML menu button: aria-expanded follows the menu, the chevron is drawn last, and the open button is pressed',
    menuButton.expanded === 'true' && menuButton.chevron === '""' && menuButton.order === '1' && menuButton.open === pressedColour, JSON.stringify({ ...menuButton, pressedColour }));
  const first = await page.evaluate(() => ({ focus: document.activeElement.textContent, stops: [...document.querySelectorAll('#layers-menu [tabindex="0"]')].length }));
  await page.keyboard.press('ArrowDown');
  const moved = await page.evaluate(() => ({ focus: document.activeElement.textContent, stops: [...document.querySelectorAll('#layers-menu [tabindex="0"]')].map((el) => el.textContent) }));
  check('a menu opens on its first item, and the arrows move its one Tab stop', first.focus === 'Show labels' && first.stops === 1 && moved.focus === 'Show grid' && moved.stops.join() === 'Show grid', JSON.stringify({ first, moved }));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  const end = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press('Home');
  await page.keyboard.press(' ');
  await page.waitForTimeout(50);
  const turned = await page.evaluate(() => ({ checked: document.querySelector('#layers-menu [role="menuitemcheckbox"]').getAttribute('aria-checked'), open: document.getElementById('layers-menu').matches(':popover-open'), focus: document.activeElement.textContent }));
  check('End and Home reach the ends; Space turns a checkbox item over and closes the menu', end === 'Clear layers…' && turned.checked === 'false' && !turned.open && turned.focus === 'Options', JSON.stringify({ end, turned }));
  await openMenu();
  await page.keyboard.press(' ');
  await page.waitForTimeout(50);

  // Confirming: a non-modal dialog under the menu's trigger, starting on the action; Tab stays between
  // its two buttons; Escape is Cancel and returns focus to the trigger.
  await openMenu();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const asked = await page.evaluate(() => {
    const d = document.getElementById('confirming');
    const r = d.getBoundingClientRect();
    const o = document.querySelector('[popovertarget="layers-menu"]').getBoundingClientRect();
    const p = document.querySelector('.overlay.datum-panel').getBoundingClientRect();
    return { open: d.open, modal: d.matches(':modal'), focus: document.activeElement.textContent, gap: r.top - o.bottom,
      width: r.width, room: p.width - 16, inStart: r.left - p.left, inEnd: p.right - r.right };
  });
  // Options is at the end of its region, the panel, which is narrower than the question: it moves back
  // inside and narrows to the panel, 8px in on each side (decisions/0036, D15).
  check('Enter on a menu item asks: a non-modal dialog under the trigger, inside its panel and narrowed to it, starting on its action',
    asked.open && !asked.modal && asked.focus === 'Reset' && Math.abs(asked.gap - 4) <= 1 && Math.abs(asked.inEnd - 8) <= 1 && asked.inStart >= 7.5
      && asked.width <= asked.room + 0.5, JSON.stringify(asked));
  await page.keyboard.press('Tab');
  const one = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press('Tab');
  const two = await page.evaluate(() => document.activeElement.textContent);
  check('Tab stays between its two buttons', one === 'Cancel' && two === 'Reset', `${one} ${two}`);
  if (args.out) await page.screenshot({ path: resolve(args.out, 'vanilla-confirming.png') });
  await page.keyboard.press('Escape');
  const cancelled = await page.evaluate(() => ({ open: document.getElementById('confirming').open, focus: document.activeElement.textContent }));
  check('Escape is Cancel, and focus goes back to the trigger', !cancelled.open && cancelled.focus === 'Options', JSON.stringify(cancelled));
  // A click outside that comes without a press, and focus moving out, are Cancel too.
  for (const [how, act] of [['a click without a press', 'click'], ['focus moving out', 'focus']]) {
    await openMenu();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(50);
    await page.evaluate((a) => document.getElementById('alt')[a](), act);
    const out = await page.evaluate(() => document.getElementById('confirming').open);
    check(`${how} outside is Cancel`, !out);
    await options.focus();
  }
}

// The notice in plain HTML: in the page before its text, no focus taken, F6 in and back, Escape.
{
  // A fresh load, before the notice's second is up.
  const fresh = await page.context().newPage();
  await fresh.goto(url, { waitUntil: 'domcontentloaded' });
  const empty = await fresh.evaluate(() => {
    const n = document.getElementById('notice');
    return n.hasAttribute('data-open') ? 'already open' : n.querySelector('[role="status"]').textContent;
  });
  await fresh.close();
  check("a notice's live region is in the page, empty, before it opens", empty === '', empty);
  const field = page.locator('#alt');
  await field.focus();
  await page.waitForSelector('#notice[data-open]');
  const arrived = await page.evaluate(() => {
    const n = document.getElementById('notice');
    const r = n.getBoundingClientRect();
    const sources = document.querySelector('.overlay.sources').getBoundingClientRect();
    return { focus: document.activeElement.id, shadow: getComputedStyle(n).boxShadow, border: getComputedStyle(n).borderTopStyle,
      inside: r.right <= innerWidth && r.bottom <= innerHeight, clear: r.bottom <= sources.top };
  });
  check('a notice arrives without taking focus, above the sources, with a boundary and a shadow',
    arrived.focus === 'alt' && arrived.shadow.includes('16px') && arrived.border === 'solid' && arrived.inside && arrived.clear, JSON.stringify(arrived));
  await page.keyboard.press('F6');
  check('F6 moves to the notice', await page.evaluate(() => document.activeElement.textContent === 'Not now'));
  await page.keyboard.press('F6');
  check('F6 again goes back', await page.evaluate(() => document.activeElement.id === 'alt'));
  await page.keyboard.press('F6');
  await page.keyboard.press('Escape');
  const closed = await page.evaluate(() => ({ open: document.getElementById('notice').hasAttribute('data-open'), focus: document.activeElement.id }));
  check('Escape closes the notice and returns focus', !closed.open && closed.focus === 'alt', JSON.stringify(closed));
}

const faces = await page.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`))]);
check('the fonts load with no build step, including the semibold title', faces.includes('IBM Plex Sans 600') && faces.includes('IBM Plex Sans 400'), faces.join(', '));

// The workspace in plain HTML: placement, the centre's minimum and both spans come from CSS alone.
{
  const plain = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  plain.on('pageerror', (e) => errors.push(String(e)));
  await plain.goto(url.replace('vanilla.html', 'workspace.html'));
  await plain.waitForLoadState('networkidle');
  const boxes = () => plain.evaluate(() => Object.fromEntries(['#ws-start', '.datum-workspace-centre', '.datum-workspace-surface', '.datum-rail[data-dock="end"]', '#ws-bottom']
    .map((s) => [s, document.querySelector(s).getBoundingClientRect().toJSON()])));
  let b = await boxes();
  check('workspace: the start dock asks for its default, and gets it', Math.round(b['#ws-start'].width) === 224, `${b['#ws-start'].width}`);
  check('workspace: a closed dock leaves its rail at the edge', b['.datum-rail[data-dock="end"]'].left > b['.datum-workspace-centre'].right);
  check('workspace: the bottom dock runs between the side docks', Math.abs(b['#ws-bottom'].left - b['.datum-workspace-centre'].left) < 1 && b['#ws-bottom'].top >= b['.datum-workspace-centre'].bottom + 7);
  await plain.evaluate(() => { document.querySelector('#workspace').dataset.bottomSpan = 'full'; });
  b = await boxes();
  check('workspace: full runs it under the side docks', b['#ws-bottom'].left <= b['#ws-start'].left + 1 && b['#ws-start'].bottom <= b['#ws-bottom'].top);
  await plain.evaluate(() => document.querySelector('#workspace').style.setProperty('--datum-workspace-start-size', '60rem'));
  b = await boxes();
  check('workspace: a size that would squeeze the centre stops at its minimum', b['.datum-workspace-surface'].width >= 575, `${b['.datum-workspace-surface'].width}`);
  // A stacked dock and a menu bar, from CSS alone.
  await plain.evaluate(() => document.querySelector('#workspace').style.removeProperty('--datum-workspace-start-size'));
  const stack = await plain.evaluate(() => Object.fromEntries(['#ws-layers', '#ws-start .datum-splitter', '#ws-sources', '#ws-legend-rail', '#ws-start']
    .map((s) => [s, document.querySelector(s).getBoundingClientRect().toJSON()])));
  check('workspace: a stacked view someone sized gets that size', Math.round(stack['#ws-layers'].height) === 192, `${stack['#ws-layers'].height}`);
  check('workspace: stacked blocks are 8px apart, with the splitter on the seam',
    Math.abs(stack['#ws-sources'].top - stack['#ws-layers'].bottom - 8) < 0.6 && Math.abs(stack['#ws-start .datum-splitter'].top - stack['#ws-layers'].bottom) < 0.6
    && Math.abs(stack['#ws-legend-rail'].top - stack['#ws-sources'].bottom - 8) < 0.6, `${stack['#ws-sources'].top - stack['#ws-layers'].bottom}`);
  check('workspace: the last view takes the rest, and the stack fills the dock', Math.abs(stack['#ws-legend-rail'].bottom - stack['#ws-start'].bottom) < 0.6 && stack['#ws-sources'].height > 128);
  const title = await plain.evaluate(() => {
    const item = document.querySelector('.datum-menubar-item');
    return item.getBoundingClientRect().left + parseFloat(getComputedStyle(item).paddingLeft);
  });
  check('menu bar: the text of a title sits on the 12px inset of the frame', Math.abs(title - 12) < 0.6, `${title}`);
  await plain.locator('.datum-menubar-item').first().click();
  check('menu bar: a native popover opens its menu, and a submenu item draws its mark', await plain.locator('#file-menu').evaluate((el) =>
    el.matches(':popover-open') && getComputedStyle(el.querySelector('[aria-haspopup]'), '::after').content !== 'none'));
  if (args.out) await plain.screenshot({ path: resolve(args.out, 'workspace-menu.png') });
  await plain.keyboard.press('Escape');
  if (args.out) await plain.screenshot({ path: resolve(args.out, 'workspace.png') });
  await plain.context().close();
}

// --- The status bar: buttons, progress and the message slot, with the page's own script ---
{
  const fresh = await page.context().newPage();
  await fresh.goto(url, { waitUntil: 'domcontentloaded' });
  const empty = await fresh.evaluate(() => ({ text: document.getElementById('status-message').textContent, action: !!document.querySelector('.datum-statusbar-message > .datum-statusbar-button') }));
  await fresh.close();
  const region = await axOf('#status-message');
  check("a status bar's message region is empty, with no action, before anything is said", empty.text === '' && !empty.action, JSON.stringify(empty));
  axCheck("a status bar's message region is in the accessibility tree before anything is said", region.role === 'status' && !region.ignored, JSON.stringify(region));
  const bar = () => page.evaluate(() => {
    const el = document.getElementById('statusbar');
    const tilesButton = document.getElementById('tiles-button');
    const text = document.getElementById('status-message');
    const action = el.querySelector('.datum-statusbar-message > .datum-statusbar-button');
    const warning = document.getElementById('offline-button');
    return {
      height: el.getBoundingClientRect().height, bottom: innerHeight - el.getBoundingClientRect().bottom,
      clear: Math.min(...[...document.querySelectorAll('.overlay.sources, .overlay.bottom')].map((o) => el.getBoundingClientRect().top - o.getBoundingClientRect().bottom)),
      buttons: [...el.querySelectorAll('.datum-statusbar-button')].map((b) => b.getBoundingClientRect().height),
      width: tilesButton.getBoundingClientRect().width, count: document.getElementById('tiles-count').textContent,
      track: tilesButton.querySelector('.datum-progress-track').getAttribute('aria-hidden'), roles: tilesButton.querySelectorAll('[role]').length,
      expanded: tilesButton.getAttribute('aria-expanded'), said: text.textContent, nodes: text.children.length,
      action: action ? { text: action.textContent, outside: !text.contains(action) } : null,
      glyph: getComputedStyle(warning, '::before').content !== 'none', focus: document.activeElement.id || document.activeElement.textContent.trim(),
    };
  });
  const rest = await bar();
  check('a status bar is 24px on the bottom edge, its buttons 24px, and the overlays stand 12px clear of it',
    rest.height === 24 && rest.bottom === 0 && rest.buttons.every((h) => h === 24) && rest.clear === 12, JSON.stringify(rest));
  check("a status-bar button's count is in its name, its track is hidden with no role, and a tone draws its glyph inside",
    (await page.getByRole('button', { name: 'Tiles 182 of 240 loaded', exact: true }).count()) === 1 && rest.track === 'true' && rest.roles === 0 && rest.glyph
    && (await page.getByRole('button', { name: '1 source offline', exact: true }).count()) === 1, JSON.stringify(rest));
  await page.locator('#tiles-button').focus();
  await page.keyboard.press('Enter');
  // The popover's toggle event, which sets aria-expanded, is queued after the change.
  await page.waitForTimeout(100);
  const opened = await bar();
  await page.locator('#tiles-more').click();
  await page.waitForTimeout(100);
  const loaded = await bar();
  check('a status-bar button is expanded while its popover is open, and takes focus back', opened.expanded === 'true' && loaded.expanded === 'false' && loaded.focus === 'tiles-button', JSON.stringify({ opened: opened.expanded, loaded }));
  check('the count changes and the button keeps its width', loaded.count === '202 of 240 loaded' && Math.abs(loaded.width - rest.width) <= 0.01, `${rest.width} ${loaded.width}`);
  check('the message is said as one new element, with Undo outside the live region',
    loaded.said === 'Loaded 20 tiles' && loaded.nodes === 1 && loaded.action?.text === 'Undo' && loaded.action.outside, JSON.stringify(loaded));
  await page.locator('.datum-statusbar-message > .datum-statusbar-button').focus();
  await page.keyboard.press('Enter');
  const undone = await bar();
  check('Undo puts the count back, is replaced by the next message, and focus moves to the message',
    undone.count === '182 of 240 loaded' && undone.said === 'Undone' && undone.action === null && undone.focus === 'status-message', JSON.stringify(undone));
  const quiet = await page.evaluate(() => document.getElementById('status-message').getAttribute('aria-live'));
  await page.locator('#tiles-button').click();
  await page.locator('#tiles-more').click();
  const live = await page.evaluate(() => document.getElementById('status-message').getAttribute('aria-live'));
  check('the message focus moves to is not said by the region as well (aria-live off), and the next one is',
    quiet === 'off' && live === null, JSON.stringify({ quiet, live }));
}

// --- Unavailable controls that say why (decisions/0038), with the page's own script ---
{
  /** Name, description and disabled, as Chromium's accessibility tree has them. */
  const axAll = async (selector) => {
    if (!cdp) return {};
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    const node = nodes[0];
    const prop = (name) => node?.properties?.find((p) => p.name === name)?.value?.value;
    return { role: node?.role?.value, name: node?.name?.value, description: node?.description?.value, disabled: prop('disabled'), ignored: !!node?.ignored };
  };
  const tip = () => page.evaluate(() => {
    const el = document.getElementById('reason-tip');
    return el.matches(':popover-open') ? { text: el.textContent, hidden: el.getAttribute('aria-hidden'), ...el.getBoundingClientRect().toJSON() } : null;
  });
  const said = (id) => page.evaluate((id) => document.querySelector(`[data-said-for="${id}"]`).textContent, id);
  const rect = (selector) => page.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), selector);

  const exportAx = await axAll('#export');
  axCheck('an unavailable button is disabled in the accessibility tree, named by its label and described by its reason',
    exportAx.role === 'button' && exportAx.name === 'Export view…' && exportAx.description === 'Wait for the tiles to finish loading' && exportAx.disabled === true, JSON.stringify(exportAx));
  check('its polite region is in the page, empty, and nothing shows', (await said('export')) === '' && (await tip()) === null);

  // The pointer: 300 ms of rest opens it, it stays on its text, and it goes 200 ms after leaving both.
  const button = await rect('#export');
  const opensAfter = await timeAfterMove(page, '#reason-tip:popover-open', true, button.x + button.width / 2, button.y + button.height / 2);
  const hovered = await tip();
  check('resting the pointer on it opens its reason after 300 ms, not before', opensAfter !== null && opensAfter >= 290 && opensAfter < 2000 && hovered?.text === 'Wait for the tiles to finish loading', JSON.stringify({ opensAfter, hovered }));
  check('the reason is centred under the button, 4px clear, and hidden from assistive technology',
    hovered && Math.abs(hovered.top - button.bottom - 4) <= 0.5 && Math.abs(hovered.left + hovered.width / 2 - (button.left + button.width / 2)) <= 1 && hovered.hidden === 'true' && (await said('export')) === '', JSON.stringify({ hovered, button }));
  await page.mouse.move(hovered.left + hovered.width / 2, hovered.top + hovered.height / 2, { steps: 4 });
  await page.waitForTimeout(350);
  const onText = await tip();
  const closesAfter = await timeAfterMove(page, '#reason-tip:popover-open', false, 640, 400);
  check('it stays while the pointer is on its text, and closes after the pointer leaves both', onText !== null && closesAfter !== null && closesAfter >= 190 && closesAfter < 2000, `${closesAfter} ms`);

  // The keyboard: focus opens it, Enter pins it and says it, Escape closes it and goes no further.
  await page.locator('#export').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const focused = await tip();
  await page.keyboard.press('Enter');
  const pressed = { tip: await tip(), said: await said('export') };
  await page.keyboard.press('Escape');
  const escaped = { tip: await tip(), said: await said('export'), focus: await page.evaluate(() => document.activeElement.id) };
  check('keyboard focus opens it, Enter says it in the polite region, and Escape closes it with focus on the button',
    focused?.text === 'Wait for the tiles to finish loading' && pressed.tip !== null && pressed.said === 'Wait for the tiles to finish loading' && escaped.tip === null && escaped.said === '' && escaped.focus === 'export',
    JSON.stringify({ focused: !!focused, pressed, escaped }));

  // The checkbox: a click on its label is cancelled, and the reason is under the whole row.
  const flood = await axAll('#flood');
  await page.locator('#flood + span').click({ force: true });
  const box = await page.evaluate(() => ({ checked: document.getElementById('flood').checked, focus: document.activeElement.id }));
  const under = await tip();
  const row = await rect('label:has(> #flood)');
  axCheck('an unavailable checkbox is a disabled, checked checkbox described by its reason', flood.role === 'checkbox' && flood.disabled === true && flood.description.startsWith('Flood depth cannot'), JSON.stringify(flood));
  check('a click on its label leaves it checked, moves focus to the box, and says why under the row',
    box.checked && box.focus === 'flood' && under?.text.startsWith('Flood depth cannot') && Math.abs(under.top - row.bottom - (await page.locator('#flood').evaluate((el) => el.matches(':focus-visible')) ? 8 : 4)) <= 0.5 && (await said('flood')).startsWith('Flood depth cannot'), JSON.stringify({ box, under, row }));
  check('the reason stays inside the window', under.left >= 0 && under.right <= 1280, `${under.left} ${under.right}`);
  await page.keyboard.press(' ');
  check('Space leaves it checked too', await page.evaluate(() => document.getElementById('flood').checked));

  // A table row that cannot be used now (#298): disabled in the tree, described by its reason; keyboard focus shows the
  // reason under the row's name, from its start; Enter says it in the polite region; Escape closes it.
  const night = await axAll('#night-lights');
  axCheck('an unavailable table row is a disabled row described by its reason', night.role === 'row' && night.disabled === true && night.description === 'Licence not accepted yet', JSON.stringify(night));
  await page.locator('#night-lights').focus();
  const nightTip = await tip();
  const nightName = await rect('#night-lights [role="rowheader"]');
  await page.keyboard.press('Enter');
  const nightSaid = await said('night-lights');
  await page.keyboard.press('Escape');
  check('keyboard focus on it shows its reason under the row\'s name, Enter says it, and Escape closes it',
    nightTip?.text === 'Licence not accepted yet' && Math.abs(nightTip.left - nightName.left) <= 1 && nightTip.top >= nightName.bottom && nightSaid === 'Licence not accepted yet' && (await tip()) === null,
    JSON.stringify({ nightTip, nightName, nightSaid }));

  // The unavailable radio (decisions/0072): an arrow onto it focuses it and shows its reason, which its
  // description already says, so the polite region stays quiet; Space says it. The choice stays where it was.
  // In view first: a scroll that moves it closes its reason, as for any control.
  await page.locator('fieldset:has(#label-route)').scrollIntoViewIfNeeded();
  await page.locator('#label-zoomed').focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  const arrowed = { focus: await page.evaluate(() => document.activeElement.id), tip: (await tip())?.text, said: await said('label-route'),
    zoomed: await page.evaluate(() => document.getElementById('label-zoomed').checked) };
  await page.keyboard.press(' ');
  await page.waitForTimeout(100);
  const spaced = { said: await said('label-route'), route: await page.evaluate(() => document.getElementById('label-route').checked) };
  await page.keyboard.press('Escape');
  check('an arrow onto an unavailable radio shows its reason and does not say it again; Space says it; the choice stays',
    arrowed.focus === 'label-route' && arrowed.tip === 'No route is planned through this place' && arrowed.said === '' && arrowed.zoomed
      && spaced.said === 'No route is planned through this place' && !spaced.route, JSON.stringify({ arrowed, spaced }));

  // One at a time: a toggletip opening closes the reason, and a reason opening closes the toggletip.
  await page.locator('[aria-controls="ground-help"]').click();
  await page.waitForTimeout(100);
  const withToggletip = { reason: await tip(), toggletip: await page.locator('#ground-help').evaluate((el) => el.matches(':popover-open')) };
  await page.locator('#export').click({ force: true });
  await page.waitForTimeout(100);
  const withReason = { reason: (await tip())?.text, toggletip: await page.locator('#ground-help').evaluate((el) => el.matches(':popover-open')) };
  check('one at a time: a toggletip closes the reason, and a reason closes the toggletip',
    withToggletip.reason === null && withToggletip.toggletip && withReason.reason === 'Wait for the tiles to finish loading' && !withReason.toggletip, JSON.stringify({ withToggletip, withReason }));
  await page.keyboard.press('Escape');

  // The menu item: chosen, the reason is beside the menu and the menu stays; Escape in order.
  // The pointer is still on the button it clicked: off it, or its reason opens when the menu's goes.
  await page.mouse.move(640, 400);
  await page.getByRole('button', { name: 'Options' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('layers-menu').contains(document.activeElement));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const reached = await page.evaluate(() => document.activeElement?.id);
  const item = await axAll('#paste-style');
  const region = await axAll('#layers-menu-said');
  const atOnce = await tip();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  const chosen = await tip();
  const menu = await rect('#layers-menu');
  const itemBox = await rect('#paste-style');
  const menuSaid = await page.locator('#layers-menu-said').textContent();
  check('an unavailable menu item is reached by the arrows', reached === 'paste-style', reached);
  axCheck('an unavailable menu item is named by its label alone and described by its reason, and its region is in the tree',
    item.role === 'menuitem' && item.name === 'Paste layer style' && item.description === 'No layer style has been copied' && item.disabled === true && region.role === 'status' && !region.ignored, JSON.stringify({ item, region }));
  // The menu is at the window's end, so the reason goes to its start side, on one line, not squeezed.
  check('chosen, it shows its reason beside the menu, level with the item, 4px clear, inside the window, and the menu stays',
    atOnce === null && chosen?.text === 'No layer style has been copied' && Math.abs(chosen.top - itemBox.top) <= 0.5 && chosen.height <= 28
      && (Math.abs(menu.left - chosen.right - 4) <= 0.5 || Math.abs(chosen.left - menu.right - 4) <= 0.5) && chosen.left >= 0 && chosen.right <= 1280
      && await page.locator('#layers-menu').evaluate((el) => el.matches(':popover-open')), JSON.stringify({ atOnce, chosen, menu, itemBox }));
  check('and says it in the polite region inside the menu\'s popover', menuSaid === 'No layer style has been copied', menuSaid);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  const afterOne = { tip: await tip(), open: await page.locator('#layers-menu').evaluate((el) => el.matches(':popover-open')), focus: await page.evaluate(() => document.activeElement.id) };
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(50);
  const movedOn = await tip();
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(400);
  const rested = await tip();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  const afterRest = { tip: await tip(), open: await page.locator('#layers-menu').evaluate((el) => el.matches(':popover-open')), focus: await page.evaluate(() => document.activeElement.textContent) };
  check('the first Escape closes a chosen reason and keeps the menu, with focus on the item', afterOne.tip === null && afterOne.open && afterOne.focus === 'paste-style', JSON.stringify(afterOne));
  check('an arrow key moves on and closes it; resting on the item 300 ms shows it; the first Escape closes that one too and keeps the menu (WCAG 1.4.13)',
    movedOn === null && rested?.text === 'No layer style has been copied' && afterRest.tip === null && afterRest.open && afterRest.focus.includes('Paste layer style'), JSON.stringify({ movedOn, rested: !!rested, afterRest }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  check('the next Escape closes the menu, and focus returns to its button',
    !(await page.locator('#layers-menu').evaluate((el) => el.matches(':popover-open'))) && (await page.evaluate(() => document.activeElement.textContent)) === 'Options');

  // A press on the reason's own text, to select it or by touch to keep it, does not close it.
  await page.locator('#export').click({ force: true });
  await page.waitForTimeout(100);
  const pinnedTip = await tip();
  await page.mouse.click(pinnedTip.left + 10, pinnedTip.top + pinnedTip.height / 2);
  await page.waitForTimeout(150);
  const kept = await tip();
  await page.mouse.click(640, 500);
  await page.waitForTimeout(100);
  check('a press on a pinned reason\'s own text keeps it, and the next press outside closes it', kept?.text === 'Wait for the tiles to finish loading' && (await tip()) === null, JSON.stringify({ kept: !!kept }));

  // Narrow, right to left, and without the popover API or anchor positioning: a page of its own each.
  const reasons = async (options, init) => {
    const view = await (await browser.newContext(options)).newPage();
    if (init) await view.addInitScript(init);
    await view.goto(url);
    const shown = async (id) => {
      await view.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await view.locator(`#${id}`).focus();
      await view.keyboard.press(' ');
      await view.waitForTimeout(150);
      return view.evaluate((id) => {
        const el = document.getElementById('reason-tip');
        const control = document.getElementById(id);
        const hit = control.closest('label') ?? control;
        const style = getComputedStyle(el);
        return { visible: style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().width > 0, text: el.textContent, ...el.getBoundingClientRect().toJSON(),
          // 4px, and 8px while the control shows its focus ring: what is left once that is taken off.
          under: el.getBoundingClientRect().top - hit.getBoundingClientRect().bottom - (control.matches(':focus-visible') ? 4 : 0), window: document.documentElement.clientWidth };
      }, id);
    };
    const result = { export: await shown('export'), flood: await shown('flood') };
    await view.keyboard.press('Escape');
    await view.mouse.move(2, 2);
    await view.getByRole('button', { name: 'Options' }).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await view.getByRole('button', { name: 'Options' }).focus();
    await view.keyboard.press('Enter');
    await view.waitForTimeout(150);
    await view.locator('#paste-style').focus();
    await view.keyboard.press('Enter');
    await view.waitForTimeout(150);
    result.menu = await view.evaluate(() => {
      const el = document.getElementById('reason-tip');
      const menu = document.getElementById('layers-menu').getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return { visible: style.display !== 'none' && box.width > 0, left: box.left, right: box.right, top: box.top, bottom: box.bottom, menuLeft: menu.left, menuRight: menu.right, menuTop: menu.top, menuBottom: menu.bottom,
        over: box.left < menu.right && box.right > menu.left && box.top < menu.bottom && box.bottom > menu.top, window: document.documentElement.clientWidth };
    });
    await view.context().close();
    return result;
  };
  const inside = (box) => box.visible && box.left >= 0 && box.right <= box.window;

  const narrow = await reasons({ viewport: { width: 320, height: 800 } });
  check('at 320px a button\'s and a checkbox\'s reason are inside the window, under their control', inside(narrow.export) && inside(narrow.flood) && Math.abs(narrow.export.under - 4) <= 0.5 && Math.abs(narrow.flood.under - 4) <= 0.5, JSON.stringify(narrow));
  check('at 320px a menu item\'s reason is inside the window and not over its menu', inside(narrow.menu) && !narrow.menu.over, JSON.stringify(narrow.menu));

  const rtl = await reasons({ viewport: { width: 1280, height: 800 } }, () => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.dir = 'rtl'; }); });
  check('right to left: a menu item\'s reason is 4px clear of its menu, inside the window, and the others are under their controls',
    inside(rtl.menu) && !rtl.menu.over && (Math.abs(rtl.menu.left - rtl.menu.menuRight - 4) <= 0.5 || Math.abs(rtl.menu.menuLeft - rtl.menu.right - 4) <= 0.5) && inside(rtl.export) && Math.abs(rtl.export.under - 4) <= 0.5, JSON.stringify(rtl));

  const plain = await reasons({ viewport: { width: 1280, height: 800 } }, () => {
    delete HTMLElement.prototype.showPopover;
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args) => (String(args[0]).includes('position-area') || String(args[0]).includes('anchor') ? false : supports(...args));
  });
  check('without the popover API and anchor positioning the reason is still shown, readable, inside the window and under its control',
    inside(plain.export) && plain.export.text === 'Wait for the tiles to finish loading' && Math.abs(plain.export.under - 4) <= 1 && inside(plain.flood) && Math.abs(plain.flood.under - 4) <= 1, JSON.stringify(plain));
  check('and a menu item\'s reason is shown inside the window, not over its menu', inside(plain.menu) && !plain.menu.over, JSON.stringify(plain.menu));
}

// A section in each form (decisions/0041): the button form with a toggletip after its title, and <details>,
// with the page's own script.
{
  const plainPage = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  plainPage.on('pageerror', (e) => errors.push(String(e)));
  await plainPage.goto(url);
  await plainPage.evaluate(() => document.fonts.ready);
  const header = plainPage.locator('button.datum-section-header[aria-controls="views-body"]');
  // A press at the row's end: in this narrow panel the mark is at the header's centre, and takes a press there.
  const pressHeader = async () => { const b = await header.boundingBox(); await plainPage.mouse.click(b.x + b.width - 8, b.y + b.height / 2); };
  const mark = plainPage.getByRole('button', { name: 'More information: Saved views' });
  let nodes = [];
  if (engine === 'chromium') {
    const session = await plainPage.context().newCDPSession(plainPage);
    const { root } = await session.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'button.datum-section-header[aria-controls="views-body"]' });
    ({ nodes } = await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: true }));
  }
  const button = nodes.find((n) => n.role?.value === 'button');
  const heading = nodes.find((n) => n.nodeId === button?.parentId);
  axCheck('a button-form section: a level 3 heading holding a button named by the title alone, expanded',
    button?.name?.value === 'Saved views' && heading?.role?.value === 'heading' && heading?.name?.value === 'Saved views'
      && button?.properties?.find((p) => p.name === 'expanded')?.value.value === true, JSON.stringify({ button: button?.name?.value, heading: heading?.name?.value }));
  const same = await plainPage.evaluate(() => {
    const text = (node, row) => { const r = document.createRange(); r.selectNodeContents(node); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top - row.getBoundingClientRect().top }; };
    const label = text(document.getElementById('views-title'), document.querySelector('.overlay.start .datum-section-header-row'));
    const summary = text(document.querySelector('.overlay.start summary'), document.querySelector('.overlay.start summary'));
    const rows = [document.querySelector('.overlay.start .datum-section-header-row'), document.querySelector('.overlay.start summary')].map((r) => r.getBoundingClientRect().height);
    return { label, summary, rows };
  });
  check('both forms put the title at one x, as high in their row, and are as tall',
    same.label.x === same.summary.x && same.label.y === same.summary.y && same.rows[0] === same.rows[1], JSON.stringify(same));
  await mark.click();
  await plainPage.waitForSelector('#views-help[data-open]');
  check('a click on the mark opens its text and leaves the section open',
    await mark.getAttribute('aria-expanded') === 'true' && await header.getAttribute('aria-expanded') === 'true'
      && (await plainPage.locator('[data-said-for="views-help"]').textContent()).startsWith('A saved view'));
  await plainPage.keyboard.press('Escape');
  await pressHeader();
  check('a click on the header closes it, with its body hidden until found',
    await header.getAttribute('aria-expanded') === 'false' && await plainPage.locator('#views-body').getAttribute('hidden') === 'until-found');
  await header.focus();
  await plainPage.keyboard.press('Tab');
  const first = await plainPage.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await plainPage.keyboard.press('Tab');
  const second = await plainPage.evaluate(() => document.activeElement.tagName);
  check('closed, Tab goes header, mark, then the next section\'s summary', first === 'More information: Saved views' && second === 'SUMMARY', `${first}, ${second}`);
  await header.focus();
  await plainPage.keyboard.press('Enter');
  check('Enter on the header opens it again', await header.getAttribute('aria-expanded') === 'true' && await plainPage.locator('#views-body').getAttribute('hidden') === null);
  await pressHeader();
  const closed = await header.getAttribute('aria-expanded');
  await plainPage.locator('#views-body').evaluate((body) => body.dispatchEvent(new Event('beforematch')));
  check('find in page opens a closed one (its beforematch)', closed === 'false' && await header.getAttribute('aria-expanded') === 'true' && await plainPage.locator('#views-body').getAttribute('hidden') === null);
  await plainPage.context().close();
}

// A multi-line field in plain HTML (decisions/0042): a text area with its own box and no grip, growing a
// line at a time from 3 lines to 10 and then scrolling, its first line where an input's text sits, and its
// label's mark ending on the box's top edge (#50).
{
  const prose = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  prose.on('pageerror', (e) => errors.push(String(e)));
  await prose.goto(url);
  await prose.evaluate(() => document.fonts.ready);
  const area = prose.getByRole('textbox', { name: 'Note' });
  const shape = await area.evaluate((el) => {
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight);
    const control = parseFloat(cs.getPropertyValue('--datum-control-height'));
    const heights = [];
    for (let lines = 1; lines <= 12; lines += 1) {
      el.value = Array.from({ length: lines }, (_, i) => `Line ${i + 1}`).join('\n');
      heights.push(el.getBoundingClientRect().height);
    }
    const scrolls = el.scrollHeight > el.clientHeight;
    el.value = '';
    el.style.setProperty('--datum-textarea-rows', '1');
    const one = el.getBoundingClientRect().height;
    el.style.removeProperty('--datum-textarea-rows');
    return { lh, control, resize: cs.resize, heights: heights.map(Math.round), scrolls, one, empty: el.getBoundingClientRect().height,
      description: document.getElementById(el.getAttribute('aria-describedby')).textContent };
  });
  const rise = shape.heights.slice(3, 10).map((h, i) => h - shape.heights[i + 2]);
  check('a text area keeps 3 lines empty, grows a line at a time to 10, then scrolls, with no resize grip',
    shape.resize === 'none' && Math.round(shape.empty) === shape.control + 2 * shape.lh && rise.every((d) => d === shape.lh)
      && shape.heights[9] === shape.heights[11] && shape.heights[9] === shape.control + 9 * shape.lh && shape.scrolls, JSON.stringify(shape));
  check('one line of it is exactly one control tall', shape.one === shape.control, `${shape.one} ${shape.control}`);
  check('its hint is its description', shape.description.startsWith('Plain text'), shape.description);
  const mark = await prose.evaluate(() => {
    const button = document.querySelector('[aria-controls="note-help"]');
    const b = button.getBoundingClientRect();
    const box = document.getElementById('place-note').getBoundingClientRect();
    const label = document.querySelector('label[for="place-note"]').getBoundingClientRect();
    return { hitToBox: Math.round((box.top - b.bottom) * 100) / 100, offLabel: b.left >= label.right - 0.5 };
  });
  check("the label's mark ends on the box's top edge, and starts at the label's end", mark.hitToBox >= 0 && mark.hitToBox <= 0.5 && mark.offLabel, JSON.stringify(mark));
  // A segmented control's shown legend with a mark (#247): hung over the choice as over a field, and the group is
  // named by the legend's text alone, in Chromium's own accessibility tree.
  const legend = await prose.evaluate(() => {
    const button = document.querySelector('[aria-controls="quality-help"]');
    const b = button.getBoundingClientRect();
    const box = button.closest('fieldset').querySelector('.datum-segmented').getBoundingClientRect();
    return { hitToBox: Math.round((box.top - b.bottom) * 100) / 100, hit: b.height };
  });
  let groupName = null;
  if (engine === 'chromium') {
    const session = await prose.context().newCDPSession(prose);
    await session.send('DOM.enable');
    const { root } = await session.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'fieldset[aria-labelledby="quality-label"]' });
    groupName = nodeId ? (await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0]?.name?.value : null;
  }
  check("a segmented control's legend mark ends on the choice's top edge", legend.hitToBox >= 0 && legend.hitToBox <= 0.5 && legend.hit === 24, JSON.stringify(legend));
  axCheck("a segmented control's group is named by the legend's text", groupName === 'Quality', String(groupName));
  await prose.context().close();
}

// The notice and a press (#54): a press holds back only what the pointer causes. Keyboard focus during
// a press still lifts it; a modifier alone measures nothing; a press whose release never reaches the
// page ends when the window loses focus.
{
  const held = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  held.on('pageerror', (e) => errors.push(String(e)));
  await held.goto(url);
  await held.waitForSelector('#notice[data-open]');
  await held.evaluate(() => document.fonts.ready);
  const lifted = () => held.evaluate(() => document.getElementById('notice').hasAttribute('data-lift'));
  await held.evaluate(() => {
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.querySelector('[aria-controls="ground-help"]').focus();
  });
  await held.keyboard.press('Tab');
  const during = { focus: await held.evaluate(() => document.activeElement.id), lifted: await lifted() };
  check('during a press, Tab to the field the notice covers still lifts it', during.focus === 'alt' && during.lifted, JSON.stringify(during));
  await held.evaluate(() => document.getElementById('alt').blur());
  const kept = await lifted();
  await held.keyboard.press('Shift');
  const shifted = await lifted();
  check('and the press holds it while focus leaves by script, and Shift alone measures nothing', kept && shifted, JSON.stringify({ kept, shifted }));
  await held.evaluate(() => dispatchEvent(new Event('blur')));
  await held.waitForTimeout(50);
  check('a press lost without a release ends when the window loses focus, and it rests', !(await lifted()));
  await held.context().close();
}

// The notice in a short window (#54). A Tab walk through the page at 640 by 400 and at 320 by 256 meets
// no control the notice hides entirely: there it sits low, with room to rise clear. Each point of a 9 by
// 9 grid over the focused control that is in the window is tested for the notice on top.
{
  const short = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
  short.on('pageerror', (e) => errors.push(String(e)));
  const coverage = () => short.evaluate(() => {
    const el = document.activeElement;
    const notice = document.getElementById('notice');
    const r = el.getBoundingClientRect();
    let under = 0;
    let shown = 0;
    for (let i = 0; i < 9; i += 1) for (let j = 0; j < 9; j += 1) {
      const x = r.left + (r.width * (i + 0.5)) / 9;
      const y = r.top + (r.height * (j + 0.5)) / 9;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      shown += 1;
      const top = document.elementFromPoint(x, y);
      if (top && notice.contains(top)) under += 1;
    }
    const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40);
    return { name, under, shown, body: el === document.body, inside: notice.contains(el), lift: notice.style.getPropertyValue('--datum-notice-lift') || '0' };
  });
  const walk = async () => {
    // From the top: Firefox starts the next Tab where the focus last was, blurred or not, so the selection is put
    // at the page's start, which every engine starts from (#63).
    await short.evaluate(() => {
      for (const e of document.querySelectorAll('[data-walked]')) e.removeAttribute('data-walked');
      document.activeElement?.blur?.();
      getSelection().collapse(document.body, 0);
    });
    const hidden = [];
    let stops = 0;
    for (let k = 0; k < 80; k += 1) {
      await short.keyboard.press('Tab');
      // WebKit scrolls the focused control into view a frame or more after the key (#63), and the notice follows
      // it: measured once the control has kept its box for three frames, or 1s.
      await short.evaluate(() => new Promise((done) => {
        const until = performance.now() + 1000;
        let last = '';
        let same = 0;
        const look = () => {
          const box = JSON.stringify(document.activeElement.getBoundingClientRect());
          same = box === last ? same + 1 : 0;
          last = box;
          if (same >= 3 || performance.now() > until) done();
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }));
      const again = await short.evaluate(() => { const e = document.activeElement; if (e.hasAttribute('data-walked')) return true; e.setAttribute('data-walked', ''); return false; });
      if (again) break;
      const c = await coverage();
      if (c.body || c.inside) continue;
      stops += 1;
      if (c.under > 0 && c.under === c.shown) hidden.push(c);
    }
    return { stops, hidden };
  };
  await short.goto(url);
  await short.waitForSelector('#notice[data-open]');
  await short.evaluate(() => document.fonts.ready);
  const at640 = await walk();
  check('at 640 by 400 a Tab walk meets no control the notice hides entirely', at640.stops > 15 && at640.hidden.length === 0, JSON.stringify(at640));
  await short.setViewportSize({ width: 320, height: 256 });
  const at320 = await walk();
  check('at 320 by 256 a Tab walk meets no control the notice hides entirely', at320.stops > 15 && at320.hidden.length === 0, JSON.stringify(at320));
  await short.evaluate(() => document.activeElement?.blur?.());
  const fits = await short.evaluate(() => { const n = document.getElementById('notice').getBoundingClientRect(); return { top: Math.round(n.top), bottom: Math.round(n.bottom) }; });
  check('at 320 by 256 all of the notice is in the window', fits.top >= 0 && fits.bottom <= 256, JSON.stringify(fits));

  // The cap: with the notice held high, at its offset before the short-window rule, it covers 1px of
  // Options at rest, and the lift that fits would cover all of it, so Tab there leaves it at rest.
  await short.setViewportSize({ width: 640, height: 400 });
  await short.evaluate(() => {
    document.getElementById('notice').style.setProperty('--datum-notice-offset', 'calc(12rem + 48px)');
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Options').id = 'short-options';
  });
  // A press on the empty map, then Tab: Options is the page's first Tab stop.
  await short.mouse.click(5, 300);
  await short.keyboard.press('Tab');
  // The 1px it covers is measured from the two boxes: the 9 by 9 grid samples no point in so thin a strip, and
  // Chromium and WebKit hit the notice a pixel above its box where Firefox does not (#63).
  const seen = { ...(await coverage()), ...(await short.evaluate(() => {
    const n = document.getElementById('notice').getBoundingClientRect();
    const o = document.activeElement.getBoundingClientRect();
    return { focused: document.activeElement.id === 'short-options', overlap: Math.min(n.bottom, o.bottom) - Math.max(n.top, o.top), height: o.height };
  })) };
  check('in a short window, Tab to a control the capped lift would hide leaves the notice where it covers less', seen.focused && seen.overlap > 0 && seen.overlap < seen.height && seen.under < 81 && !(await short.evaluate(() => document.getElementById('notice').hasAttribute('data-lift'))), JSON.stringify(seen));
  await short.context().close();
}

// The consequence popover bounded down by its region too (decisions/0036, D16), with CSS anchor positioning
// alone. A test style moves the panel: its checkbox to its foot, the panel no taller than its header, and
// the panel to the window's foot. The page's own placement is unchanged.
{
  const moved = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  // Its console errors count with the first page's, in the last check.
  moved.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  moved.on('pageerror', (e) => errors.push(String(e)));
  const at = (style) => moved.evaluate(async (css) => {
    document.getElementById('d16-test')?.remove();
    const tag = Object.assign(document.createElement('style'), { id: 'd16-test', textContent: css });
    document.head.append(tag);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, style);
  const geometry = (id, anchor) => moved.evaluate(([i, a]) => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
    return { pop: r(document.getElementById(i)), anchor: r(document.querySelector(a)), panel: r(document.querySelector('.overlay.datum-panel')), vh: innerHeight };
  }, [id, anchor]);
  await moved.goto(url);
  await moved.waitForLoadState('networkidle');
  // The checkbox at the panel's foot, with the window's foot far below: above it, inside the panel.
  await at('.overlay.datum-panel > .datum-panel-body { padding-block-start: 240px !important } .overlay.datum-panel { block-size: 400px !important; inset-block-end: auto !important }');
  await moved.locator('#buildings').evaluate((el) => el.click());
  await moved.waitForSelector('#informing[data-open]');
  const foot = await geometry('informing', 'label:has(#buildings)');
  check('plain HTML: a consequence whose control is at its region\'s foot goes above it, 4px clear, inside the region, though the window has room below',
    Math.abs(foot.anchor.top - 4 - foot.pop.bottom) <= 1 && foot.pop.top >= foot.panel.top + 7.5 && foot.vh - 12 - (foot.anchor.bottom + 4) > foot.pop.bottom - foot.pop.top, JSON.stringify(foot));
  // Its control moved up, open, to where below fits again. Which side is the browser's choice (it may keep
  // the position that last fitted, or go back below), so only what DATUM sets is asserted: inside the
  // region, 4px clear of its control, on either side (D16).
  await at('.overlay.datum-panel > .datum-panel-body { padding-block-start: 140px !important } .overlay.datum-panel { block-size: 400px !important; inset-block-end: auto !important }');
  await moved.waitForTimeout(100);
  const kept = await geometry('informing', 'label:has(#buildings)');
  const keptAbove = Math.abs(kept.anchor.top - 4 - kept.pop.bottom) <= 1;
  const keptBelow = Math.abs(kept.pop.top - kept.anchor.bottom - 4) <= 1;
  check('plain HTML: its control moved to where below fits again, it is inside the region, 4px clear of its control, on either side',
    (keptAbove || keptBelow) && kept.pop.top >= kept.panel.top + 7.5 && kept.pop.bottom <= kept.panel.bottom - 7.5, JSON.stringify({ ...kept, side: keptAbove ? 'above' : keptBelow ? 'below' : 'neither' }));
  await moved.keyboard.press('Escape');
  // A panel no taller than its header: the question fits on neither side inside it, so the window decides,
  // below, across the panel's foot; at the window's foot, above, across its top. The panel clips what no longer
  // fits in it, as a short region does, so that the page never scrolls and moves the region from where it is put.
  const ask = async () => {
    await moved.getByRole('button', { name: 'Options' }).focus();
    await moved.keyboard.press('Enter');
    await moved.waitForFunction(() => document.getElementById('layers-menu').contains(document.activeElement));
    const menu = await geometry('layers-menu', '[popovertarget="layers-menu"]');
    await moved.keyboard.press('ArrowDown');
    await moved.keyboard.press('ArrowDown');
    await moved.keyboard.press('Enter');
    await moved.waitForFunction(() => document.getElementById('confirming').open);
    return { menu, ...(await geometry('confirming', '[popovertarget="layers-menu"]')) };
  };
  // The menu itself: 4px from its trigger, ending at the trigger's end, and inside the window.
  const menuAt = ({ menu: m }, side) => (side === 'below' ? Math.abs(m.pop.top - m.anchor.bottom - 4) : Math.abs(m.anchor.top - 4 - m.pop.bottom)) <= 1
    && Math.abs(m.pop.right - m.anchor.right) <= 1 && m.pop.top >= 0 && m.pop.bottom <= m.vh;
  await at('.overlay.datum-panel { block-size: 100px !important; overflow: hidden !important; inset-block-end: auto !important }');
  const below = await ask();
  await moved.keyboard.press('Escape');
  check('plain HTML: the options menu opens 4px under its trigger', menuAt(below, 'below'), JSON.stringify(below.menu));
  check('plain HTML: in a region too short for it, the window decides: below, 4px clear, across the region\'s foot',
    Math.abs(below.pop.top - below.anchor.bottom - 4) <= 1 && below.pop.bottom > below.panel.bottom && below.pop.bottom <= below.vh - 12 + 0.5 && below.pop.right <= below.panel.right - 7.5, JSON.stringify({ ...below, menu: undefined }));
  await at('.overlay.datum-panel { block-size: 100px !important; overflow: hidden !important; inset-block: auto 12px !important }');
  const above = await ask();
  await moved.keyboard.press('Escape');
  check('plain HTML: at the window\'s foot, the options menu opens 4px above its trigger', menuAt(above, 'above'), JSON.stringify(above.menu));
  check('plain HTML: in a short region at the window\'s foot, above, 4px clear, across the region\'s top',
    Math.abs(above.anchor.top - 4 - above.pop.bottom) <= 1 && above.pop.top < above.panel.top && above.pop.top >= 12 - 0.5 && above.pop.right <= above.panel.right - 7.5, JSON.stringify({ ...above, menu: undefined }));
  await moved.context().close();
}

// The choice field's options are named by the code they show, then the language, as React's are (WCAG 2.5.3).
check('plain HTML choice field: each option\'s name starts with the code it shows: "JA Japanese", "EN English"',
  (await page.getByRole('radio', { name: 'JA Japanese', exact: true }).count()) === 1
  && (await page.getByRole('radio', { name: 'EN English', exact: true }).count()) === 1,
  JSON.stringify(await page.locator('#place-name-field input[type="radio"]').evaluateAll((inputs) => inputs.map((i) => i.labels[0]?.textContent))));

// A list whose items unfold, and a document in it, work with no script (decisions/0078, 0079).
{
  const row = page.locator('#sources summary').first();
  await row.focus();
  await page.keyboard.press('Enter');
  const opened = await row.evaluate((el) => el.parentElement.open);
  await page.keyboard.press('Tab');
  const reached = await page.evaluate(() => document.activeElement.matches('#sources .datum-document-block'));
  await row.focus();
  await page.keyboard.press('Space');
  check('plain HTML disclosure list: Enter opens a row, Tab reaches its document, Space closes it',
    opened && reached && !(await row.evaluate((el) => el.parentElement.open)), JSON.stringify({ opened, reached }));
}

if (args.out) await page.screenshot({ path: resolve(args.out, 'vanilla.png') });
await overlayChecks({ url: url.replace('vanilla.html', 'overlays.html'), check, browser, errors });

check('no console errors', errors.length === 0, errors.join('; '));

await browser.close();
server.close();
const skips = skipped ? `, ${skipped} skipped in ${engine} (each says why)` : '';
console.log(failed ? `\n${failed} failed in ${engine}${skips}` : `\nall passed in ${engine}${skips}`);
process.exit(failed ? 1 : 0);
