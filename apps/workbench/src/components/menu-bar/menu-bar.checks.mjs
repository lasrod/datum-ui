import { AxeBuilder } from '@axe-core/playwright';

// The Menu bar's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function menuBarChecks({ hash, check, open }) {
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
}
