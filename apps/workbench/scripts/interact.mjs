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
  await page.locator('.scr-studio [role="option"][aria-selected="true"]').first().focus();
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
  check('outliner: a focused selection doubles its edge inside the ring', ring.offset === '-2px' && ring.edge.includes('4px 0px 0px 0px inset'), JSON.stringify(ring));
  await page.context().close();
}

// --- Edit, validate, apply, by keyboard ----------------------------------------------
{
  const page = await open(studio);
  await page.getByRole('radio', { name: 'Road' }).check({ force: true });
  await page.getByRole('option', { name: /^Lane −1/ }).click();
  const field = page.getByRole('textbox', { name: 'Lane width' });
  await field.fill('1.20');
  check('lane width: an out-of-range entry is invalid', (await field.getAttribute('aria-invalid')) === 'true');
  const apply = page.getByRole('button', { name: 'Apply' });
  check('apply: unavailable while a field is invalid', (await apply.getAttribute('aria-disabled')) === 'true');
  await field.press('Enter');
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
  await page.getByRole('button', { name: 'Go to 00:24.60' }).click();
  check('events: a row seeks the shared clock', (await clock()) === '00:24.60', await clock());
  await page.getByRole('button', { name: /^Open Target 1/ }).click();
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
  ['800 × 600', { width: 800, height: 600 }, {}, 448, 208],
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
  await page.getByRole('button', { name: 'Open lane −1' }).focus();
  await page.keyboard.press('Enter');
  const onSubject = await page.evaluate(() => document.activeElement?.classList.contains('datum-panel-subject'));
  check('reference: focus moves to the new subject', onSubject, await active(page));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.getByRole('button', { name: 'Switch to Road' }).focus();
  await page.keyboard.press('Enter');
  check('mode switch: focus moves to the subject', await page.evaluate(() => document.activeElement?.classList.contains('datum-panel-subject')));

  await page.getByRole('textbox', { name: 'Lane width' }).focus();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.waitForTimeout(200);
  const lost = await page.evaluate(() => document.activeElement === document.body);
  check('tier change: focus is not dropped on the body', !lost, await active(page));
  await page.context().close();
}

{
  // Focus someone already moved away must stay away.
  const page = await open(studio);
  await page.getByRole('textbox', { name: 's', exact: true }).focus();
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
  await page.locator('.scr-studio [role="option"][aria-selected="true"]').first().focus();
  check('forced colours: a focused selected option has its own form', (await ring()).startsWith('double'), await ring());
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
  await dragBy('.scr-split-outliner', 64, 0);
  check('drag: the outliner follows the pointer', Math.abs((await width('.scr-studio-outliner')) - (before + 64)) <= 2, `${before} -> ${await width('.scr-studio-outliner')}`);

  await dragBy('.scr-split-inspector', -900, 0);
  check('drag: the inspector cannot take the viewport below its minimum', (await width('.scr-studio-viewport')) >= 576, `${await width('.scr-studio-viewport')}`);

  const dock = (await box(page, '.scr-studio-dock')).height;
  await dragBy('.scr-split-dock', 0, -80);
  check('drag: the dock grows upward', (await box(page, '.scr-studio-dock')).height > dock + 70, `${dock} -> ${(await box(page, '.scr-studio-dock')).height}`);

  await page.setViewportSize({ width: 1300, height: 1000 });
  await page.waitForTimeout(250);
  const inTier = await page.locator('.scr-studio').getAttribute('data-tier');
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
  check('keyboard: Enter closes, and focus lands on the rail', await page.evaluate(() => document.activeElement?.dataset.railOpen === 'outliner'), await active(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  check('keyboard: the rail reopens it, and focus lands on its close button', await page.evaluate(() => document.activeElement?.dataset.panelClose === 'outliner'), await active(page));

  await dragBy('.scr-split-outliner', -400, 0);
  check('drag: well past the minimum closes the panel', (await page.locator('[data-rail-open="outliner"]').count()) === 1);
  await page.locator('[data-rail-open="outliner"]').click();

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
  await page.getByRole('option', { name: /^Target 2/ }).click();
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
  await page.locator('[data-rail-open="outliner"]').focus();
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

  await page.getByRole('option', { name: /^Target 2/ }).click();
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
  await page.getByRole('option', { name: /^Target 1/ }).click();
  await page.getByRole('tab', { name: 'Inspector' }).click();
  check('narrow: selection carries across tabs', (await page.locator('.datum-panel-subject').textContent()) === 'Target 1');
  await page.context().close();
}

// --- Text enlargement: the tier follows the rem ------------------------------------------
{
  const page = await open(studio);
  const before = await page.locator('.scr-studio').getAttribute('data-tier');
  await page.addStyleTag({ content: 'html { font-size: 32px; }' });
  await page.waitForTimeout(200);
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await page.setViewportSize({ width: 1599, height: 1000 });
  await page.waitForTimeout(200);
  const after = await page.locator('.scr-studio').getAttribute('data-tier');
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
  const selected = await page.locator('.scr-studio [role="option"][aria-selected="true"]').first().evaluate((el) => getComputedStyle(el).outlineStyle);
  const segment = await page.locator('.scr-studio-project input:checked + span').first().evaluate((el) => getComputedStyle(el).outlineStyle);
  check('forced colours: outliner and mode selections keep an outline', selected !== 'none' && segment !== 'none', `${selected}, ${segment}`);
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

await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
