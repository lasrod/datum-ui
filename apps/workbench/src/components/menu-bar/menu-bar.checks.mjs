import { AxeBuilder } from '@axe-core/playwright';

// The Menu bar's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function menuBarChecks({ hash, check, open, engine: run, enginesToCompare }) {
  // --- What stands at its end (decisions/0080, #337) ---------------------------------------------
  for (const [density, dir, height] of [['compact', 'ltr', 24], ['comfortable', 'ltr', 32], ['touch', 'ltr', 48], ['compact', 'rtl', 24]]) {
    const page = await open(hash({ page: 'components', density, dir }));
    const ends = page.getByTestId('menubar-ends');
    await ends.scrollIntoViewIfNeeded();
    const at = `${density}, ${dir}`;
    const bars = await ends.evaluate((el) => [...el.querySelectorAll('.datum-menubar-row')].map((row) => {
      // The baseline of an element's text: an empty inline box beside it has its foot there. Both go in one inline box of
      // their own, since a title is a flex box, where the probe would be an item and stand in the middle.
      const baseline = (e) => {
        const line = document.createElement('span');
        const probe = Object.assign(document.createElement('span'), { style: 'display:inline-block' });
        const text = [...e.childNodes];
        e.append(line);
        line.append(probe, ...text);
        const y = probe.getBoundingClientRect().bottom;
        e.append(...text);
        line.remove();
        return y;
      };
      const title = row.querySelector('.datum-menubar-item');
      const button = row.querySelector('.datum-statusbar-button');
      const [t, b, r] = [title, button, row].map((e) => e.getBoundingClientRect());
      const end = row.querySelector('.datum-menubar-end').getBoundingClientRect();
      const rtl = getComputedStyle(row).direction === 'rtl';
      const label = button.querySelector('.datum-statusbar-button-label').getBoundingClientRect();
      return { heights: [t.height, b.height], under: end.top >= row.querySelector('.datum-menubar').getBoundingClientRect().bottom - 0.5, off: baseline(button.firstElementChild) - baseline(title),
        meta: baseline(button.firstElementChild) - baseline(row.querySelector('.datum-meta')), inset: rtl ? label.left - r.left : r.right - label.right, over: row.scrollWidth - row.clientWidth };
    }));
    check(`menu bar end: its button is a title's height (${at})`, bars.every((b) => b.heights.every((h) => Math.abs(h - height) < 0.6)), JSON.stringify(bars));
    check(`menu bar end: its words are on the titles' baseline, 12px from the end (${at})`,
      !bars[0].under && Math.abs(bars[0].off) < 0.6 && Math.abs(bars[0].meta) < 0.6 && bars.every((b) => Math.abs(b.inset - 12) < 0.6), JSON.stringify(bars));
    check(`menu bar end: narrow, it drops whole under the titles (${at})`, bars[1].under && bars[2].under && bars.every((b) => b.over <= 0), JSON.stringify(bars));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'compositions' }));
    const row = page.locator('.wb-diagram-workspace .datum-menubar-row');
    await row.scrollIntoViewIfNeeded();
    await row.locator('.datum-menubar-item').first().focus();
    await page.keyboard.press('ArrowDown');
    await page.getByRole('menu').first().waitFor();
    await page.keyboard.press('Tab');
    const agents = row.getByRole('button', { name: 'Agents: on' });
    const reached = await agents.evaluate((el) => new Promise((done) => { setTimeout(() => done(el === document.activeElement), 200); }));
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Connect an agent' }).waitFor();
    // Shown a frame before it takes the focus: an Escape in between goes to the page, which a person cannot do.
    await page.waitForFunction(() => document.activeElement?.closest('[role="dialog"]'));
    await page.keyboard.press('Escape');
    const back = await page.waitForFunction((el) => el === document.activeElement, await agents.elementHandle(), { timeout: 3000 }).then(() => true, () => false);
    check('menu bar end: Tab from an open menu reaches it, Enter opens its dialog, and Escape returns to it', reached && back, JSON.stringify({ reached, back }));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'components' }));
    const bar = page.locator('.wb-menubar-demo').first();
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

  // Mnemonics (#333, decisions/0073): a Japanese title and item that typeahead cannot reach are reached by their
  // letter, by the physical key, in the Japanese Diagram workspace. Engines deliver keys and composition flags
  // their own way, so all three run it.
  for (const engine of enginesToCompare) {
    const page = await open(hash({ page: 'compositions', locale: 'ja' }), { engine });
    const bar = page.locator('.wb-diagram-workspace .datum-menubar');
    await bar.scrollIntoViewIfNeeded();
    const focused = () => page.evaluate(() => {
      const el = document.activeElement;
      const label = el?.querySelector('.datum-menu-item-label > span:first-child') ?? el;
      return `${el?.getAttribute('role')}:${label?.textContent?.trim()}:${el?.getAttribute('aria-expanded') ?? ''}`;
    });
    const menus = () => page.locator('.datum-popover:not(.wb-static-overlay) [role=menu]').count();
    const drawn = await bar.locator('.datum-menubar-item').evaluateAll((titles) => titles.map((title) => {
      const mark = title.querySelector('.datum-menu-mnemonic');
      // WebKit and Firefox give the computed content as its parts, "(" "F" ")".
      return `${title.textContent}${mark ? getComputedStyle(mark, '::before').content.replace(/["\s]/g, '') : ''}`;
    }));
    const named = await page.getByRole('menuitem', { name: 'ファイル', exact: true }).count();
    check(`menu bar, ${engine}: a Japanese title draws its mnemonic after it, and is named by its text alone (#333)`,
      drawn.join(' ') === 'ファイル(F) 編集(E) 表示(V)' && named === 1, `${drawn.join(' ')}, named ${named}`);

    await bar.locator('.datum-menubar-item[data-menu="edit"]').focus();
    await page.keyboard.press('KeyV');
    const toView = await focused();
    // An input method's composition is not a mnemonic.
    await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', isComposing: true, bubbles: true })));
    const composing = await focused();
    await page.keyboard.press('KeyF');
    const toFile = await focused();
    await page.keyboard.press('Control+KeyE');
    const withCtrl = await focused();
    check(`menu bar, ${engine}: a title's mnemonic moves to it and opens nothing; Ctrl and a composition do not (#333)`,
      toView === 'menuitem:表示:false' && composing === toView && toFile === 'menuitem:ファイル:false' && withCtrl === toFile && (await menus()) === 0,
      [toView, composing, toFile, withCtrl].join(', '));

    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyO');
    await page.waitForTimeout(50);
    const toOpen = await focused();
    const stillOpen = await menus();
    await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', isComposing: true, bubbles: true })));
    const itemComposing = await focused();
    await page.keyboard.press('KeyS');
    const toSave = await focused();
    await page.keyboard.press('KeyO');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    check(`menu bar, ${engine}: an item's mnemonic moves to it and runs nothing, and Enter runs it (#333)`,
      toOpen === 'menuitem:開く…:' && stillOpen === 1 && itemComposing === toOpen && toSave === 'menuitem:保存:' && (await menus()) === 0,
      [toOpen, stillOpen, itemComposing, toSave].join(', '));
    if (engine === run) {
      await bar.locator('.datum-menubar-item[data-menu="file"]').focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      const openMenu = '.datum-popover:not(.wb-static-overlay) [role=menu]';
      const marks = await page.locator(`${openMenu} .datum-menu-mnemonic`).count();
      const mismatch = (await new AxeBuilder({ page }).include(openMenu).withRules(['label-content-name-mismatch']).analyze()).violations;
      check('menu bar: axe counts no mnemonic in an item\'s visible name (#333)', marks >= 4 && mismatch.length === 0,
        JSON.stringify({ marks, mismatch: mismatch.map((v) => v.nodes.map((n) => n.target.join(' '))) }));
    }
    await page.context().close();
  }
}
