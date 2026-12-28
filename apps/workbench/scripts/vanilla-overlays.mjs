// The plain-HTML tabs, context menu and anchored tooltip (#389), run by vanilla.mjs in its engine.
import { AxeBuilder } from '@axe-core/playwright';

export default async function overlayChecks({ url, check, browser, errors }) {
  const load = async (options = {}, dir = 'ltr') => {
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 }, ...options })).newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url);
    await page.evaluate((to) => { document.documentElement.dir = to; }, dir);
    await page.waitForLoadState('networkidle');
    return page;
  };
  const focused = (page) => page.evaluate(() => (document.activeElement.querySelector('.datum-list-item-label, .datum-menu-item-label > span, .datum-menu-item-label') ?? document.activeElement).textContent.trim());

  for (const dir of ['ltr', 'rtl']) {
    const page = await load({}, dir);
    const tabs = () => page.evaluate(() => ({ on: document.querySelector('[role="tab"][aria-selected="true"]').textContent, focus: document.activeElement.textContent.trim(),
      stops: document.querySelectorAll('[role="tab"][tabindex="0"], [role="tab"]:not([tabindex])').length, shown: [...document.querySelectorAll('[role="tabpanel"]')].filter((p) => !p.hidden).map((p) => p.id) }));
    const [on, back] = dir === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    await page.keyboard.press('Tab');
    const seen = [await tabs()];
    for (const key of [on, on, on, back, 'Home', 'End']) { await page.keyboard.press(key); seen.push(await tabs()); }
    check(`plain tabs (${dir}): arrows, Home and End move and select past the disabled tab, with one Tab stop and one panel`,
      seen.map((s) => s.on).join() === 'Problems,Review,Evidence,Problems,Evidence,Problems,Evidence' && seen.every((s) => s.stops === 1 && s.focus === s.on && s.shown.join() === `panel-${s.on.toLowerCase()}`), JSON.stringify(seen.map((s) => s.on)));
    await page.keyboard.press('Tab');
    check(`plain tabs (${dir}): Tab goes on to the selected tab's panel`, await page.evaluate(() => document.activeElement.id) === 'panel-evidence');
    await page.context().close();
  }

  {
    const page = await load();
    const open = () => page.evaluate(() => document.getElementById('node-menu').matches(':popover-open'));
    const row = page.getByRole('option', { name: /Argument/ });
    await row.click();
    await page.keyboard.press('Shift+F10');
    const at = await page.evaluate(() => ({ name: document.querySelector('[role="menu"]').getAttribute('aria-label'), marked: document.querySelector('[data-context-target]')?.textContent }));
    check('plain context menu: Shift+F10 opens it on its first command, named for its row, which is marked',
      await open() && await focused(page) === 'Copy' && at.name === 'Argument over each hazard' && at.marked.includes(at.name), JSON.stringify(at));
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => document.getElementById('tip').matches(':popover-open'), null, { timeout: 2000 }).catch(() => {});
    const why = await page.evaluate(() => { const [t, m] = ['tip', 'node-menu'].map((id) => document.getElementById(id).getBoundingClientRect()); return { text: document.getElementById('tip').textContent, clear: t.left >= m.right || t.right <= m.left || t.top >= m.bottom }; });
    await page.keyboard.press('Enter');
    const said = await page.locator('#menu-said').textContent();
    check('plain context menu: an unavailable command shows its reason beside the menu, and says it when chosen',
      why.text === 'Open the case for editing first' && why.clear && said === why.text && await open(), JSON.stringify({ why, said }));
    await page.keyboard.press('Escape');
    const kept = await open();
    await page.keyboard.press('Escape');
    check('plain context menu: Escape closes the reason, then the menu, and gives the focus back to the row', kept && !(await open()) && await focused(page) === 'Argument over each hazard');
    await page.keyboard.press('Shift+F10');
    await page.keyboard.press('r');
    await page.keyboard.press('Enter');
    check('plain context menu: a letter finds a command and Enter runs it on the row', (await page.locator('#did').textContent()) === 'Removed: Argument over each hazard' && !(await open()) && await focused(page) === 'Argument over each hazard');
    await page.getByRole('option', { name: /Fault tree/ }).click({ button: 'right', position: { x: 40, y: 8 } });
    const pointer = await page.evaluate(() => { const [m, r] = [document.getElementById('node-menu'), document.querySelector('[data-context-target]')].map((el) => el.getBoundingClientRect()); return { x: m.left - r.left, y: m.top - r.top, selected: document.querySelector('[data-context-target]').getAttribute('aria-selected') }; });
    check('plain context menu: a right click opens it at the pointer, without selecting the row', await open() && Math.abs(pointer.x - 40) <= 1 && Math.abs(pointer.y - 8) <= 1 && pointer.selected === 'false', JSON.stringify(pointer));
    await page.mouse.click(900, 700);
    check('plain context menu: a click outside closes it', !(await open()));
    await row.click();
    await page.keyboard.press('Shift+F10');
    await page.keyboard.press('Tab');
    check('plain context menu: Tab closes it and leaves the list', !(await open()) && !(await page.evaluate(() => !!document.activeElement.closest('#nodes, #node-menu'))));
    await page.context().close();
  }

  {
    const page = await load();
    const shown = () => page.evaluate(() => document.getElementById('tip').matches(':popover-open'));
    const box = await page.evaluate(() => { const b = window.termAt(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, left: b.left, bottom: b.bottom }; });
    await page.locator('#tab-problems').focus();
    await page.mouse.move(box.x - 120, box.y);
    await page.waitForTimeout(800);
    const beside = await shown();
    await page.mouse.move(box.x, box.y);
    await page.waitForFunction(() => document.getElementById('tip').matches(':popover-open'), null, { timeout: 3000 }).catch(() => {});
    const tip = await page.evaluate(() => { const r = document.getElementById('tip').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, right: r.right, text: document.getElementById('tip').textContent }; });
    check('plain anchored tooltip: it opens over the drawn term alone, 4px under it', !beside && tip.text.startsWith('Operational design domain') && Math.abs(tip.y - box.bottom - 4) <= 1 && tip.x <= box.left + 1 && tip.right <= 1000, JSON.stringify({ beside, tip, box }));
    await page.mouse.move(tip.x + tip.width / 2, tip.y + 8, { steps: 4 });
    await page.waitForTimeout(400);
    const stays = await shown();
    await page.keyboard.press('Escape');
    check('plain anchored tooltip: it stays under the pointer, and Escape dismisses it and leaves the focus', stays && !(await shown()) && await page.evaluate(() => document.activeElement.id) === 'tab-problems', JSON.stringify({ stays }));
    check('plain anchored tooltip: what it says is on the page too', await page.locator('dd').textContent() === tip.text);
    await page.context().close();
  }

  for (const width of [1000, 320]) {
    const page = await load({ viewport: { width, height: 800 } });
    await page.getByRole('option', { name: /Fault tree/ }).click();
    await page.keyboard.press('Shift+F10');
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(500);
    const fits = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, inside: ['node-menu', 'tip'].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) }));
    const { violations } = await new AxeBuilder({ page }).analyze();
    check(`plain overlays (${width}px): nothing leaves the window, and axe finds nothing with the menu open`, fits.over <= 0 && fits.inside && violations.length === 0, JSON.stringify({ fits, axe: violations.map((v) => `${v.id}: ${v.nodes[0].target}`) }));
    await page.context().close();
  }
}
