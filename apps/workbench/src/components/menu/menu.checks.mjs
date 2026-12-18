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
}
