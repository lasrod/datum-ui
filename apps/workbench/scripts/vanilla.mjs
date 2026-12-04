// Drives the framework-free example in a real browser: plain HTML, the CSS bundle, and
// the two committed ES modules, with no React and no bundler. This is the geodata
// viewer's situation, so what it checks is the route that product depends on.
//
//   node apps/workbench/scripts/vanilla.mjs [--out dir]
//
// It serves packages/ itself, and exits 1 if any check fails.
import { chromium } from 'playwright';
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

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed += 1;
};

await page.goto(url);
await page.waitForLoadState('networkidle');
await page.waitForTimeout(400);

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
await page.waitForTimeout(200);
check('the chart says when a reading is inspected', (await page.locator('#frame-context').getAttribute('data-state')) === 'inspected');
await page.mouse.move(10, 10);
await page.waitForTimeout(200);
check('and when it is the latest again', (await page.locator('#frame-context').getAttribute('data-state')) === 'latest');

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
check('a table\'s sort buttons are Tab stops without script', await page.evaluate(() =>
  [...document.querySelectorAll('#sources .datum-table-sort')].every((button) => button.tabIndex === 0)));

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

if (args.out) await page.screenshot({ path: resolve(args.out, 'vanilla.png') });
check('no console errors', errors.length === 0, errors.join('; '));

await browser.close();
server.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
