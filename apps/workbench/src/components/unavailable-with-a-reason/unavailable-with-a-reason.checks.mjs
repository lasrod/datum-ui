// The UnavailableWithAReason's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function unavailableWithAReasonChecks({ hash, studio, check, open, timeAfterMove, engine, chromiumOnly, AX_TREE }) {
  // Unavailable controls that say why (decisions/0038)
  {
    /** How Chromium's accessibility tree has an element: role, name, description, and whether it is left out. */
    const axOf = async (page, selector) => {
      if (engine !== 'chromium') return {};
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
    chromiumOnly(AX_TREE)('reason: in the accessibility tree the button is disabled, named by its label and described by its reason',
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
    // The same words again are taken out and put back after a moment, or VoiceOver does not say them (#411).
    const taken = await saidBy(run);
    await page.waitForTimeout(400);
    check('reason: Space does the same, the region emptied first, and focus stays on the button', taken === '' && (await saidBy(run)) === 'Connect a runtime first' && await run.evaluate((el) => el === document.activeElement));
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
    chromiumOnly(AX_TREE)('checkbox: in the accessibility tree it is a mixed, disabled checkbox described by its reason',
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
    const actions = menuDemo.getByRole('button', { name: 'Actions' });
    // The button, not its block, which is taller than the window: WebKit scrolls to what takes the focus a moment later,
    // and a menu opened before that is placed at a button out of view.
    await actions.scrollIntoViewIfNeeded();
    await actions.focus();
    await page.keyboard.press('Enter');
    // What there is as the item takes focus, kept by the page itself: the tip comes 300ms later, and a slow machine
    // can take longer than that to answer a question from here.
    await page.evaluate(() => {
      window.__atFocus = null;
      const kept = () => setTimeout(() => {
        const item = document.activeElement?.textContent ?? '';
        if (window.__atFocus || !item.startsWith('Paste')) return;
        document.removeEventListener('focusin', kept);
        window.__atFocus = {
          tip: [...document.querySelectorAll('.datum-tooltip[role="tooltip"]')].find((t) => !t.hasAttribute('data-reason'))?.textContent ?? null,
          region: document.querySelector('.datum-popover[data-kind="menu"]:not(.wb-static-overlay) > [role="status"]')?.textContent ?? null,
        };
      });
      document.addEventListener('focusin', kept);
    });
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
    const atFocus = await page.waitForFunction(() => window.__atFocus, null, { timeout: 5000 }).then((found) => found.jsonValue(), () => null);
    check('menu reason: nothing shows at once on focus, and the region is in the popover, empty',
      atFocus?.tip === null && atFocus.region === '', JSON.stringify(atFocus));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
    const chosen = await beside();
    const item = await paste.boundingBox();
    const pop = await page.locator('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').first().boundingBox();
    check('menu reason: Enter shows it at once, beside the menu, level with the item, 4px clear, and the menu stays',
      chosen?.text === 'The clipboard is empty' && Math.abs(chosen.left - (pop.x + pop.width) - 4) <= 0.5 && Math.abs(chosen.top - item.y) <= 0.5 && (await openMenus.count()) === 1, JSON.stringify({ chosen, item, pop }));
    check('menu reason: the choice says it in the menu\'s polite region', (await region()) === 'The clipboard is empty', await region());
    const tree = engine === 'chromium' ? (await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored) : [];
    const status = tree.find((n) => n.role?.value === 'status' && n.name?.value !== undefined && tree.some((c) => c.parentId === n.nodeId || true) && (n.childIds ?? []).length > 0
      && JSON.stringify(tree.filter((c) => n.childIds.includes(c.nodeId)).map((c) => c.name?.value)).includes('The clipboard is empty'));
    const itemNode = tree.find((n) => n.role?.value === 'menuitem' && n.name?.value === 'Paste');
    const tooltipNode = tree.find((n) => n.role?.value === 'tooltip');
    chromiumOnly(AX_TREE)('menu reason: Chromium\'s accessibility tree has the region with its text and the item described by its reason; the tooltip is left out',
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
    const fileBar = page.locator('.wb-menubar-demo').first();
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
    // The button itself is brought into view: the block is taller than the window, and WebKit's focus() from a
    // script does not scroll a scroller to what it focuses, as Tab does (#63).
    await touchMenu.getByRole('button', { name: 'Actions' }).scrollIntoViewIfNeeded();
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
}
