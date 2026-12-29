// Plain-HTML checks of suggestions, the select, the toggletip and the reasons of unavailable controls, run by vanilla.mjs in its order (#390).
import { timeAfterMove } from './timing.mjs';

// Suggestions in plain HTML (decisions/0081): the list under the field, the keys in the input, a press that keeps the focus.
export async function suggestionChecks({ page, check }) {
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
export async function selectChecks({ page, check }) {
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
export async function toggletipChecks({ page, check, axCheck, axOf, engine }) {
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

// --- Unavailable controls that say why (decisions/0038), with the page's own script ---
export async function reasonChecks({ url, page, browser, check, axCheck, cdp }) {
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
