// The Context menu's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
import { AxeBuilder } from '@axe-core/playwright';

export default async function contextMenuChecks({ hash, check, open }) {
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

    // A note is drawn from data-text, so axe counts only the item's label as its visible text, and the note is still
    // seen and still the description: Sn2's Open evidence shows its web address (#315).
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const sn2 = await node('Sn2').boundingBox();
    await page.mouse.click(sn2.x + sn2.width / 2, sn2.y + sn2.height / 2, { button: 'right' });
    await page.waitForTimeout(250);
    const openMenu = '.datum-popover[data-kind="menu"]:not(.wb-static-overlay)';
    const noted = await page.locator(`${openMenu} [role=menuitem]`).first().evaluate((el) => {
      const note = el.querySelector('.datum-menu-item-note');
      const words = (ids) => (ids ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
      return { name: words(el.getAttribute('aria-labelledby')), description: words(el.getAttribute('aria-describedby')),
        drawn: note && getComputedStyle(note, '::before').content, height: note?.getBoundingClientRect().height };
    });
    const mismatch = (await new AxeBuilder({ page }).include(openMenu).withRules(['label-content-name-mismatch']).analyze()).violations;
    check('context menu: an item\'s note is drawn, its description, and axe finds the item\'s name matching its visible label (#315)',
      noted.name === 'Open evidence' && noted.description.startsWith('https://') && noted.drawn === `"${noted.description}"` && noted.height > 0 && mismatch.length === 0,
      JSON.stringify({ ...noted, mismatch: mismatch.map((v) => v.nodes.length) }));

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
}
