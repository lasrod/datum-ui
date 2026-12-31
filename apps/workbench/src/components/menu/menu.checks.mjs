// The Menu's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function menuChecks({ hash, check, open }) {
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

  // Menu: the counts of a menu end on one line, clear of a label that wraps (#428)
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const rows = await page.locator('[data-menu-counts]').evaluate((el) => [...el.querySelectorAll('.datum-menu-item')].map((item) => {
      const count = item.querySelector('.datum-menu-item-count');
      const box = count.getBoundingClientRect();
      const name = item.querySelector('.datum-menu-item-label').getBoundingClientRect();
      return { end: Math.round(box.right * 10) / 10, clear: Math.round(box.left - name.right), figures: getComputedStyle(count).fontVariantNumeric, cut: count.scrollWidth > count.clientWidth + 1 };
    }));
    check(`menu: at ${density}, the counts end on one line, clear of the labels, in tabular figures (#428)`,
      rows.length === 6 && rows.every((r) => r.end === rows[0].end && r.clear >= 8 && r.figures === 'tabular-nums' && !r.cut), JSON.stringify(rows));
    await page.context().close();
  }

  // Menu: a submenu that is unavailable opens on nothing, says why, and keeps its menu (#428)
  {
    const page = await open(hash({ page: 'components' }));
    await page.getByRole('button', { name: 'Filters', exact: true }).first().click();
    const under = page.getByRole('menuitem', { name: 'Under', exact: true }).last();
    const menus = () => page.locator('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)').count();
    // The live one, not the specimen's, which stands in the page with the same words.
    const tip = page.locator('.datum-tooltip:not(.wb-beside-chosen *)').filter({ hasText: 'Select an element first' });
    await under.hover();
    await page.waitForTimeout(600);
    const hovered = { menus: await menus(), tip: await tip.isVisible() };
    const seen = {};
    // Each is pressed with the reason closed by Escape: resting on the item does not show it again, so what shows is the key's.
    const region = page.locator('.datum-popover[data-kind="menu"]:not(.wb-static-overlay) > [role="status"]');
    for (const key of ['ArrowRight', 'Enter', 'Space', 'click']) {
      await page.keyboard.press('Escape');
      await tip.waitFor({ state: 'hidden' });
      await region.evaluate((el) => new Promise((done) => { const wait = () => (el.textContent ? setTimeout(wait, 20) : done()); wait(); }));
      if (key === 'click') {
        // By the mouse: Playwright's own click waits for an item that is not aria-disabled.
        const at = await under.boundingBox();
        await page.mouse.click(at.x + 20, at.y + at.height / 2);
      }
      else await page.keyboard.press(key);
      const said = await region.filter({ hasText: 'Select an element first' }).waitFor({ timeout: 1000 }).then(() => true, () => false);
      seen[key] = { menus: await menus(), said, tip: await tip.waitFor({ timeout: 1000 }).then(() => true, () => false), focus: await under.evaluate((el) => el === document.activeElement) };
    }
    check('menu: an unavailable submenu opens on no hover, →, Enter, Space or click, and each says why with its menu open (#428)',
      hovered.menus === 1 && hovered.tip && Object.values(seen).every((s) => s.menus === 1 && s.said && s.tip && s.focus), JSON.stringify({ hovered, seen }));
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

  // In a window of 320 CSS px (WCAG 1.4.10) a submenu fits on neither side of its item: it lies wholly in the window under
  // it, and a long item wraps. So it is in a menu, a context menu and a menu bar, which share it, two submenus deep too.
  const steps = async (page) => {
    const seen = [];
    // Every submenu that opens from the one before it.
    for (let depth = 0; depth < 3; depth += 1) {
      const count = await page.locator('.datum-popover .datum-menu:visible').count();
      const item = page.locator('.datum-popover .datum-menu').last().locator('.datum-menu-item[aria-haspopup]').first();
      if (await item.count() === 0) break;
      await item.focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction((n) => document.querySelectorAll('.datum-popover .datum-menu').length > n, count, { timeout: 3000 });
      await page.waitForTimeout(100);
      seen.push(await page.evaluate(() => {
        const menus = [...document.querySelectorAll('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)')];
        const sub = menus.at(-1);
        const from = menus.at(-2).querySelector('.datum-menu-item[aria-expanded="true"]');
        // A label longer than the window, in the menu as it is open.
        const label = sub.querySelector('.datum-menu-item-label');
        label.append(' and a name that goes on for longer than a window of three hundred and twenty pixels has room for');
        return new Promise((done) => { setTimeout(() => {
          const [box, item, text] = [sub, from, label].map((node) => node.getBoundingClientRect());
          const words = document.createRange();
          words.selectNodeContents(label);
          const out = { left: Math.round(box.left), right: Math.round(box.right), top: Math.round(box.top), bottom: Math.round(box.bottom), window: document.documentElement.clientWidth, tall: innerHeight,
            over: box.top < item.bottom - 1 && box.bottom > item.top + 1 && box.left < item.right && box.right > item.left,
            wraps: text.height > 30 && words.getBoundingClientRect().right <= box.right && sub.scrollWidth <= sub.clientWidth, focus: sub.contains(document.activeElement) };
          label.lastChild.remove();
          done(out);
        }, 150); });
      }));
    }
    return seen;
  };
  const inside = (all, deep) => all.length === deep && all.every((m) => m.left >= 6 && m.right <= m.window - 6 && m.top >= 0 && m.bottom <= m.tall && m.wraps && m.focus && !m.over);
  for (const [density, locale, dir] of [['compact', 'en', 'ltr'], ['touch', 'ja', 'ltr'], ['compact', 'en', 'rtl']]) {
    const at = `${density}, ${locale}, ${dir}`;
    const narrow = { viewport: { width: 320, height: 800 } };
    let page = await open(hash({ page: 'components', view: 'frame', example: 'menu', density, locale, dir }), narrow);
    await page.getByRole('button', { name: 'Actions', exact: true }).first().click();
    const menu = await steps(page);
    check(`submenu at 320px: a menu's lies in the window, under its item, and wraps (${at})`, inside(menu, 1), JSON.stringify(menu));
    await page.context().close();
    page = await open(hash({ page: 'components', view: 'frame', example: 'list', density, locale, dir }), narrow);
    await page.locator('[data-list-menu-demo] [role="option"]').first().click({ button: 'right' });
    const context = await steps(page);
    check(`submenu at 320px: a context menu's does too (${at})`, inside(context, 1), JSON.stringify(context));
    await page.context().close();
    page = await open(hash({ page: 'components', view: 'frame', example: 'menu-bar', density, locale, dir }), narrow);
    await page.getByRole('menubar').first().getByRole('menuitem', { name: 'View' }).click();
    const bar = await steps(page);
    check(`submenu at 320px: a menu bar's does too, two deep (${at})`, inside(bar, 2), JSON.stringify(bar));
    await page.context().close();
  }
  // Where it has room on the other side only, it opens there, and its item's mark turns to it.
  {
    const page = await open(hash({ page: 'components', view: 'frame', example: 'list' }), { viewport: { width: 640, height: 700 } });
    await page.locator('[data-list-menu-demo]').evaluate((el) => { el.style.cssText += ';position:fixed;inset-block-start:0;inset-inline-end:0;inline-size:14rem;z-index:1'; });
    const row = page.locator('[data-list-menu-demo] [role="option"]').first();
    await row.click({ button: 'right', position: { x: 200, y: 10 } });
    const item = page.locator('.datum-menu-item[aria-haspopup]').last();
    const mark = () => item.evaluate((el) => getComputedStyle(el, '::after').rotate);
    const before = await mark();
    await item.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(250);
    const open2 = await page.evaluate(() => {
      const [menu, sub] = [...document.querySelectorAll('.datum-popover[data-kind="menu"]:not(.wb-static-overlay)')].slice(-2).map((el) => el.getBoundingClientRect());
      return { left: sub.left >= 0 && Math.abs(sub.right - menu.left) <= 2 };
    });
    const turned = await mark();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(250);
    check('submenu: opened back for want of room, its item\'s mark points there, and turns again as it closes',
      open2.left && before === '-45deg' && turned === '135deg' && (await mark()) === '-45deg', JSON.stringify({ open2, before, turned }));
    await page.context().close();
  }

  // --- An icon with a colour of its own takes its text's in forced colours (#434) ---
  // The system's scheme is the other than the theme's: there the theme's own colour is the hardest to see.
  for (const [theme, colorScheme] of [['dark', 'light'], ['light', 'dark']]) {
    const page = await open(hash({ page: 'components', theme }), { forcedColors: 'active', colorScheme });
    // One of each as plain HTML, since no select or table on the page has an icon; and those that are on the page.
    const icons = await page.evaluate(() => {
      const names = ['datum-menu-item', 'datum-list-item', 'datum-select-value', 'datum-select-option', 'datum-table-cell'];
      const samples = document.createElement('div');
      samples.innerHTML = names.map((name) => `<div class="${name}"><svg aria-hidden="true"></svg><span>Words</span></div>`).join('');
      document.querySelector('[data-datum]').append(samples);
      const found = Object.fromEntries(names.map((name) => {
        const all = [...document.querySelectorAll(`.${name} > svg`)];
        return [name, { count: all.length, wrong: all.filter((icon) => getComputedStyle(icon).color !== getComputedStyle(icon.parentElement).color).length }];
      }));
      samples.remove();
      return found;
    });
    check(`icons (forced colours, ${theme} theme on a ${colorScheme} system): in a menu, a list, a select and a table they take their text's colour`,
      Object.values(icons).every((each) => each.count > 0 && each.wrong === 0), JSON.stringify(icons));
    const arrows = await page.evaluate(() => [...document.querySelectorAll('.datum-table-heading:is([aria-sort="ascending"], [aria-sort="descending"]) .datum-table-sort-mark')]
      .map((mark) => [getComputedStyle(mark).backgroundColor, getComputedStyle(mark.parentElement).color]));
    check(`table (forced colours, ${theme} theme on a ${colorScheme} system): the sorted heading's arrow is drawn in its text's colour`,
      arrows.length > 0 && arrows.every(([mark, words]) => mark === words), JSON.stringify(arrows.slice(0, 3)));
    await page.context().close();
  }
}
